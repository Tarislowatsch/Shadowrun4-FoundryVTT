// @ts-nocheck
import { TEMPLATES } from '@utils/templates';
import { extractCharacter } from '@importer/character/parse-character.js';
import { buildImportCharacter } from '@importer/character/build-character.js';
import { systemApi } from '@sheets/importer/system-api.js';
import { ImportReport } from '@importer/character/import-report.js';
import { whisperImportReport } from '@sheets/importer/import-report-message.js';

/**
 * @typedef {import('@domains/import/actor-items.js').InvalidImportItem} InvalidImportItem
 */

/**
 * @param {InvalidImportItem} item
 * @returns {string}
 */
function invalidItemText(item) {
  const text = item.label ?? item.name;
  return item.parentSkipped
    ? game.i18n.format('sr4.characterImporter.invalidItemParentSkipped', {
        item: text,
      })
    : text;
}

/**
 * @param {unknown} err
 * @returns {string}
 */
function errorText(err) {
  if (err instanceof Error) return err.message;
  const message = /** @type {{ message?: unknown }} */ (err)?.message;
  return typeof message === 'string' ? message : String(err);
}

export class CharacterImporterApp extends foundry.applications.api.HandlebarsApplicationMixin(
  foundry.applications.api.ApplicationV2
) {
  /** @type {import('@importer/character/parse-character.js').ParsedCharacter | null} */
  #parsed = null;

  /** @type {Actor | null} */
  #targetActor = null;

  /** @type {boolean} */
  #busy = false;

  /**
   * @param {object} [options]
   * @param {Actor} [options.actor]
   */
  constructor(options = {}) {
    super(options);
    this.#targetActor = options.actor ?? null;
  }

  static DEFAULT_OPTIONS = {
    id: 'sr4-character-importer',
    window: {
      title: 'sr4.characterImporter.title',
      icon: 'fas fa-user-plus',
      resizable: true,
    },
    position: { width: 460, height: 'auto' },
    actions: {
      import: CharacterImporterApp.#onImport,
    },
  };

  /** @override */
  get title() {
    return this.#targetActor
      ? game.i18n.localize('sr4.characterImporter.updateTitle')
      : super.title;
  }

  static PARTS = {
    form: {
      template: TEMPLATES.sheets.importer.characterImporter,
    },
  };

  /** @override */
  async _prepareContext() {
    const c = this.#parsed?.character;
    const isUpdate = Boolean(this.#targetActor);
    const hint = isUpdate
      ? game.i18n.format('sr4.characterImporter.updateHint', {
          name: this.#targetActor.name,
        })
      : game.i18n.localize('sr4.characterImporter.hint');
    const importLabel = game.i18n.localize(
      isUpdate
        ? 'sr4.characterImporter.updateButton'
        : 'sr4.characterImporter.import'
    );

    if (!c) return { hasData: false, hint, importLabel };

    const attributes = c.attributes ?? {};
    const mugshot = String(c.mugshotbase64 ?? '').trim();
    return {
      hasData: true,
      hint,
      importLabel,
      name: c.name,
      metatype: c.metatype,
      attributes: Object.entries(attributes).map(([key, value]) => ({
        key,
        value,
      })),
      itemCount: Object.values(this.#parsed.items ?? {}).reduce(
        (sum, list) => sum + list.length,
        0
      ),
      skillCount: (this.#parsed.skills ?? []).length,
      portrait: mugshot ? `data:image/jpeg;base64,${mugshot}` : null,
    };
  }

  /** @override */
  _onRender(context, options) {
    super._onRender?.(context, options);
    this.element
      .querySelector('[data-file]')
      ?.addEventListener('change', this.#onFileSelected.bind(this));
  }

  /**
   * @param {Event} event
   * @returns {Promise<void>}
   */
  async #onFileSelected(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      this.#parsed = extractCharacter(await file.text());
    } catch (err) {
      this.#parsed = null;
      ui.notifications.error(
        game.i18n.format('sr4.characterImporter.parseError', {
          file: file.name,
          error: err.message,
        })
      );
    }
    await this.render();
  }

  /**
   * @this {CharacterImporterApp}
   * @returns {Promise<void>}
   */
  static async #onImport(event, target) {
    if (!this.#parsed || this.#busy) return;
    this.#busy = true;
    systemApi().ui.setButtonBusy(target, true);

    try {
      if (this.#targetActor) {
        await this.#onUpdate();
        return;
      }

      let result;
      try {
        result = await systemApi().import.createActor(
          buildImportCharacter(this.#parsed),
          { module: systemApi().SYSTEM_ID, renderSheet: true }
        );
      } catch (err) {
        CharacterImporterApp.#notifyError('createError', err);
        return;
      }
      const { actor, problems } = result;
      if (!actor) return;

      await CharacterImporterApp.#finish(actor, problems, 'success');
      this.close();
    } finally {
      this.#busy = false;
      systemApi().ui.setButtonBusy(target, false);
    }
  }

  /**
   * @param {'createError'|'updateError'} key
   * @param {unknown} err
   */
  static #notifyError(key, err) {
    ui.notifications.error(
      game.i18n.format(`sr4.characterImporter.${key}`, {
        error: errorText(err),
      })
    );
  }

  /**
   * @param {import('@domains/import/sync-actor.js').SyncProblem} problem
   * @param {ImportReport} report
   */
  static #reportProblem(problem, report) {
    const { i18n } = game;
    switch (problem.kind) {
      case 'invalidItem':
        report.add('invalidItem', invalidItemText(problem));
        return;
      case 'syncFailed':
        report.add(
          'syncFailed',
          i18n.localize(
            `sr4.characterImporter.report.syncStep.${problem.step}`
          ),
          problem.message
        );
        return;
      case 'linkFailed':
        report.add(
          'linkFailed',
          i18n.localize(
            `sr4.characterImporter.report.${problem.link === 'ammo' ? 'ammoNotLinked' : 'modsNotLinked'}`
          ),
          problem.message
        );
        return;
      case 'critterTypeChanged':
        report.add(
          'critterTypeChanged',
          problem.name,
          `${problem.from} → ${problem.to}`
        );
        return;
      case 'linkedStepFailed':
        report.add('linkedStepFailed', '', problem.message);
        return;
      default:
        report.add(problem.kind, problem.name, problem.message);
    }
  }

  /**
   * @this {CharacterImporterApp}
   * @returns {Promise<void>}
   */
  async #onUpdate() {
    const actor = this.#targetActor;
    let result;
    try {
      result = await systemApi().import.syncActor(
        actor,
        buildImportCharacter(this.#parsed),
        { module: systemApi().SYSTEM_ID }
      );
    } catch (err) {
      CharacterImporterApp.#notifyError('updateError', err);
      return;
    }
    if (result.cancelled) return;

    await CharacterImporterApp.#finish(actor, result.problems, 'updateSuccess');
    this.close();
  }

  /**
   * @param {Actor} actor
   * @param {import('@domains/import/sync-actor.js').SyncProblem[]} problems
   * @param {'success'|'updateSuccess'} successKey
   * @returns {Promise<void>}
   */
  static async #finish(actor, problems, successKey) {
    const report = new ImportReport();
    for (const problem of problems) {
      CharacterImporterApp.#reportProblem(problem, report);
    }
    try {
      await whisperImportReport(actor.name, report);
    } catch (err) {
      console.error(err);
    }
    const { i18n } = game;
    const name = actor.name;
    if (problems.some((problem) => problem.kind === 'linkedStepFailed')) {
      ui.notifications.warn(
        i18n.format('sr4.characterImporter.incomplete', { name })
      );
      return;
    }
    const message = i18n.format(`sr4.characterImporter.${successKey}`, {
      name,
    });
    ui.notifications.info(
      report.size
        ? `${message} ${i18n.format('sr4.characterImporter.problemsInChat', { count: report.size })}`
        : message
    );
  }
}
