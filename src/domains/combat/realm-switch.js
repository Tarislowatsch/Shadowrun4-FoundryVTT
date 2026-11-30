import { getCombatantRealm } from '@domains/combat/initiative.js';
import { SYSTEM_ID } from '@utils/game/system-id.js';

/**
 * @param {{ uuid: string }} actor
 * @returns {any | null}
 */
export function findActiveCombatant(actor) {
  const combatants = game.combat?.combatants;
  if (!combatants) return null;
  return [...combatants].find((c) => c.actor?.uuid === actor.uuid) ?? null;
}

/**
 * @param {any} actor
 * @param {any | null} combatant
 * @returns {string}
 */
function currentRealm(actor, combatant) {
  return combatant
    ? getCombatantRealm(combatant)
    : actor.system.realm || 'physical';
}

/**
 * @param {any} actor
 * @param {string} realm
 * @param {any | null} [combatant]
 * @returns {Promise<boolean>}
 */
export async function switchRealm(
  actor,
  realm,
  combatant = findActiveCombatant(actor)
) {
  const current = currentRealm(actor, combatant);
  if (current === realm) return true;
  if (current === 'matrix' && actor.system.matrix?.jammedBy) {
    ui.notifications.warn(
      game.i18n.localize('sr4.matrix.cybercombat.jammedBlock')
    );
    return false;
  }
  if (combatant) {
    await combatant.setFlag(SYSTEM_ID, 'realm', realm);
    if (combatant.initiative !== null) {
      await combatant.combat.rollInitiative([combatant.id]);
    }
  } else {
    await actor.update({ 'system.realm': realm });
  }
  return true;
}
