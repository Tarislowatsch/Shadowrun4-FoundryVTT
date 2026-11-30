import {
  registerItemNameTranslations,
  resolveItemNameTranslation,
} from '@utils/item-name-translations.js';
import { confirmDialog } from '@utils/dialog';
import { setButtonBusy } from '@sheets/shared/busy-state.js';
import { IMPORT_FORMAT_VERSION } from '@models/import/import-item.model.js';
import { toItemData } from '@domains/import/to-item-data.js';
import { toActorData } from '@domains/import/to-actor-data.js';
import { createActor } from '@domains/import/create-actor.js';
import { syncActor } from '@domains/import/sync-actor.js';
import { importToPack } from '@domains/import/import-to-pack.js';
import { ImportValidationError } from '@domains/import/import-validation-error.js';
import { IMPORT_VOCABULARY } from '@domains/import/vocabulary.js';
import { parseTranslationData } from '@domains/translation/parse-name-translations.js';
import {
  detectLanguageFromFilename,
  normalizeLangCode,
} from '@domains/translation/detect-language.js';
import { buildGuidTranslationMap } from '@domains/translation/reference-pack-translation.js';
import { openTranslatePackDialog } from '@domains/translation/dialogs/translate-pack-dialog.js';

export function buildImportNamespaces() {
  return {
    import: {
      FORMAT_VERSION: IMPORT_FORMAT_VERSION,
      toItemData,
      toActorData,
      createActor,
      syncActor,
      importToPack,
      ImportValidationError,
      vocabulary: IMPORT_VOCABULARY,
    },
    itemNames: {
      register: registerItemNameTranslations,
      resolve: resolveItemNameTranslation,
    },
    translation: {
      parse: parseTranslationData,
      detectLanguage: detectLanguageFromFilename,
      normalizeLang: normalizeLangCode,
      loadReferencePack: buildGuidTranslationMap,
      openTranslateDialog: openTranslatePackDialog,
    },
    ui: { confirmDialog, setButtonBusy },
  };
}
