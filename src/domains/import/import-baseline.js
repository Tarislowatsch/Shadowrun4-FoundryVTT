import { SYSTEM_ID } from '@utils/game/system-id.js';

export const DESCRIPTION_FIELDS = Object.freeze(['bio', 'notes']);

/**
 * @param {Record<string, any>} importedSystem
 * @returns {Record<string, { importedDescription: Record<string, string> }>}
 */
export function importBaselineFlags(importedSystem) {
  const imported = importedSystem.descriptionAndNotes ?? {};
  return {
    [SYSTEM_ID]: {
      importedDescription: Object.fromEntries(
        DESCRIPTION_FIELDS.map((field) => [field, imported[field] ?? ''])
      ),
    },
  };
}
