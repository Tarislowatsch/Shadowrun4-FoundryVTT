// SR4A p. 252–253: Healing, Healing Modifiers Table, Slower Healing

export const HealingTracks = Object.freeze({
  STUN: 'stun',
  PHYSICAL: 'physical',
});

export const HEALING_TRACKS = Object.freeze(Object.values(HealingTracks));

export const HEALING_INTERVALS = Object.freeze({
  [HealingTracks.STUN]: 'hour',
  [HealingTracks.PHYSICAL]: 'day',
});

export const HEALING_CONDITIONS = Object.freeze({
  GOOD: 0,
  AVERAGE: -1,
  POOR: -2,
  BAD: -3,
  TERRIBLE: -4,
});

export const NO_SUPPLIES_MODIFIER = -3;
export const MAX_ASSISTANTS = 3;
const AWAKENED_MODIFIER = -2;

/**
 * @typedef {{ key: string, label: string, value: number }} HealingPoolPart
 * @typedef {'noDamage' | 'stunFirst' | 'overflow'} RestBlocker
 */

/**
 * @param {any} actor
 * @param {string} track
 * @returns {RestBlocker | null}
 */
export function restBlocker(actor, track) {
  const monitor = actor.system.conditionMonitor;
  const { value, max } = monitor[track];
  if (value <= 0) return 'noDamage';
  if (track !== HealingTracks.PHYSICAL) return null;
  if (!actor.system.simpleHp && monitor.stun.value > 0) return 'stunFirst';
  if (value > max) return 'overflow';
  return null;
}

/**
 * @param {any} actor
 * @param {string} key
 * @returns {HealingPoolPart}
 */
function attributePart(actor, key) {
  return { key, label: `sr4.stats.${key}`, value: actor.getAttribute(key) };
}

/**
 * @param {any} actor
 * @param {string} track
 * @param {boolean} slowerHealing
 * @returns {HealingPoolPart[]}
 */
function attributeParts(actor, track, slowerHealing) {
  if (track === HealingTracks.STUN) {
    return [attributePart(actor, 'BODY'), attributePart(actor, 'WILLPOWER')];
  }
  const body = attributePart(actor, 'BODY');
  return slowerHealing ? [body] : [body, { ...body }];
}

/**
 * @param {any} system
 * @returns {boolean}
 */
function isAwakenedOrEmerged(system) {
  return Boolean(
    system.magic?.magician ||
      system.magic?.adept ||
      system.technomancy?.technomancer
  );
}

/**
 * @param {any} system
 * @returns {number}
 */
function implantModifier(system) {
  const derived = system.derivedStats ?? {};
  const loss = (derived.essenceLossCyber ?? 0) + (derived.essenceLossBio ?? 0);
  return -Math.floor(loss / 2);
}

/**
 * @param {any} actor
 * @param {string} track
 * @param {{ slowerHealing?: boolean }} [options]
 * @returns {HealingPoolPart[]}
 */
export function healingPoolParts(actor, track, { slowerHealing = false } = {}) {
  const system = actor.system;
  const modifiers = [
    {
      key: 'healingModifier',
      label: 'sr4.bonus.healingModifier',
      value: system.modifiers?.healingModifier ?? 0,
    },
    {
      key: 'awakened',
      label: 'sr4.healing.patient.awakened',
      value: isAwakenedOrEmerged(system) ? AWAKENED_MODIFIER : 0,
    },
    {
      key: 'implants',
      label: 'sr4.healing.patient.implants',
      value: implantModifier(system),
    },
  ];
  return [
    ...attributeParts(actor, track, slowerHealing),
    ...modifiers.filter((part) => part.value !== 0),
  ];
}

/**
 * @param {HealingPoolPart[]} parts
 * @returns {number}
 */
export function sumPoolParts(parts) {
  return parts.reduce((sum, part) => sum + part.value, 0);
}

/**
 * @param {{ condition?: string, medkitRating?: number, assistants?: number }} situation
 * @returns {number}
 */
export function situationModifier({
  condition = 'AVERAGE',
  medkitRating = 0,
  assistants = 0,
}) {
  const conditions =
    HEALING_CONDITIONS[condition] ?? HEALING_CONDITIONS.AVERAGE;
  const supplies = medkitRating > 0 ? medkitRating : NO_SUPPLIES_MODIFIER;
  const help = Math.min(Math.max(assistants, 0), MAX_ASSISTANTS);
  return conditions + supplies + help;
}
