import { DESCRIPTION_FIELDS } from './import-baseline.js';
import { withoutCurrentEdge } from './sheet-stats.js';

/**
 * @typedef {import('@models/actor/basecharacter.model').SR4Connection} SR4Connection
 */

/**
 * @typedef {object} RemovedConnection
 * @property {string} key
 * @property {string} name
 * @property {string} notes
 */

/**
 * @typedef {object} ConnectionSyncPlan
 * @property {Record<string, SR4Connection>} merged
 * @property {Array<[string, SR4Connection]>} unmatched
 */

/**
 * @param {SR4Connection} connection
 * @returns {string}
 */
function matchKey({ type, name }) {
  return `${type}::${name.trim().toLowerCase()}`;
}

/**
 * @param {Record<string, SR4Connection>} existing
 * @returns {Map<string, Array<[string, SR4Connection]>>}
 */
function queueByMatchKey(existing) {
  /** @type {Map<string, Array<[string, SR4Connection]>>} */
  const queues = new Map();
  for (const entry of Object.entries(existing)) {
    const key = matchKey(entry[1]);
    queues.set(key, [...(queues.get(key) ?? []), entry]);
  }
  return queues;
}

/**
 * @param {string} key
 * @param {Record<string, unknown>} taken
 * @returns {string}
 */
function freeKey(key, taken) {
  let candidate = key;
  for (let n = 1; candidate in taken; n++) candidate = `${key}-${n}`;
  return candidate;
}

/**
 * @param {Record<string, SR4Connection>} [existing]
 * @param {Record<string, SR4Connection>} [imported]
 * @returns {ConnectionSyncPlan}
 */
export function planConnectionSync(existing = {}, imported = {}) {
  const queues = queueByMatchKey(existing);
  const merged = Object.fromEntries(
    Object.entries(imported).map(([key, connection]) => {
      const match = queues.get(matchKey(connection))?.shift();
      return [
        key,
        { ...connection, notes: connection.notes || (match?.[1].notes ?? '') },
      ];
    })
  );
  return { merged, unmatched: [...queues.values()].flat() };
}

/**
 * @param {ConnectionSyncPlan} plan
 * @returns {RemovedConnection[]}
 */
export function removedConnections({ unmatched }) {
  return unmatched
    .filter(
      ([, connection]) =>
        !connection.keepOnReimport &&
        (connection.name.trim() || connection.notes)
    )
    .map(([key, { name, notes }]) => ({ key, name, notes }));
}

/**
 * @param {ConnectionSyncPlan} plan
 * @param {string[]} keepKeys
 * @returns {Record<string, SR4Connection>}
 */
export function resolveConnections({ merged, unmatched }, keepKeys) {
  const result = { ...merged };
  for (const [key, connection] of unmatched) {
    if (connection.keepOnReimport || keepKeys.includes(key)) {
      result[freeKey(key, result)] = { ...connection, keepOnReimport: true };
    }
  }
  return result;
}

/**
 * @param {Record<string, any>} existingSystem
 * @param {Record<string, any>} importedSystem
 * @param {Record<string, string>} [baseline]
 * @returns {{ keep: string[], conflicts: string[] }}
 */
export function planDescriptionSync(existingSystem, importedSystem, baseline) {
  const existing = existingSystem.descriptionAndNotes ?? {};
  const imported = importedSystem.descriptionAndNotes ?? {};
  /** @type {{ keep: string[], conflicts: string[] }} */
  const plan = { keep: [], conflicts: [] };
  for (const field of DESCRIPTION_FIELDS) {
    const current = existing[field] ?? '';
    const incoming = imported[field] ?? '';
    const base = baseline?.[field];
    if (current === incoming || current === base) continue;
    if (base === undefined) {
      if (current) plan.conflicts.push(field);
      continue;
    }
    plan[incoming === base ? 'keep' : 'conflicts'].push(field);
  }
  return plan;
}

/**
 * @param {Record<string, any>} importedSystem
 * @param {{ connections: Record<string, SR4Connection>, keepDescriptionFields: string[] }} choices
 * @returns {Record<string, any>}
 */
export function buildReimportSystemUpdate(
  importedSystem,
  { connections, keepDescriptionFields }
) {
  const descriptionAndNotes = { ...importedSystem.descriptionAndNotes };
  for (const field of keepDescriptionFields) delete descriptionAndNotes[field];
  const system = {
    ...importedSystem,
    descriptionAndNotes,
    connections: foundry.data.operators.ForcedReplacement.create(connections),
  };
  delete system.conditionMonitor;
  if (importedSystem.sheetStats) {
    system.sheetStats = withoutCurrentEdge(importedSystem.sheetStats);
  }
  return system;
}
