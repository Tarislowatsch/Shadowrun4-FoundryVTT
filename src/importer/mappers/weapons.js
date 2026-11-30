import {
  asList,
  englishOr,
  importSourceOf,
  mappedName,
  normalizeMode,
  parseAmmo,
  parseDamage,
  parseNumber,
} from './helpers.js';
import {
  CATEGORY_TO_DAMAGETYPE,
  XML_CATEGORY_TO_ENUM,
  dt,
} from './constants.js';
import { systemApi } from '@sheets/importer/system-api.js';

export const UNNAMED_WEAPON = 'Unnamed Weapon';

/**
 * @typedef {Record<string, string | string[]>} StatblockRecord
 */

/**
 * Ein expliziter Element-Suffix im Schadensstring (z. B. "(e)") gewinnt.
 * Nur bei PHYSICAL/STUN greift das Mapping über die Kategorie.
 *
 * @param {string} category
 * @param {string} parsedType
 * @returns {string}
 */
function resolveDamageType(category, parsedType) {
  if (parsedType !== dt.PHYSICAL && parsedType !== dt.STUN) return parsedType;
  return CATEGORY_TO_DAMAGETYPE[category] ?? parsedType;
}

/**
 * @param {StatblockRecord} record
 * @returns {Array<{ name: string, rating: number }>}
 */
export function builtInModsOf(record) {
  return [
    ...asList(record.mods, 'mod'),
    ...asList(record.accessories, 'accessory'),
  ]
    .map((entry) =>
      typeof entry === 'string'
        ? { name: entry.trim(), rating: 0 }
        : {
            name: String(entry?.['#text'] ?? '').trim(),
            rating: parseNumber(entry?.rating, 0),
          }
    )
    .filter((mod) => mod.name);
}

/**
 * @param {StatblockRecord} record
 * @param {'melee'|'ranged'} kind
 * @returns {object}
 */
function importWeaponBase(record, kind) {
  const category = englishOr(record, 'category');
  const parsed = parseDamage(/** @type {string} */ (record.damage));
  return {
    itemType: 'weapon',
    kind,
    name: mappedName(record, UNNAMED_WEAPON),
    category: XML_CATEGORY_TO_ENUM[category] ?? '',
    damage: {
      value: parsed.damage,
      type: resolveDamageType(category, parsed.damageType),
      strengthBased: parsed.strengthBased,
    },
    ap: parseNumber(record.ap, 0),
    builtInMods: builtInModsOf(record),
    source: importSourceOf(record),
  };
}

/**
 * @param {StatblockRecord} record
 * @returns {object}
 */
export function toImportMeleeWeapon(record) {
  return {
    ...importWeaponBase(record, 'melee'),
    melee: { reach: parseNumber(record.reach, 0) },
  };
}

/**
 * @param {StatblockRecord} record
 * @param {string} category
 * @returns {string}
 */
function ammoCategoryFor(record, category) {
  const raw =
    englishOr(record, 'ammocategory') || category.replace(/^Cyberware /, '');
  const key = XML_CATEGORY_TO_ENUM[raw] ?? '';
  const isDistinct = key !== (XML_CATEGORY_TO_ENUM[category] ?? '');
  return isDistinct &&
    systemApi().import.vocabulary.ammoCategories.includes(key)
    ? key
    : '';
}

/**
 * @param {string} raw
 * @param {string} weaponName
 * @returns {string}
 */
function shootingModeOf(raw, weaponName) {
  const mode = normalizeMode(raw);
  if (systemApi().import.vocabulary.shootingModes.includes(mode)) return mode;
  if (mode) {
    console.warn(`Unknown firing mode "${raw}" on weapon "${weaponName}"`);
  }
  return '';
}

/**
 * @param {StatblockRecord} record
 * @returns {object}
 */
export function toImportRangedWeapon(record) {
  const { capacity, feed } = parseAmmo(/** @type {string} */ (record.ammo));
  return {
    ...importWeaponBase(record, 'ranged'),
    ranged: {
      mode: shootingModeOf(
        /** @type {string} */ (record.mode),
        String(record.name ?? '')
      ),
      rc: parseNumber(record.rc, 0),
      ammo: { capacity, feed },
      ammoCategory: ammoCategoryFor(record, englishOr(record, 'category')),
    },
  };
}

/**
 * @param {StatblockRecord} record
 * @returns {object}
 */
export function toImportWeapon(record) {
  const type = String(record.type ?? '').toLowerCase();
  return type === 'melee'
    ? toImportMeleeWeapon(record)
    : toImportRangedWeapon(record);
}
