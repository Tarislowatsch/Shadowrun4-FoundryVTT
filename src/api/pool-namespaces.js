import { soakPoolParts } from '@domains/combat/dialogs/soak.js';
import { ControlModes } from '@domains/rigging/control-modes.js';
import {
  DroneActions,
  getVehicleStat,
} from '@domains/rigging/rigger-lookup.js';
import {
  resolveDronePool,
  resolveRigger,
} from '@domains/rigging/pool-resolver.js';
import { assertVehicle } from './guards.js';

const ARMOR_TYPES = Object.freeze([null, 'ballistic', 'impact']);
const DAMAGE_TYPES = Object.freeze(['physical', 'stun']);
const DRONE_ACTIONS = Object.values(DroneActions);

/**
 * @typedef {Readonly<{ key: string, label: string, value: number }>} ApiPoolPart
 * @typedef {Readonly<{ total: number, parts: readonly ApiPoolPart[] }>} ApiPool
 */

/**
 * @param {{ key: string, label: string, value: number }[]} parts
 * @returns {readonly ApiPoolPart[]}
 */
function freezeParts(parts) {
  return Object.freeze(parts.map((part) => Object.freeze({ ...part })));
}

/**
 * @param {{ key: string, label: string, value: number }[]} parts
 * @returns {ApiPool}
 */
function toPool(parts) {
  const total = Math.max(
    0,
    parts.reduce((sum, part) => sum + part.value, 0)
  );
  return Object.freeze({ total, parts: freezeParts(parts) });
}

/**
 * @param {any} actor
 * @param {{ armor?: 'ballistic' | 'impact' | null, damageType?: 'physical' | 'stun', magical?: boolean }} [options]
 * @returns {ApiPool}
 */
function soak(
  actor,
  { armor = null, damageType = 'physical', magical = false } = {}
) {
  if (!ARMOR_TYPES.includes(armor)) {
    throw new TypeError(`Unknown armor type: ${armor}`);
  }
  if (!DAMAGE_TYPES.includes(damageType)) {
    throw new TypeError(`Unknown damage type: ${damageType}`);
  }
  return toPool(
    soakPoolParts(actor, armor, damageType === 'physical', {
      magical: magical === true,
    })
  );
}

/**
 * @param {any} vehicle
 * @param {any} item
 * @returns {ApiPool}
 */
function autosoft(vehicle, item) {
  assertVehicle(vehicle);
  if (item.type !== 'Autosoft') {
    throw new TypeError(`Not an autosoft: ${item.type}`);
  }
  return toPool([
    {
      key: 'pilot',
      label: 'sr4.vehicle.pilot',
      value: getVehicleStat(vehicle, 'pilot'),
    },
    {
      key: 'autosoft',
      label: item.name,
      value: item.system.rating ?? 0,
    },
  ]);
}

/**
 * @param {any} vehicle
 * @param {string} action
 * @param {{ melee?: boolean }} [options]
 * @returns {Promise<Readonly<{ total: number, mode: string, parts: readonly ApiPoolPart[], warnings: readonly string[] }>>}
 */
async function dronePool(vehicle, action, { melee = false } = {}) {
  assertVehicle(vehicle);
  if (!DRONE_ACTIONS.includes(action)) {
    throw new TypeError(`Unknown drone action: ${action}`);
  }
  const rigger = await resolveRigger(vehicle);
  const stored = vehicle.system.controlMode || ControlModes.AUTONOMOUS;
  const mode = rigger ? stored : ControlModes.AUTONOMOUS;
  const { pool, parts, warnings } = resolveDronePool(
    vehicle,
    rigger,
    mode,
    action,
    { melee }
  );
  return Object.freeze({
    total: pool,
    mode,
    parts: freezeParts(parts),
    warnings: Object.freeze([...warnings]),
  });
}

export function buildPoolNamespaces() {
  return {
    rolls: { pools: Object.freeze({ soak, autosoft }) },
    rigging: { dronePool },
  };
}
