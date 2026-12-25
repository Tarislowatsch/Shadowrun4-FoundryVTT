import { TEMPLATES, renderTemplate } from '@utils/templates';
import { immunityArmorRating } from '@models/shared/hardened-armor-rules.js';
import {
  createRollDialog,
  localize,
  createDialogParameters,
  dialogActions,
  getChecked,
} from '@utils/dialog';

/**
 * @param {import('@documents/index').SR4Actor} defender
 * @returns {number}
 */
function soakBody(defender) {
  if (defender.type === 'vehicle') {
    return /** @type {any} */ (defender).system?.effectiveBody ?? 0;
  }
  return defender.getAttribute('BODY') ?? 0;
}

/**
 * @param {import('@documents/index').SR4Actor} defender
 * @param {boolean} isPhysical
 * @returns {{ key: string, label: string, value: number }[]}
 */
function soakBonusParts(defender, isPhysical) {
  const modifiers = /** @type {any} */ (defender).system.modifiers;
  const typedKey = isPhysical ? 'physicalSoakBonus' : 'stunSoakBonus';
  return ['soakBonus', typedKey]
    .map((key) => ({
      key,
      label: `sr4.bonus.${key}`,
      value: modifiers?.[key] ?? 0,
    }))
    .filter((part) => part.value !== 0);
}

/**
 * @param {import('@documents/index').SR4Actor} defender
 * @param {boolean} isPhysical
 * @returns {number}
 */
function soakBonusFor(defender, isPhysical) {
  return soakBonusParts(defender, isPhysical).reduce(
    (sum, part) => sum + part.value,
    0
  );
}

/**
 * @param {import('@documents/index').SR4Actor} defender
 * @param {'ballistic' | 'impact'} armor
 * @returns {{ key: string, label: string, value: number }}
 */
function armorPart(defender, armor) {
  const system = /** @type {any} */ (defender).system;
  if (defender.type === 'vehicle') {
    return {
      key: 'armor',
      label: 'sr4.vehicle.armor',
      value: system.effectiveArmor ?? 0,
    };
  }
  return armor === 'ballistic'
    ? {
        key: 'armorBallistic',
        label: 'sr4.armor.ballisticarmor',
        value: system.armor?.ballistic ?? 0,
      }
    : {
        key: 'armorImpact',
        label: 'sr4.armor.impactarmor',
        value: system.armor?.impact ?? 0,
      };
}

/**
 * @param {import('@documents/index').SR4Actor} defender
 * @param {boolean} magical
 * @returns {{ key: string, label: string, value: number }[]}
 */
function hardenedArmorParts(defender, magical) {
  const hardened = /** @type {any} */ (defender).system.modifiers
    ?.hardenedArmor;
  const immunity = magical
    ? 0
    : immunityArmorRating(/** @type {any} */ (defender));
  return [
    {
      key: 'hardenedArmor',
      label: 'sr4.bonus.hardenedArmor',
      value: hardened ?? 0,
    },
    {
      key: 'immunityNormalWeapons',
      label: 'sr4.bonus.immunityNormalWeapons',
      value: immunity,
    },
  ].filter((part) => part.value > 0);
}

/**
 * @param {import('@documents/index').SR4Actor} defender
 * @param {'ballistic' | 'impact' | null} armor
 * @param {boolean} isPhysical
 * @param {{ magical: boolean }} options
 * @returns {{ key: string, label: string, value: number }[]}
 */
export function soakPoolParts(defender, armor, isPhysical, { magical }) {
  const parts = [
    defender.type === 'vehicle'
      ? { key: 'body', label: 'sr4.vehicle.body', value: soakBody(defender) }
      : { key: 'BODY', label: 'sr4.stats.BODY', value: soakBody(defender) },
  ];
  if (armor) {
    parts.push(
      armorPart(defender, armor),
      ...hardenedArmorParts(defender, magical)
    );
  }
  return [...parts, ...soakBonusParts(defender, isPhysical)];
}

/**
 * @param {import('@documents/index').SR4Actor} defender
 * @param {number} effectiveArmor
 * @param {boolean} isPhysical
 * @param {number} [elementResistance]
 * @returns {number}
 */
export function defaultSoakPool(
  defender,
  effectiveArmor,
  isPhysical,
  elementResistance = 0
) {
  const body = soakBody(defender);
  const soakBonus = soakBonusFor(defender, isPhysical);
  return Math.max(0, body + effectiveArmor + soakBonus + elementResistance);
}

/**
 * @param {import('@documents/index').SR4Actor} defender
 * @param {number} incomingDamage
 * @param {boolean} isPhysical
 * @param {number} effectiveArmor
 * @param {{ rawArmor?: number, hardenedArmor?: number, ap?: number | null, apHalf?: boolean, elementResistance?: number }} [breakdown]
 * @returns {Promise<{ hits: number, isGlitch: boolean, rolledDice: number, edgeUsed: boolean, messageId: string | null } | null>}
 */
export async function openSoakDialog(
  defender,
  incomingDamage,
  isPhysical,
  effectiveArmor,
  { rawArmor, hardenedArmor = 0, ap, apHalf, elementResistance = 0 } = {}
) {
  const body = soakBody(defender);
  const soakBonus = soakBonusFor(defender, isPhysical);
  const soakPool = defaultSoakPool(
    defender,
    effectiveArmor,
    isPhysical,
    elementResistance
  );
  // Wound modifiers do not apply to Damage Resistance tests (SR4 p.163)
  const params = createDialogParameters(defender, soakPool, undefined, {
    ignoreModifiers: true,
  });
  const damageType = isPhysical
    ? localize('sr4.damage.physical')
    : localize('sr4.damage.stun');

  const content = await renderTemplate(TEMPLATES.combat.soakDialog, {
    ...params,
    incomingDamage,
    damageType,
    body,
    effectiveArmor,
    soakBonus,
    rawArmor,
    hardenedArmor,
    ap,
    apHalf,
    elementResistance,
  });

  let edgeUsed = false;
  const result = await createRollDialog({
    title: localize('sr4.soak.title'),
    content,
    dice: soakPool,
    onRoll: async (dialog) => {
      edgeUsed = getChecked(dialog, 'edge');
      return dialogActions(
        dialog,
        defender,
        localize('sr4.soak.title'),
        soakPool
      );
    },
  });

  if (!result) return null;
  return {
    hits: result.successes,
    isGlitch: result.isGlitch,
    rolledDice: soakPool,
    edgeUsed,
    messageId: result.messageId,
  };
}
