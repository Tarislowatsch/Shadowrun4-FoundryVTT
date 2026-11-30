import { resolveMagicSplit } from '@domains/magic/split.js';
import { CHARACTER_ATTRIBUTE_KEYS } from '@models/import/import-character.model.js';

/**
 * @typedef {import('@models/import/import-character.model.js').ImportCharacter} ImportCharacter
 * @typedef {{ name: string, type: string, img: string | null, system: Record<string, any> }} ImportedActorData
 */

/**
 * @param {ImportCharacter} character
 * @returns {Record<string, number>}
 */
function sheetStats(character) {
  /** @type {Record<string, number>} */
  const stats = {};
  for (const key of CHARACTER_ATTRIBUTE_KEYS) {
    const value = character.attributes[key];
    if (value !== null) stats[key] = value;
  }
  if (stats.EDGE !== undefined) stats.CURRENTEDGE = stats.EDGE;
  return stats;
}

/**
 * @param {ImportCharacter['magic']} magic
 * @param {number | undefined} magicAttribute
 * @returns {{ spellpower: number, powerPoints: number } | {}}
 */
function magicSplit(magic, magicAttribute) {
  if (magicAttribute === undefined) return {};
  const { magician, adept, powerPoints } = magic;
  const split = resolveMagicSplit(
    { magician, adept, spellpower: magicAttribute - powerPoints, powerPoints },
    magicAttribute
  );
  return { spellpower: split.spellpower, powerPoints: split.powerPoints };
}

/**
 * @param {ImportCharacter['magic']} magic
 * @param {number | undefined} magicAttribute
 * @returns {object}
 */
function magicData(magic, magicAttribute) {
  const { magician, adept, tradition } = magic;
  return {
    magician,
    adept,
    tradition,
    drainAttribute:
      magic.drainAttribute || (tradition === 'HERMETIC' ? 'LOGIC' : 'CHARISMA'),
    ...magicSplit(magic, magicAttribute),
  };
}

/**
 * @param {ImportCharacter['connections']} connections
 * @returns {Record<string, object>}
 */
function connectionData(connections) {
  return Object.fromEntries(
    connections.map((connection, index) => [
      `c${index}`,
      { ...connection, notes: '' },
    ])
  );
}

/**
 * @param {ImportCharacter} character
 * @returns {ImportedActorData}
 */
export function characterActorData(character) {
  const stats = sheetStats(character);
  return {
    name: character.name,
    type: 'character',
    img: character.image || null,
    system: {
      sheetStats: stats,
      metaData: { ...character.metadata },
      descriptionAndNotes: { ...character.description },
      magic: magicData(character.magic, stats.MAGIC),
      technomancy: { technomancer: character.technomancer },
      biocompatibility: character.essenceModifiers.biocompatibility,
      sensitiveSystem: character.essenceModifiers.sensitiveSystem,
      vision: Object.fromEntries(character.vision.map((mode) => [mode, true])),
      connections: connectionData(character.connections),
      conditionMonitor: {
        physical: { value: character.damage.physical },
        stun: { value: character.damage.stun },
      },
    },
  };
}
