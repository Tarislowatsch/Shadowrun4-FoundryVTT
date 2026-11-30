export const IMPORTER_MODULE_ID = 'sr4-chummer-import';

/**
 * @returns {boolean}
 */
export function isImporterModuleActive() {
  return game.modules?.get(IMPORTER_MODULE_ID)?.active === true;
}
