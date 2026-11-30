import { migratableWorldPacks } from '@utils/game/world-packs.js';

const BASE_ESSENCE = 6;
const CHARACTER_TYPES = ['character', 'npc'];

/**
 * @param {{ system: { derivedStats: { essenceLossCyber: number, essenceLossBio: number } } }} actor
 * @returns {boolean}
 */
function losesEssence(actor) {
  const { essenceLossCyber, essenceLossBio } = actor.system.derivedStats;
  return essenceLossCyber + essenceLossBio > 0;
}

/**
 * @param {{ type: string, _source: { system: { sheetStats: { ESSENCE?: number } } } }} actor
 * @returns {boolean}
 */
function hasDriftedEssence(actor) {
  if (!CHARACTER_TYPES.includes(actor.type)) return false;
  return (
    actor._source.system.sheetStats.ESSENCE < BASE_ESSENCE &&
    losesEssence(actor)
  );
}

/**
 * @param {Array<{ id: string, type: string }>} actors
 * @param {{ pack?: string }} [operation]
 * @returns {Promise<number>}
 */
async function resetActors(actors, operation = {}) {
  const plan = actors.filter(hasDriftedEssence).map((actor) => ({
    _id: actor.id,
    'system.sheetStats.ESSENCE': BASE_ESSENCE,
  }));
  if (plan.length > 0) {
    await CONFIG.Actor.documentClass.updateDocuments(plan, {
      render: false,
      ...operation,
    });
  }
  return plan.length;
}

/**
 * @returns {Promise<number>}
 */
export async function resetWorldEssenceBase() {
  let reset = await resetActors(game.actors.contents);
  for (const pack of migratableWorldPacks()) {
    if (pack.metadata.type !== 'Actor') continue;
    reset += await resetActors(await pack.getDocuments(), {
      pack: pack.collection,
    });
  }
  return reset;
}
