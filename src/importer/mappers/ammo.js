import {
  damageTypeFromCode,
  englishOr,
  importGearBase,
  lower,
  parseNumber,
} from './helpers.js';
import { XML_CATEGORY_TO_ENUM, dt } from './constants.js';

/**
 * @param {unknown} [raw]
 * @returns {string}
 */
function parseAmmoDamageType(raw) {
  const str = String(raw ?? '').trim();
  if (!str) return '';
  if (/\(e\)/i.test(str)) return dt.ELECTRICITY;
  const letter = str
    .replace(/\([^)]*\)/g, '')
    .match(/^[+-]?\d*\s*([a-z])(?![a-z])/i)?.[1];
  return letter ? damageTypeFromCode(letter) || dt.PHYSICAL : '';
}

/**
 * @param {unknown} [raw]
 * @returns {number|null}
 */
function parseDamageReplace(raw) {
  const match = String(raw ?? '').match(/^\s*(\d+)/);
  return match ? parseInt(match[1], 10) : null;
}

/**
 * @param {Record<string, unknown>} record
 * @returns {boolean}
 */
export function isGelAmmo(record) {
  return /\bgel\b/i.test(englishOr(record, 'name'));
}

/** @type {{ damageBonus: number, apBonus: number, damageTypeOverride: string, damageOverride: number|null }} */
export const EMPTY_WEAPON_BONUS = Object.freeze({
  damageBonus: 0,
  apBonus: 0,
  damageTypeOverride: '',
  damageOverride: null,
});

/**
 * @param {Record<string, unknown>} bonus
 * @returns {{ damageBonus: number, apBonus: number, damageTypeOverride: string, damageOverride: number|null }}
 */
export function mapWeaponBonus(bonus) {
  const replaceType = parseAmmoDamageType(bonus.damagereplace);
  return {
    damageBonus: parseNumber(bonus.damage, 0),
    apBonus: parseNumber(bonus.ap, 0),
    damageTypeOverride: replaceType || parseAmmoDamageType(bonus.damagetype),
    damageOverride: parseDamageReplace(bonus.damagereplace),
  };
}

/**
 * @param {Record<string, unknown>} record
 * @returns {boolean}
 */
export function hasWeaponBonus(record) {
  const b = record.weaponbonus;
  return !!b && typeof b === 'object' && !Array.isArray(b);
}

/**
 * @param {Record<string, unknown>} record
 * @returns {Record<string, string>|null}
 */
export function parseFlatWeaponBonus(record) {
  const rawDmg = String(record.weaponbonusdamage ?? '').trim();
  const rawAp = String(record.weaponbonusap ?? '').trim();
  if (!rawDmg && !rawAp) return null;
  const match = rawDmg.match(/^([+-]?\d+)\s*(.*)$/);
  return {
    damage: match?.[1] ?? '0',
    damagetype: match?.[2] ?? '',
    ap: rawAp || '0',
  };
}

/** @type {Record<string, string>} */
const LOADABLE_PREFIX_TO_WEAPON_CATEGORY = {
  ammo: '',
  minigrenade: 'Grenade Launchers',
  missile: 'Missile Launchers',
  rocket: 'Missile Launchers',
  'mortar round': 'Mortar Launchers',
};

/**
 * @param {Record<string, unknown>} record
 * @returns {string}
 */
function namePrefix(record) {
  return lower(englishOr(record, 'name').match(/^([^:]+):/)?.[1]);
}

/**
 * @param {Record<string, unknown>} record
 * @returns {boolean}
 */
function hasAmmunitionCategory(record) {
  return englishOr(record, 'category').toLowerCase() === 'ammunition';
}

/**
 * Chummer only loads entries of the Ammunition category whose English name
 * starts with Ammo:, Minigrenade:, Missile:, Rocket: or Mortar Round:.
 *
 * @param {Record<string, unknown>} record
 * @returns {boolean}
 */
export function isAmmunition(record) {
  if (hasWeaponBonus(record) || parseFlatWeaponBonus(record)) return true;
  return (
    hasAmmunitionCategory(record) &&
    Object.hasOwn(LOADABLE_PREFIX_TO_WEAPON_CATEGORY, namePrefix(record))
  );
}

/**
 * Subcategory for non-loadable gear of the raw "Ammunition" XML category; it
 * must never be "Ammunition", or grouping.js would compute the same compendium
 * name as the real Ammunition group and collide.
 *
 * @param {Record<string, unknown>} record
 * @returns {string}
 */
export function nonLoadableAmmunitionSubcategory(record) {
  if (!hasAmmunitionCategory(record) || isAmmunition(record)) return '';
  return namePrefix(record) ? 'Explosives & Ordnance' : 'Ammo Accessories';
}

/**
 * Ammo's `extra` field has no `_english` sibling in Chummer exports.
 * @param {Record<string, unknown>} record
 * @param {Map<string, string>} [weaponCategoryTranslations]
 * @returns {string}
 */
export function resolveAmmoWeaponCategory(record, weaponCategoryTranslations) {
  const raw = englishOr(record, 'extra');
  if (!raw) return LOADABLE_PREFIX_TO_WEAPON_CATEGORY[namePrefix(record)] ?? '';
  if (XML_CATEGORY_TO_ENUM[raw]) return raw;
  return weaponCategoryTranslations?.get(raw) ?? raw;
}

/**
 * @param {Record<string, unknown>} record
 * @param {Map<string, string>} [weaponCategoryTranslations]
 * @returns {object}
 */
export function toImportAmmo(record, weaponCategoryTranslations) {
  const bonusSource = hasWeaponBonus(record)
    ? /** @type {Record<string, unknown>} */ (record.weaponbonus)
    : parseFlatWeaponBonus(record);
  const bonus = bonusSource ? mapWeaponBonus(bonusSource) : EMPTY_WEAPON_BONUS;
  return {
    ...importGearBase(record, 'ammo', 'Unnamed Ammo'),
    weaponCategory:
      XML_CATEGORY_TO_ENUM[
        resolveAmmoWeaponCategory(record, weaponCategoryTranslations)
      ] ?? '',
    bonuses: { damage: bonus.damageBonus, ap: bonus.apBonus },
    damageOverride: {
      value: bonus.damageOverride,
      type: bonus.damageTypeOverride,
    },
    gelRounds: isGelAmmo(record),
  };
}
