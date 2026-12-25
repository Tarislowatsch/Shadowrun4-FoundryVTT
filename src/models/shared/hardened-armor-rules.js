/**
 * @param {{ system: any, getAttribute: (key: string) => number }} defender
 * @returns {number}
 */
export function immunityArmorRating(defender) {
  const immune = (defender.system.modifiers?.immunityNormalWeapons ?? 0) > 0;
  return immune ? 2 * defender.getAttribute('MAGIC') : 0;
}

/**
 * @param {{ system: any, getAttribute: (key: string) => number }} defender
 * @param {{ magical?: boolean }} [options]
 * @returns {number}
 */
export function hardenedArmorRating(defender, { magical = false } = {}) {
  const hardened = Math.max(defender.system.modifiers?.hardenedArmor ?? 0, 0);
  return hardened + (magical ? 0 : immunityArmorRating(defender));
}

/**
 * @param {number} hardenedRating
 * @param {number} damage
 * @param {number} effectiveArmor
 * @returns {boolean}
 */
export function isDeflectedByHardenedArmor(
  hardenedRating,
  damage,
  effectiveArmor
) {
  return hardenedRating > 0 && damage <= effectiveArmor;
}
