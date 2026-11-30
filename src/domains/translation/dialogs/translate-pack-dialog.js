// @ts-nocheck
import { parseTranslationData } from '@domains/translation/parse-name-translations.js';
import { translateExistingPack } from '@domains/translation/translate-existing-pack.js';
import {
  detectLanguageFromFilename,
  normalizeLangCode,
} from '@domains/translation/detect-language.js';
import { registerItemNameTranslations } from '@utils/item-name-translations.js';
import { promptDialog } from '@utils/dialog';

const ALL_PACKS_VALUE = '__all__';

/**
 * @typedef {object} TranslatePackPreset
 * @property {{ name: string }} [file]
 * @property {import('@domains/translation/parse-name-translations.js').TranslationData} translations
 * @property {string} lang
 */

/**
 * @param {TranslatePackPreset} [preset]
 * @returns {Promise<void>}
 */
export async function openTranslatePackDialog(preset) {
  const presetLang = preset ? normalizeLangCode(preset.lang) : null;
  if (
    preset &&
    (!presetLang ||
      !(preset.translations?.names instanceof Map) ||
      !(preset.translations?.books instanceof Map))
  ) {
    throw new TypeError(
      'openTranslateDialog needs a preset with lang and translations from parse'
    );
  }
  if (!game.user?.isGM) {
    ui.notifications.warn(game.i18n.localize('sr4.translation.gmOnly'));
    return;
  }
  const presetFileName = preset?.file?.name ?? '';
  const packs = game.packs.filter(
    (p) => p.metadata.type === 'Item' && p.metadata.packageType === 'world'
  );
  if (packs.length === 0) {
    ui.notifications.info(game.i18n.localize('sr4.translation.none'));
    return;
  }

  const options = [
    `<option value="${ALL_PACKS_VALUE}">${game.i18n.localize('sr4.translation.allPacks')}</option>`,
    ...packs.map(
      (p) =>
        `<option value="${p.collection}">${foundry.utils.escapeHTML(p.metadata.label)}</option>`
    ),
  ].join('');
  const usingPreset = presetFileName
    ? game.i18n.format('sr4.translation.usingFile', {
        file: foundry.utils.escapeHTML(presetFileName),
        lang: foundry.utils.escapeHTML(presetLang),
      })
    : game.i18n.format('sr4.translation.usingTranslation', {
        lang: foundry.utils.escapeHTML(presetLang),
      });
  const fileSection = preset
    ? `<p>${usingPreset}</p>`
    : `
      <div class="form-group">
        <label>${game.i18n.localize('sr4.translation.fileLabel')}</label>
        <input type="file" name="translationFile" accept=".xml" required />
      </div>
      <div class="form-group">
        <label>${game.i18n.localize('sr4.translation.langLabel')}</label>
        <input type="text" name="translationLang" maxlength="5" />
      </div>
    `;
  const content = `
    <form class="sr4-translate-pack">
      <div class="form-group">
        <label>${game.i18n.localize('sr4.translation.packLabel')}</label>
        <select name="pack">${options}</select>
      </div>
      ${fileSection}
    </form>
  `;

  await promptDialog({
    window: { title: game.i18n.localize('sr4.translation.title') },
    content,
    render: preset
      ? undefined
      : (_event, dialog) => {
          const fileInput = dialog.element.querySelector(
            'input[name="translationFile"]'
          );
          const langInput = dialog.element.querySelector(
            'input[name="translationLang"]'
          );
          fileInput?.addEventListener('change', () => {
            const file = fileInput.files?.[0];
            if (!file || !langInput) return;
            langInput.value = detectLanguageFromFilename(file.name) ?? '';
          });
        },
    ok: {
      label: game.i18n.localize('sr4.translation.button'),
      callback: async (_event, button) => {
        const dialog = button.closest('dialog');
        const packId = dialog?.querySelector('select[name="pack"]')?.value;
        if (!packId) return;

        let translations;
        let lang;
        if (preset) {
          translations = preset.translations;
          lang = presetLang;
        } else {
          const file = dialog?.querySelector('input[name="translationFile"]')
            ?.files?.[0];
          if (!file) return;

          lang =
            normalizeLangCode(
              dialog?.querySelector('input[name="translationLang"]')?.value
            ) || detectLanguageFromFilename(file.name);
          if (!lang) {
            ui.notifications.error(
              game.i18n.format('sr4.translation.langUnknown', {
                file: file.name,
              })
            );
            return;
          }

          try {
            translations = parseTranslationData(await file.text());
          } catch (err) {
            ui.notifications.error(
              game.i18n.format('sr4.translation.parseError', {
                file: file.name,
                error: err.message,
              })
            );
            return;
          }
        }

        if (packId === ALL_PACKS_VALUE) {
          let total = 0;
          const failed = [];
          for (const pack of packs) {
            try {
              const entries = await translateExistingPack(
                pack,
                translations,
                lang
              );
              await registerItemNameTranslations(entries);
              total += entries.length;
            } catch (err) {
              failed.push(pack.metadata.label);
              console.error(
                `SR4 | Importer: failed to translate pack ${pack.collection}`,
                err
              );
            }
          }
          if (failed.length > 0) {
            ui.notifications.warn(
              game.i18n.format('sr4.translation.allPartial', {
                count: total,
                failed: failed.join(', '),
              })
            );
          } else {
            ui.notifications.info(
              game.i18n.format('sr4.translation.allResult', {
                count: total,
                packCount: packs.length,
              })
            );
          }
          return;
        }

        const pack = game.packs.get(packId);
        if (!pack) return;
        try {
          const entries = await translateExistingPack(pack, translations, lang);
          await registerItemNameTranslations(entries);
          ui.notifications.info(
            game.i18n.format('sr4.translation.result', {
              count: entries.length,
              pack: pack.metadata.label,
            })
          );
        } catch (err) {
          ui.notifications.error(
            game.i18n.format('sr4.translation.error', {
              pack: pack.metadata.label,
              error: err.message,
            })
          );
        }
      },
    },
    cancel: { label: game.i18n.localize('sr4.cancel') },
  });
}
