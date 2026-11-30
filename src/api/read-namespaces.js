import { SR4Attributes } from '@models/attribute.enum.js';
import { ControlModes } from '@domains/rigging/control-modes.js';
import {
  LINKED_ACTOR_FIELDS,
  OWNER_LINK_FIELDS,
} from '@domains/summoned-entity/owner-link.js';
import { isMeleeWeapon, isRangedWeapon } from '@models/items/weapons.model.js';

const EDGE_ACTOR_TYPES = new Set(['character', 'npc', 'spirit', 'sprite']);

/**
 * @typedef {Readonly<{ value: number, max: number }>} ApiMonitor
 * @typedef {Readonly<{
 *   realm: string,
 *   technomancer: boolean,
 *   jammed: boolean,
 *   armor: Readonly<{ ballistic: number, impact: number }> | null,
 *   monitors: Readonly<Record<string, ApiMonitor>>,
 *   edge: Readonly<{ current: number, max: number }> | null,
 *   linkedToOwner: boolean,
 *   bond: Readonly<{ bound: boolean, services?: number, tasks?: number }> | null,
 * }>} ApiActorStatus
 */

const ACTOR_MONITOR_TRACKS = Object.freeze({
  device: Object.freeze(['matrix']),
});

/**
 * @param {{ type: string }} actor
 * @returns {boolean}
 */
export function hasEdge(actor) {
  return EDGE_ACTOR_TYPES.has(actor.type);
}

/**
 * @param {{ type: string, system?: Record<string, any> }} actor
 * @returns {string[]}
 */
export function monitorTracks(actor) {
  const tracks = ACTOR_MONITOR_TRACKS[actor.type];
  return Object.keys(actor.system?.conditionMonitor ?? {}).filter(
    (track) => !tracks || tracks.includes(track)
  );
}

/**
 * @param {any} actor
 * @returns {Readonly<Record<string, ApiMonitor>>}
 */
function readMonitors(actor) {
  const monitors = {};
  for (const track of monitorTracks(actor)) {
    const monitor = actor.system.conditionMonitor[track];
    monitors[track] = Object.freeze({
      value: monitor.value ?? 0,
      max: monitor.max ?? 0,
    });
  }
  return Object.freeze(monitors);
}

/**
 * @param {string} actorType
 * @param {Record<string, any>} system
 * @returns {ApiActorStatus['bond']}
 */
function readBond(actorType, system) {
  const countField = LINKED_ACTOR_FIELDS[actorType]?.bondCountField;
  if (!countField) return null;
  return Object.freeze({
    bound: system.bound === true,
    [countField]: system[countField] ?? 0,
  });
}

/**
 * @param {any} actor
 * @returns {ApiActorStatus}
 */
function status(actor) {
  const system = actor.system ?? {};
  const ownerField = OWNER_LINK_FIELDS[actor.type];
  const armor = system.armor;
  return Object.freeze({
    realm: system.realm || 'physical',
    technomancer: system.technomancy?.technomancer === true,
    jammed: Boolean(system.matrix?.jammedBy),
    armor:
      armor && typeof armor === 'object'
        ? Object.freeze({
            ballistic: armor.ballistic ?? 0,
            impact: armor.impact ?? 0,
          })
        : null,
    monitors: readMonitors(actor),
    edge: hasEdge(actor)
      ? Object.freeze({
          current: actor.sheetStats.CURRENTEDGE ?? 0,
          max: actor.sheetStats.EDGE ?? 0,
        })
      : null,
    linkedToOwner: Boolean(ownerField && system[ownerField]),
    bond: readBond(actor.type, system),
  });
}

/**
 * @param {any} actor
 * @returns {Readonly<{ controlMode: string, body: number, pilot: number, armor: number, sensor: number, handling: number, speed: number, accel: number, response: number }> | null}
 */
function vehicle(actor) {
  if (actor.type !== 'vehicle') return null;
  const system = actor.system ?? {};
  return Object.freeze({
    controlMode: system.controlMode || ControlModes.AUTONOMOUS,
    body: system.effectiveBody ?? 0,
    pilot: system.effectivePilot ?? 0,
    armor: system.effectiveArmor ?? 0,
    sensor: system.effectiveSensor ?? 0,
    handling: system.effectiveHandling ?? 0,
    speed: system.effectiveSpeed ?? 0,
    accel: system.effectiveAccel ?? 0,
    response: system.response ?? 0,
  });
}

