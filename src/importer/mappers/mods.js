import {
  commerceFields,
  importSourceOf,
  lower,
  mappedName,
  parseNumber,
  resolveRatingExpression,
} from './helpers.js';

export const UNNAMED_WEAPON_MOD = 'Unnamed Weapon Mod';
export const UNNAMED_ARMOR_MOD = 'Unnamed Armor Mod';
export const UNNAMED_VEHICLE_MOD = 'Unnamed Vehicle Mod';

const WEAPON_MOD_CATEGORIES = new Set(['Weapon Mod', 'Special Mod']);

/**
 * @param {unknown} raw
 * @returns {'top'|'barrel'|'under'|'internal'}
 */
export function parseMount(raw) {
  const first = lower(String(raw ?? '').split('/')[0]);
  if (first === 'top') return 'top';
  if (first === 'barrel') return 'barrel';
  if (first === 'under') return 'under';
  return 'internal';
}

/**
 * @param {Record<string, unknown>} record
 * @returns {'armor'|'weapon'|'vehicle'}
 */
export function modKind(record) {
  if (
    record.armorcapacity !== undefined ||
    (record.b !== undefined && record.i !== undefined)
  ) {
    return 'armor';
  }
  if (WEAPON_MOD_CATEGORIES.has(String(record.category ?? ''))) {
    return 'weapon';
  }
  return 'vehicle';
}

/**
 * @param {Record<string, unknown>} record
 * @returns {object}
 */
export function toImportWeaponMod(record) {
  return {
    itemType: 'weaponMod',
    name: mappedName(record, UNNAMED_WEAPON_MOD),
    rating: parseNumber(record.rating, 0),
    commerce: commerceFields(record),
    bonuses: {
      damage: parseNumber(record.dvbonus, 0),
      ap: parseNumber(record.apbonus, 0),
      rc: parseNumber(record.rc, 0),
    },
    grantsSmartlink: /smart/i.test(String(record.name ?? '')),
    mount: parseMount(record.mount),
    slotCost: parseNumber(record.slots, 1),
    source: importSourceOf(record),
  };
}

/**
 * @param {Record<string, unknown>} record
 * @returns {object}
 */
export function toImportArmorMod(record) {
  const rating =
    record.rating === undefined || record.rating === null
      ? Math.min(parseNumber(record.maxrating, 0), 1)
      : parseNumber(record.rating, 0);
  return {
    itemType: 'armorMod',
    name: mappedName(record, UNNAMED_ARMOR_MOD),
    rating,
    commerce: commerceFields(record, rating),
    bonuses: {
      ballistic: parseNumber(record.b, 0),
      impact: parseNumber(record.i, 0),
    },
    capacityCost: resolveRatingExpression(record.armorcapacity, rating),
    source: importSourceOf(record),
  };
}

/**
 * @param {Record<string, unknown>} record
 * @param {number} rating
 * @param {ReturnType<typeof commerceFields>} commerce
 * @returns {object}
 */
function vehicleModBase(record, rating, commerce) {
  return {
    itemType: 'vehicleMod',
    name: mappedName(record, UNNAMED_VEHICLE_MOD),
    rating,
    commerce,
    slotCost: parseNumber(record.slots, 1),
    source: importSourceOf(record),
  };
}

/**
 * @param {Record<string, unknown>} record
 * @returns {object}
 */
export function toImportVehicleMod(record) {
  const listed = parseNumber(record.rating, 0);
  const rating =
    record.maxrating === undefined || record.maxrating === null
      ? Math.min(listed, 1)
      : listed;
  const bonus = /** @type {Record<string, unknown>} */ (
    record.bonus && typeof record.bonus === 'object' ? record.bonus : {}
  );
  return {
    ...vehicleModBase(record, rating, commerceFields(record, rating)),
    bonuses: {
      handling: resolveRatingExpression(bonus.handling, rating),
      speed: resolveRatingExpression(bonus.speed, rating),
      accel: resolveRatingExpression(bonus.accel, rating),
      armor: resolveRatingExpression(bonus.armor, rating),
      sensor:
        parseNumber(record.improvesensor, 0) +
        resolveRatingExpression(bonus.sensor, rating),
      body: resolveRatingExpression(bonus.body, rating),
      pilot: resolveRatingExpression(bonus.pilot, rating),
    },
  };
}

/**
 * @param {Record<string, unknown>} record
 * @returns {object}
 */
export function toImportVehicleModFromCharacter(record) {
  return vehicleModBase(
    record,
    parseNumber(record.rating, 0),
    commerceFields(record)
  );
}

/**
 * @param {Record<string, unknown>} record
 * @returns {object}
 */
export function toImportMod(record) {
  switch (modKind(record)) {
    case 'armor':
      return toImportArmorMod(record);
    case 'weapon':
      return toImportWeaponMod(record);
    default:
      return toImportVehicleMod(record);
  }
}
