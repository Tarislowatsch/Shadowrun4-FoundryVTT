import { ControlModes } from '@domains/rigging/control-modes.js';
import { REALMS, getAvailableRealms } from '@domains/combat/initiative.js';
import { resolveEffectTemplate } from '@effects/world-effect-templates.js';
import { switchRealm } from '@domains/combat/realm-switch.js';
import { LINKED_ACTOR_FIELDS } from '@domains/summoned-entity/owner-link.js';
import { assertVehicle } from './guards.js';
import { hasEdge, monitorTracks } from './read-namespaces.js';

const CONTROL_MODES = Object.values(ControlModes);

const LINK_CHANGE_FIELDS = Object.freeze(
  Object.fromEntries(
    Object.entries(LINKED_ACTOR_FIELDS).map(
      ([type, { ownerField, bondCountField }]) => [
        type,
        Object.freeze(
          bondCountField ? [ownerField, 'bound', bondCountField] : [ownerField]
        ),
      ]
    )
  )
);

/**
 * @param {any} actor
 * @param {string} track
 */
function assertMonitor(actor, track) {
  if (!monitorTracks(actor).includes(track)) {
    throw new TypeError(`${actor.type} has no ${track} monitor`);
  }
}

/**
 * @param {any} vehicle
 * @param {string} mode
 * @returns {Promise<void>}
 */
async function setControlMode(vehicle, mode) {
  assertVehicle(vehicle);
  if (!CONTROL_MODES.includes(mode)) {
    throw new TypeError(`Unknown control mode: ${mode}`);
  }
  await vehicle.update({ 'system.controlMode': mode });
}

/**
 * @param {any} actor
 * @param {string} realm
 * @returns {Promise<boolean>}
 */
async function setRealm(actor, realm) {
  if (!REALMS.includes(realm)) throw new TypeError(`Unknown realm: ${realm}`);
  if (!getAvailableRealms(actor).includes(realm)) {
    throw new TypeError(`${actor.type} cannot enter the ${realm} realm`);
  }
  return switchRealm(actor, realm);
}

/**
 * @param {number} current
 * @param {number} max
 * @param {string} operation
 * @returns {number}
 */
function nextEdge(current, max, operation) {
  switch (operation) {
    case 'add':
      return current < max ? current + 1 : current;
    case 'spend':
      return current > 0 ? current - 1 : current;
    case 'reset':
      return max;
    default:
      throw new TypeError(`Unknown edge operation: ${operation}`);
  }
}

/**
 * @param {any} actor
 * @param {'add' | 'spend' | 'reset'} operation
 * @returns {Promise<Readonly<{ value: number, changed: boolean }>>}
 */
async function adjustEdge(actor, operation) {
  if (!hasEdge(actor)) throw new TypeError(`${actor.type} has no edge`);
  const current = actor.sheetStats.CURRENTEDGE ?? 0;
  const value = nextEdge(current, actor.sheetStats.EDGE ?? 0, operation);
  const changed = value !== current;
  if (changed) await actor.update({ 'system.sheetStats.CURRENTEDGE': value });
  return Object.freeze({ value, changed });
}

/**
 * @param {any} actor
 * @param {string} track
 * @param {number} amount
 * @returns {Promise<void>}
 */
async function dealDamage(actor, track, amount) {
  assertMonitor(actor, track);
  if (!Number.isInteger(amount)) {
    throw new TypeError(`Damage must be a whole number: ${amount}`);
  }
  await actor.dealMonitorDamage(track, amount);
}

/**
 * @param {any} actor
 * @param {string} track
 * @returns {Promise<void>}
 */
async function resetMonitor(actor, track) {
  assertMonitor(actor, track);
  await actor.resetMonitor(track);
}

/**
 * @param {any} item
 * @param {boolean} equipped
 * @returns {Promise<void>}
 */
async function setEquipped(item, equipped) {
  if (typeof item.system.equipped !== 'boolean') {
    throw new TypeError(`${item.type} cannot be equipped`);
  }
  if (typeof equipped !== 'boolean') {
    throw new TypeError('equipped must be true or false');
  }
  if (item.system.equipped === equipped) return;
  await item.update({ 'system.equipped': equipped });
}

/**
 * @param {{ type: string }} actor
 * @param {{ system?: Record<string, unknown> } | undefined} changes
 * @returns {boolean}
 */
function isLinkChange(actor, changes) {
  const fields = LINK_CHANGE_FIELDS[actor.type];
  if (!fields) return false;
  const system = changes?.system ?? {};
  return fields.some((field) => field in system);
}

/**
 * @param {any} actor
 * @param {string} effectId
 * @returns {Promise<unknown>}
 */
async function toggleEffect(actor, effectId) {
  if (!actor.effects.get(effectId)) {
    throw new TypeError(`Unknown effect: ${effectId}`);
  }
  return actor.toggleEffect(effectId);
}

/**
 * @param {any} actor
 * @param {string} templateKey
 * @returns {Promise<unknown>}
 */
async function applyTemplate(actor, templateKey) {
  if (typeof templateKey !== 'string' || !resolveEffectTemplate(templateKey)) {
    throw new TypeError(`Unknown effect template: ${templateKey}`);
  }
  return actor.applyEffectTemplate(templateKey);
}

export function buildWriteNamespaces() {
  return {
    actors: {
      setControlMode,
      setRealm,
      adjustEdge,
      dealDamage,
      resetMonitor,
    },
    items: { setEquipped },
    effects: { toggle: toggleEffect, applyTemplate },
    linkedActors: { isLinkChange },
  };
}
