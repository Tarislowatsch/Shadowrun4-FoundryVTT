import { buildCompendiumSkillData } from '@documents/actor-skill-seed.js';
import { SYSTEM_ID } from '@utils/game/system-id.js';
import { IMPORT_FORMAT_VERSION } from '@models/import/import-item.model.js';
import { buildActorItems, invalidItemProblems } from './actor-items.js';
import { importActorModel } from './to-actor-data.js';
import { importBaselineFlags } from './import-baseline.js';
import { importSourceName } from './import-source.js';
import { ImportValidationError } from './import-validation-error.js';
import { findMetatypeTemplate } from './metatype-template.js';
import { runSteps } from './document-steps.js';
import { planAmmoLinks, planInstalledModLinks } from './link-attachments.js';
import { buildLinkedActors, createLinkedActors } from './linked-actors.js';

/**
 * @typedef {import('./actor-items.js').InvalidImportItem} InvalidImportItem
 * @typedef {import('./actor-items.js').ModLink} ModLink
 * @typedef {import('./actor-items.js').AmmoLink} AmmoLink
 */

/**
 * @typedef {(InvalidImportItem & { kind: 'invalidItem' }) | { kind: 'linkFailed', link: 'ammo' | 'mods', message: string } | import('./linked-actors.js').LinkedActorProblem} ImportProblem
 */

/**
 * @typedef {object} ImportedActor
 * @property {{ name: string, type: string, img?: string, system: Record<string, any>, items: object[], flags: Record<string, any> }} actorData
 * @property {ModLink[]} modLinks
 * @property {AmmoLink[]} ammoLinks
 * @property {InvalidImportItem[]} invalidItems
 * @property {ImportProblem[]} linkProblems
 * @property {import('./linked-actors.js').PreparedLinkedActor[] | null} linkedActors
 * @property {ImportProblem[]} linkedActorProblems
 */

/**
 * @param {unknown[]} entries
 * @returns {Promise<object | null>}
 */
async function metatypeTemplateFor(entries) {
  const metatype = /** @type {Record<string, any> | undefined} */ (
    entries.find(
      (entry) =>
        entry && typeof entry === 'object' && entry.itemType === 'metatype'
    )
  );
  if (!metatype) return null;
  const names = Array.isArray(metatype.templateNames)
    ? metatype.templateNames
    : [metatype.name, metatype.baseMetatype];
  try {
    return await findMetatypeTemplate(
      names.filter((name) => typeof name === 'string' && name.trim())
    );
  } catch (err) {
    console.warn(err);
    return null;
  }
}

/**
 * @param {Record<string, any>} system
 * @param {string[]} vision
 * @returns {Record<string, any>}
 */
export function withItemVision(system, vision) {
  return {
    ...system,
    vision: {
      ...system.vision,
      ...Object.fromEntries(vision.map((mode) => [mode, true])),
    },
  };
}

/**
 * @param {unknown} source
 * @param {{ module: string }} options
 * @returns {Promise<ImportedActor>}
 */
export async function buildImportedActor(source, { module }) {
  if (typeof module !== 'string' || !module.trim()) {
    throw new TypeError(
      'options.module must be the id of the importing module'
    );
  }
  const isObject = Boolean(source) && typeof source === 'object';
  const {
    items: entries = [],
    linkedActors: linkedEntries,
    ...actorSource
  } = isObject ? /** @type {Record<string, unknown>} */ (source) : {};
  const { model, data } = importActorModel(isObject ? actorSource : source);
  if (data.type !== 'character') {
    throw new ImportValidationError(
      importSourceName(source),
      'createActor and syncActor take a character; spirits, sprites and vehicles go into linkedActors'
    );
  }
  if (!Array.isArray(entries)) {
    throw new ImportValidationError(
      importSourceName(source),
      'items must be an array'
    );
  }
  if (linkedEntries !== undefined && !Array.isArray(linkedEntries)) {
    throw new ImportValidationError(
      importSourceName(source),
      'linkedActors must be an array'
    );
  }
  const { biocompatibility, sensitiveSystem } = model.essenceModifiers;
  const { items, modLinks, ammoLinks, vision, invalidItems, linkProblems } =
    buildActorItems(entries, {
      module,
      essenceModifiers: { biocompatibility, sensitiveSystem },
      canonicalSkills: await buildCompendiumSkillData(false),
      metatypeTemplate: await metatypeTemplateFor(entries),
    });
  const { linked, problems: linkedActorProblems } =
    linkedEntries === undefined
      ? { linked: null, problems: [] }
      : await buildLinkedActors(linkedEntries, { module });
  const { img, ...rest } = data;
  const baseline = importBaselineFlags(data.system);
  return {
    actorData: {
      ...rest,
      system: withItemVision(data.system, vision),
      ...(img ? { img } : {}),
      items,
      flags: {
        [SYSTEM_ID]: {
          ...baseline[SYSTEM_ID],
          importedBy: { module, formatVersion: IMPORT_FORMAT_VERSION },
        },
      },
    },
    modLinks,
    ammoLinks,
    invalidItems,
    linkProblems,
    linkedActors: linked,
    linkedActorProblems,
  };
}

/**
 * @param {any} actor
 * @param {{ modLinks: ModLink[], ammoLinks: AmmoLink[] }} links
 * @param {Set<string>} [newItemIds]
 * @returns {Promise<ImportProblem[]>}
 */
export async function linkImportedItems(actor, links, newItemIds) {
  const update = async (updates) => {
    if (updates.length) await actor.updateEmbeddedDocuments('Item', updates);
  };
  const failures = await runSteps([
    {
      step: /** @type {const} */ ('ammo'),
      run: () => update(planAmmoLinks(actor.items.contents, links.ammoLinks)),
    },
    {
      step: /** @type {const} */ ('mods'),
      run: () =>
        update(
          planInstalledModLinks(
            actor.items.contents,
            links.modLinks,
            newItemIds
          )
        ),
    },
  ]);
  return failures.map(({ step, message }) => ({
    kind: 'linkFailed',
    link: step,
    message,
  }));
}

/**
 * @param {unknown} source
 * @param {{ module: string, renderSheet?: boolean }} options
 * @returns {Promise<{ actor: any | null, problems: ImportProblem[] }>}
 */
export async function createActor(source, { module, renderSheet = false }) {
  const {
    actorData,
    modLinks,
    ammoLinks,
    invalidItems,
    linkProblems,
    linkedActors,
    linkedActorProblems,
  } = await buildImportedActor(source, { module });
  /** @type {ImportProblem[]} */
  const problems = invalidItemProblems(invalidItems);
  const actor = await Actor.create(actorData, { renderSheet });
  if (!actor) return { actor: null, problems };
  problems.push(
    ...linkProblems,
    ...(await linkImportedItems(actor, { modLinks, ammoLinks })),
    ...linkedActorProblems,
    ...(await createLinkedActors(actor, linkedActors ?? []))
  );
  return { actor, problems };
}
