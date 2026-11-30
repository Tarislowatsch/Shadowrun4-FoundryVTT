import { commerceItemFields } from './commerce-fields.js';
import { sourceItemFields } from './source-text.js';

/**
 * @typedef {import('./weapon-item-data.js').ImportedItemData} ImportedItemData
 */

/**
 * @param {import('@models/import/import-gear.model.js').ImportGear} item
 * @returns {object}
 */
function gearSystem(item) {
  return {
    ...commerceItemFields(item),
    rating: item.rating,
    quantity: item.quantity,
    ...sourceItemFields(item.source),
  };
}

/**
 * @param {import('@models/import/import-armor.model.js').ImportArmor} armor
 * @returns {ImportedItemData}
 */
export function armorItemData(armor) {
  return {
    name: armor.name,
    type: 'Armor',
    system: {
      ballisticarmor: armor.armor.ballistic,
      impactarmor: armor.armor.impact,
      stackingType: armor.stackingType,
      capacity: armor.capacity,
      ...commerceItemFields(armor),
      ...sourceItemFields(armor.source),
    },
  };
}

/**
 * @param {import('@models/import/import-armor.model.js').ImportArmorMod} mod
 * @returns {ImportedItemData}
 */
export function armorModItemData(mod) {
  return {
    name: mod.name,
    type: 'Armor Mod',
    system: {
      ...commerceItemFields(mod),
      rating: mod.rating,
      ballisticBonus: mod.bonuses.ballistic,
      impactBonus: mod.bonuses.impact,
      capacityCost: mod.capacityCost,
      ...sourceItemFields(mod.source),
    },
  };
}

/**
 * @param {import('@models/import/import-vehicle-mod.model.js').ImportVehicleMod} mod
 * @returns {ImportedItemData}
 */
export function vehicleModItemData(mod) {
  const { bonuses } = mod;
  return {
    name: mod.name,
    type: 'Vehicle Mod',
    system: {
      ...commerceItemFields(mod),
      rating: mod.rating,
      handlingBonus: bonuses.handling,
      speedBonus: bonuses.speed,
      accelBonus: bonuses.accel,
      armorBonus: bonuses.armor,
      sensorBonus: bonuses.sensor,
      bodyBonus: bonuses.body,
      pilotBonus: bonuses.pilot,
      slotCost: mod.slotCost,
      ...sourceItemFields(mod.source),
    },
  };
}

/**
 * @param {import('@models/import/import-gear.model.js').ImportGear} item
 * @returns {ImportedItemData}
 */
export function gearItemData(item) {
  return { name: item.name, type: 'Item', system: gearSystem(item) };
}

/**
 * @param {import('@models/import/import-gear.model.js').ImportFetish} item
 * @returns {ImportedItemData}
 */
export function fetishItemData(item) {
  return { name: item.name, type: 'Fetish', system: gearSystem(item) };
}

/**
 * @param {import('@models/import/import-gear.model.js').ImportFocus} item
 * @returns {ImportedItemData}
 */
export function focusItemData(item) {
  return {
    name: item.name,
    type: 'Focus',
    system: { ...gearSystem(item), equipped: item.equipped },
  };
}

/**
 * @param {import('@models/import/import-gear.model.js').ImportCommlink} item
 * @returns {ImportedItemData}
 */
export function commlinkItemData(item) {
  const { matrix } = item;
  return {
    name: item.name,
    type: 'Commlink',
    system: {
      ...gearSystem(item),
      response: matrix.response,
      signal: matrix.signal,
      firewall: matrix.firewall,
      os: matrix.system,
    },
  };
}

/**
 * @param {import('@models/import/import-gear.model.js').ImportAmmo} ammo
 * @returns {ImportedItemData}
 */
export function ammoItemData(ammo) {
  return {
    name: ammo.name,
    type: 'Ammo',
    system: {
      ...gearSystem(ammo),
      damageBonus: ammo.bonuses.damage,
      apBonus: ammo.bonuses.ap,
      damageTypeOverride: ammo.damageOverride.type,
      damageOverride: ammo.damageOverride.value,
      gelRounds: ammo.gelRounds,
      category: ammo.weaponCategory,
    },
  };
}

/**
 * @param {import('@models/import/import-gear.model.js').ImportProgram} program
 * @returns {ImportedItemData}
 */
export function programItemData(program) {
  return {
    name: program.name,
    type: 'Program',
    system: {
      ...commerceItemFields(program),
      rating: program.rating,
      category: program.category,
      complexform: program.complexForm,
      maxrating: program.maxRating || null,
      ...sourceItemFields(program.source),
    },
  };
}
