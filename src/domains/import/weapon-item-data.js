import { ATTACK_SKILL_BY_CATEGORY } from '@models/items/weapon.enums.js';
import { commerceItemFields } from './commerce-fields.js';
import { sourceItemFields } from './source-text.js';

/**
 * @typedef {object} ImportedItemData
 * @property {string} name
 * @property {string} type
 * @property {object} system
 */

/**
 * @param {import('@models/import/import-weapon.model.js').ImportWeapon} weapon
 * @returns {string}
 */
function attackSkillOf(weapon) {
  return (
    weapon.attackSkill || ATTACK_SKILL_BY_CATEGORY[weapon.category] || 'NONE'
  );
}

/**
 * @param {import('@models/import/import-weapon.model.js').ImportWeapon} weapon
 * @returns {object}
 */
function sharedWeaponFields(weapon) {
  return {
    damage: weapon.damage.value,
    damageType: weapon.damage.type,
    ap: weapon.ap,
    attackSkill: attackSkillOf(weapon),
    category: weapon.category,
  };
}

/**
 * @param {import('@models/import/import-weapon.model.js').ImportWeapon} weapon
 * @returns {ImportedItemData}
 */
export function weaponItemData(weapon) {
  const builtInMods = weapon.builtInMods.map(({ name, rating }) => ({
    name,
    rating,
  }));
  const source = sourceItemFields(weapon.source);
  if (weapon.kind === 'melee') {
    return {
      name: weapon.name,
      type: 'Melee Weapon',
      system: {
        ...sharedWeaponFields(weapon),
        reach: weapon.melee.reach,
        noStrengthBonus: !weapon.damage.strengthBased,
        builtInMods,
        ...source,
      },
    };
  }
  const { ranged } = weapon;
  return {
    name: weapon.name,
    type: 'Ranged Weapon',
    system: {
      ...sharedWeaponFields(weapon),
      ammoCategory: ranged.ammoCategory,
      mode: ranged.mode,
      rc: ranged.rc,
      maxAmmo: ranged.ammo.capacity,
      currentAmmo: ranged.ammo.capacity,
      ammoFeed: ranged.ammo.feed,
      smartlink: false,
      builtInMods,
      ...source,
    },
  };
}

/**
 * @param {import('@models/import/import-weapon.model.js').ImportWeaponMod} mod
 * @returns {ImportedItemData}
 */
export function weaponModItemData(mod) {
  return {
    name: mod.name,
    type: 'Weapon Mod',
    system: {
      ...commerceItemFields(mod),
      rating: mod.rating,
      damageBonus: mod.bonuses.damage,
      apBonus: mod.bonuses.ap,
      rcBonus: mod.bonuses.rc,
      grantsSmartlink: mod.grantsSmartlink,
      modeOverride: '',
      mount: mod.mount,
      slotCost: mod.slotCost,
      ...sourceItemFields(mod.source),
    },
  };
}