/**
 * @param {any} actor
 * @param {string} key
 * @returns {number}
 */
function attribute(actor, key) {
  if (!Object.hasOwn(SR4Attributes, key)) {
    throw new TypeError(`Unknown attribute: ${key}`);
  }
  return actor.getAttribute(key);
}

/**
 * @param {any} item
 * @returns {Readonly<{ kind: 'ranged' | 'melee', damage: number, damageType: string, ap: number, attackSkill: string, equipped: boolean, ammo: Readonly<{ current: number, max: number }> | null, reach: number | null }> | null}
 */
function weapon(item) {
  const ranged = isRangedWeapon(item);
  if (!ranged && !isMeleeWeapon(item)) return null;
  const system = item.system ?? {};
  return Object.freeze({
    kind: ranged ? 'ranged' : 'melee',
    damage: system.effectiveDamage ?? system.damage ?? 0,
    damageType: system.effectiveDamageType ?? system.damageType ?? '',
    ap: system.effectiveAP ?? system.ap ?? 0,
    attackSkill: system.attackSkill || 'NONE',
    equipped: system.equipped === true,
    ammo:
      ranged && system.maxAmmo > 0
        ? Object.freeze({
            current: system.currentAmmo ?? 0,
            max: system.maxAmmo,
          })
        : null,
    reach: ranged ? null : (system.reach ?? 0),
  });
}

/**
 * @param {any} item
 * @returns {Readonly<{ type: string, category: string, rating: number, attribute: string, label: string, specialization: string, group: string }> | null}
 */
function skill(item) {
  if (item.type !== 'Skill') return null;
  const system = item.system ?? {};
  return Object.freeze({
    type: system.type || 'active',
    category: system.category || 'MISC',
    rating: system.rating ?? 0,
    attribute: system.attribute ?? '',
    label: system.label ?? '',
    specialization: system.specialization ?? '',
    group: system.group ?? '',
  });
}

/**
 * @param {any} item
 * @returns {Readonly<{ category: string, type: string, combatType: string, range: string, duration: string, dv: number, damageType: string, element: string, area: boolean }> | null}
 */
function spell(item) {
  if (item.type !== 'Spell') return null;
  const system = item.system ?? {};
  return Object.freeze({
    category: system.category ?? '',
    type: system.type ?? '',
    combatType: system.combatType ?? '',
    range: system.range ?? '',
    duration: system.duration ?? '',
    dv: system.dv ?? 0,
    damageType: system.damageType ?? '',
    element: system.element ?? '',
    area: system.area === true,
  });
}

/**
 * @param {any} item
 * @returns {Readonly<{ category: string, rating: number, complexForm: boolean }> | null}
 */
function program(item) {
  if (item.type !== 'Program') return null;
  const system = item.system ?? {};
  return Object.freeze({
    category: system.category ?? '',
    rating: system.rating ?? 0,
    complexForm: system.complexform === true,
  });
}

/**
 * @param {any} item
 * @returns {Readonly<{ category: string, actionType: string, dice: number, linkedItemId: string | null }> | null}
 */
function action(item) {
  if (item.type !== 'Action') return null;
  const system = item.system ?? {};
  return Object.freeze({
    category: system.category ?? '',
    actionType: system.actionType || 'SIMPLE',
    dice: (system.rating1 ?? 0) + (system.rating2 ?? 0),
    linkedItemId: system.linkedItemId || null,
  });
}

/**
 * @param {any} item
 * @returns {Readonly<{ description: string, equipped: boolean | null, rating: number | null, category: string }>}
 */
function info(item) {
  const system = item.system ?? {};
  return Object.freeze({
    description: system.description ?? '',
    equipped: typeof system.equipped === 'boolean' ? system.equipped : null,
    rating: typeof system.rating === 'number' ? system.rating : null,
    category: system.category ?? '',
  });
}

export function buildReadNamespaces() {
  return {
    actors: { status, vehicle, attribute },
    items: { weapon, skill, spell, program, action, info },
  };
}
