import { SYSTEM_ID } from '@utils/game/system-id.js';
import {
  LINKED_ACTOR_FIELDS,
  findLinkedActors,
} from '@domains/summoned-entity/owner-link.js';
import { invalidItemProblems } from './actor-items.js';
import { applyDocumentPlan } from './document-steps.js';
import { errorText } from './error-text.js';
import { importKeyOf, matchImported } from './import-provenance.js';
import { createLinkedActors } from './linked-actors.js';
import { withoutCurrentEdge } from './sheet-stats.js';
import {
  planGenericItemSync,
  withoutInvalidDeletes,
} from './sync-character.js';

/**
 * @typedef {import('./linked-actors.js').PreparedLinkedActor} PreparedLinkedActor
 * @typedef {import('./linked-actors.js').LinkedActorData} LinkedActorData
 * @typedef {import('./linked-actors.js').LinkedActorProblem | { kind: 'critterTypeChanged', name: string, from: string, to: string }} LinkedSyncProblem
 */

/**
 * @typedef {object} LinkedSyncPlan
 * @property {Array<[any, PreparedLinkedActor]>} matched
 * @property {PreparedLinkedActor[]} toCreate
 * @property {any[]} toRemove
 * @property {Array<[any, PreparedLinkedActor]>} unflagged
 */

const SYNCED_VEHICLE_FIELDS = Object.freeze([
  'vehicleType',
  'body',
  'pilot',
  'response',
  'armor',
  'sensor',
  'handling',
  'speed',
  'accel',
  'cost',
  'availability',
]);

/**
 * @param {any} owner
 * @param {PreparedLinkedActor[]} linked
 * @returns {LinkedSyncPlan}
 */
export function planLinkedSync(owner, linked) {
  const owned = findLinkedActors(owner.uuid);
  const byData = new Map(linked.map((entry) => [entry.data, entry]));
  const entryOf = (data) =>
    /** @type {PreparedLinkedActor} */ (byData.get(data));
  const { matched, toCreate, toDelete } = matchImported(
    owned.filter((actor) => importKeyOf(actor) !== undefined),
    linked.map((entry) => entry.data)
  );
  const byName = matchImported(
    owned.filter((actor) => importKeyOf(actor) === undefined),
    toCreate
  );
  return {
    matched: matched.map(([actor, data]) => [actor, entryOf(data)]),
    toCreate: toCreate.map(entryOf),
    toRemove: toDelete,
    unflagged: byName.matched.map(([actor, data]) => [actor, entryOf(data)]),
  };
}

/**
 * @param {LinkedSyncPlan} plan
 * @param {string[]} adoptIds
 * @returns {LinkedSyncPlan}
 */
export function withAdopted(plan, adoptIds) {
  const adopted = plan.unflagged.filter(([actor]) =>
    adoptIds.includes(actor.id)
  );
  const adoptedEntries = new Set(adopted.map(([, entry]) => entry));
  return {
    matched: [...plan.matched, ...adopted],
    toCreate: plan.toCreate.filter((entry) => !adoptedEntries.has(entry)),
    toRemove: plan.toRemove,
    unflagged: [],
  };
}

/**
 * @param {string} type
 * @param {Record<string, any>} system
 * @returns {Record<string, any>}
 */
function syncedSystem(type, system) {
  if (type === 'vehicle') {
    return Object.fromEntries(
      SYNCED_VEHICLE_FIELDS.map((field) => [field, system[field]])
    );
  }
  const { levelField, typeField } =
    LINKED_ACTOR_FIELDS[/** @type {'spirit' | 'sprite'} */ (type)];
  return {
    [levelField]: system[levelField],
    [typeField]: system[typeField],
    sheetStats: withoutCurrentEdge(system.sheetStats),
  };
}

/**
 * @param {any} actor
 * @param {PreparedLinkedActor} entry
 * @returns {Promise<void>}
 */
async function syncVehicleItems(actor, { data, invalidItems }) {
  const existing = actor.items.contents;
  const plan = planGenericItemSync(existing, data.items);
  await applyDocumentPlan(actor, 'Item', {
    ...plan,
    toDeleteIds: withoutInvalidDeletes(
      plan.toDeleteIds,
      existing,
      invalidItems
    ),
  });
}

/**
 * @param {any} actor
 * @param {LinkedActorData} data
 * @returns {LinkedSyncProblem[]}
 */
function typeChange(actor, data) {
  const field = LINKED_ACTOR_FIELDS[data.type]?.typeField;
  if (!field) return [];
  const from = actor.system[field];
  const to = data.system[field];
  return from === to
    ? []
    : [{ kind: 'critterTypeChanged', name: data.name, from, to }];
}

/**
 * @param {any} actor
 * @param {PreparedLinkedActor} entry
 * @returns {Promise<LinkedSyncProblem[]>}
 */
async function updateLinkedActor(actor, entry) {
  const { data, importedImage, invalidItems } = entry;
  const changed = typeChange(actor, data);
  try {
    await actor.update({
      name: data.name,
      ...(importedImage ? { img: importedImage } : {}),
      system: syncedSystem(data.type, data.system),
      flags: data.flags,
    });
    if (data.type === 'vehicle') await syncVehicleItems(actor, entry);
  } catch (err) {
    console.error(err);
    return [
      { kind: 'linkedActorFailed', name: data.name, message: errorText(err) },
    ];
  }
  return [...changed, ...invalidItemProblems(invalidItems)];
}

/**
 * @param {any[]} toRemove
 * @param {string[]} keepIds
 * @returns {Promise<LinkedSyncProblem[]>}
 */
async function removeLinkedActors(toRemove, keepIds) {
  const removeIds = toRemove
    .filter((actor) => !keepIds.includes(actor.id))
    .map((actor) => actor.id);
  const unlink = toRemove
    .filter((actor) => keepIds.includes(actor.id))
    .map((actor) => ({
      _id: actor.id,
      [`flags.${SYSTEM_ID}.importedBy`]:
        new foundry.data.operators.ForcedDeletion(),
    }));
  try {
    if (removeIds.length) await Actor.deleteDocuments(removeIds);
    if (unlink.length) await Actor.updateDocuments(unlink);
  } catch (err) {
    console.error(err);
    return [{ kind: 'linkedStepFailed', message: errorText(err) }];
  }
  return [];
}

/**
 * @param {any} owner
 * @param {LinkedSyncPlan} plan
 * @param {string[]} keepIds
 * @returns {Promise<LinkedSyncProblem[]>}
 */
export async function applyLinkedSync(owner, plan, keepIds) {
  const removed = await removeLinkedActors(plan.toRemove, keepIds);
  const updated = await Promise.all(
    plan.matched.map(([actor, entry]) => updateLinkedActor(actor, entry))
  );
  return [
    ...removed,
    ...updated.flat(),
    ...(await createLinkedActors(owner, plan.toCreate)),
  ];
}
