import { englishOr, importGearBase, isTrue, parseNumber } from './helpers.js';
import { toImportProgram } from './programs.js';
import { isAmmunition, toImportAmmo } from './ammo.js';

/**
 * @param {Record<string, unknown>} record
 * @returns {boolean}
 */
export function isFocus(record) {
  return englishOr(record, 'category') === 'Foci';
}

/**
 * @param {Record<string, unknown>} record
 * @returns {boolean}
 */
export function isFetish(record) {
  return englishOr(record, 'category') === 'Fetishes';
}

/**
 * @param {Record<string, unknown>} record
 * @returns {boolean}
 */
export function isCommlink(record) {
  return isTrue(record.iscommlink);
}

/**
 * @param {Record<string, unknown>} record
 * @returns {boolean}
 */
export function isProgram(record) {
  return isTrue(record.isprogram) || isTrue(record.isos);
}

/**
 * @param {Record<string, unknown>} record
 * @returns {object}
 */
function toImportCommlink(record) {
  return {
    ...importGearBase(record, 'commlink', 'Unnamed Commlink'),
    matrix: {
      response: parseNumber(record.response, 1),
      signal: parseNumber(record.signal, 1),
      firewall: parseNumber(record.firewall, 1),
      system: parseNumber(record.system, 1),
    },
  };
}

/**
 * @param {Record<string, unknown>} record
 * @returns {object}
 */
function toImportFocus(record) {
  return {
    ...importGearBase(record, 'focus', 'Unnamed Focus'),
    equipped: isTrue(record.equipped),
  };
}

/**
 * @param {Record<string, unknown>} record
 * @param {Map<string, string>} [weaponCategoryTranslations]
 * @returns {object}
 */
export function toImportGear(record, weaponCategoryTranslations) {
  if (isAmmunition(record)) {
    return toImportAmmo(record, weaponCategoryTranslations);
  }
  if (isCommlink(record)) return toImportCommlink(record);
  if (isProgram(record)) return toImportProgram(record);
  if (isFocus(record)) return toImportFocus(record);
  if (isFetish(record)) {
    return importGearBase(record, 'fetish', 'Unnamed Fetish');
  }
  return importGearBase(record, 'gear', 'Unnamed Item');
}
