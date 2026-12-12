import { handleAttackRoll } from '@domains/combat/dialogs/attack.js';
import { handleSkillRoll } from '@domains/combat/dialogs/skills.js';
import {
  handleFreeRoll,
  openActionDialog,
  openMatrixActionDialog,
} from '@utils/dialog/standard-dialogs.js';
import { reloadWeapon } from '@domains/combat/weapons.js';
import {
  REALMS,
  getAvailableRealms,
  getCombatantRealm,
} from '@domains/combat/initiative.js';
import { SpellcastingFlow } from '@domains/magic/flow/spellcasting-flow.js';
import { SummoningFlow } from '@domains/summoned-entity/flow/summoning-flow.js';
import { BindingFlow } from '@domains/summoned-entity/flow/binding-flow.js';
import { DismissalFlow } from '@domains/summoned-entity/flow/dismissal-flow.js';
import { ThreadingFlow } from '@domains/resonance/threading-flow.js';
import { CybercombatFlow } from '@domains/matrix/flow/cybercombat-flow.js';
import { ControlModes } from '@domains/rigging/control-modes.js';
import { openDroneAttackDialog } from '@domains/rigging/drone-attack.js';
import { openDroneRollDialog } from '@domains/rigging/drone-roll-dialog.js';
import {
  OWNER_LINK_FIELDS,
  findLinkedActors,
} from '@domains/summoned-entity/owner-link.js';
import { confirmAndUnlink } from '@domains/summoned-entity/dialogs/unlink.js';
import { getAllEffectTemplates } from '@effects/world-effect-templates.js';
import { ACTION_CATEGORY_VALUES } from '@models/actions/actions.model.js';
import { HEALING_TRACKS } from '@domains/healing/natural-healing.js';
import { canRest, rest } from '@domains/healing/flow/natural-healing-flow.js';

const HEALING_ACTOR_TYPES = new Set(['character', 'npc']);

/**
 * @param {import('@documents/index').SR4Actor} actor
 * @param {Item} weapon
 * @returns {Promise<boolean>}
 */
async function attack(actor, weapon) {
  const skill = actor.findByAttackSkill(
    /** @type {any} */ (weapon.system).attackSkill
  );
  if (!skill) return false;
  await handleAttackRoll(actor, skill.name, weapon);
  return true;
}

/**
 * @param {string} actorType
 * @returns {string | undefined}
 */
function ownerLinkField(actorType) {
  return Object.hasOwn(OWNER_LINK_FIELDS, actorType)
    ? OWNER_LINK_FIELDS[actorType]
    : undefined;
}

/**
 * @param {any} actor
 * @param {string} track
 */
function assertHealing(actor, track) {
  if (!HEALING_ACTOR_TYPES.has(actor.type)) {
    throw new TypeError(`${actor.type} cannot heal by resting`);
  }
  if (!HEALING_TRACKS.includes(track)) {
    throw new TypeError(`Not a healing track: ${track}`);
  }
}

export function buildActionNamespaces() {
  return {
    rolls: {
      ACTION_CATEGORIES: ACTION_CATEGORY_VALUES,
      skill: async (actor, skillName) => handleSkillRoll(actor, skillName),
      free: handleFreeRoll,
      action: openActionDialog,
      matrixAction: openMatrixActionDialog,
    },
    combat: { attack, reload: reloadWeapon },
    magic: {
      castSpell: async (actor, spell) => SpellcastingFlow.start(actor, spell),
    },
    summoning: {
      summon: async (actor, entityType) =>
        SummoningFlow.start(actor, entityType),
      summonWatcher: async (actor) => SummoningFlow.startWatcher(actor),
      bind: async (actor, target) => BindingFlow.start(actor, target),
      bindTargeted: async (actor, entityType) =>
        BindingFlow.startTargeted(actor, entityType),
      dismiss: async (actor, entityType) =>
        DismissalFlow.start(actor, entityType),
    },
    resonance: {
      thread: async (actor) => ThreadingFlow.start(actor),
    },
    matrix: {
      attack: async (actor) => CybercombatFlow.start(actor),
      jackOut: async (actor) => CybercombatFlow.jackOut(actor),
    },
    rigging: {
      CONTROL_MODES: Object.freeze(Object.values(ControlModes)),
      openDroneAttack: openDroneAttackDialog,
      openDroneRoll: openDroneRollDialog,
    },
    initiative: {
      REALMS,
      availableRealms: getAvailableRealms,
      combatantRealm: getCombatantRealm,
    },
    linkedActors: {
      find: findLinkedActors,
      confirmAndUnlink,
      ownerLinkField,
    },
    effects: { templates: getAllEffectTemplates },
    healing: {
      TRACKS: HEALING_TRACKS,
      rest: async (actor, track) => {
        assertHealing(actor, track);
        return rest(actor, track);
      },
      canRest: (actor, track) => {
        assertHealing(actor, track);
        return canRest(actor, track);
      },
    },
  };
}
