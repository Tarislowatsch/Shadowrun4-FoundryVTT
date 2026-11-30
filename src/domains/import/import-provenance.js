import { SYSTEM_ID } from '@utils/game/system-id.js';
import { IMPORT_FORMAT_VERSION } from '@models/import/import-item.model.js';

/**
 * @typedef {object} ImportedBy
 * @property {string} module
 * @property {number} formatVersion
 * @property {string} key
 */

/**
 * @typedef {object} ProvenanceDoc
 * @property {string} type
 * @property {string} name
 * @property {Record<string, any>} [flags]
 */

/**
 * @template {ProvenanceDoc} E
 * @template {ProvenanceDoc} I
 * @typedef {object} ImportMatch
 * @property {Array<[E, I]>} matched
 * @property {I[]} toCreate
 * @property {E[]} toDelete
 */

/**
 * @param {ProvenanceDoc} doc
 * @returns {string}
 */
function typeNameKey({ type, name }) {
  return `${type}::${name}`;
}

/**
 * @param {{ flags?: Record<string, any> }} doc
 * @returns {string | undefined}
 */
export function importKeyOf(doc) {
  return doc.flags?.[SYSTEM_ID]?.importedBy?.key;
}

/**
 * @param {ProvenanceDoc} doc
 * @returns {string | undefined}
 */
function typedImportKey(doc) {
  const key = importKeyOf(doc);
  return key === undefined ? undefined : `${doc.type}::${key}`;
}

/**
 * @param {string} [module]
 * @returns {<T extends ProvenanceDoc>(data: T, guid?: unknown) => T}
 */
export function createImportKeyAssigner(module = SYSTEM_ID) {
  /** @type {Map<string, number>} */
  const seen = new Map();
  return (data, guid) => {
    const base = typeNameKey(data);
    const occurrence = seen.get(base) ?? 0;
    seen.set(base, occurrence + 1);
    const key = String(guid ?? '').trim() || `${base}#${occurrence}`;
    /** @type {ImportedBy} */
    const importedBy = {
      module,
      formatVersion: IMPORT_FORMAT_VERSION,
      key,
    };
    return {
      ...data,
      ...(data.effects ? { effects: flagImportedEffects(data.effects) } : {}),
      flags: {
        ...data.flags,
        [SYSTEM_ID]: { ...data.flags?.[SYSTEM_ID], importedBy },
      },
    };
  };
}

/**
 * @param {Array<Record<string, any>>} effects
 * @returns {Array<Record<string, any>>}
 */
function flagImportedEffects(effects) {
  /** @type {Map<string, number>} */
  const seen = new Map();
  return effects.map((effect) => {
    const choice = effect.flags?.[SYSTEM_ID]?.mentorChoice;
    const base = choice
      ? `choice:${choice.set}:${choice.name}`
      : `effect:${effect.name}`;
    const occurrence = seen.get(base) ?? 0;
    seen.set(base, occurrence + 1);
    const key = `${base}#${occurrence}`;
    const importedEffect = {
      key,
      changeKeys: (effect.changes ?? []).map((c) => c.key),
    };
    return {
      ...effect,
      flags: {
        ...effect.flags,
        [SYSTEM_ID]: { ...effect.flags?.[SYSTEM_ID], importedEffect },
      },
    };
  });
}

/**
 * @template {ProvenanceDoc} E
 * @template {ProvenanceDoc} I
 * @param {E[]} existing
 * @param {I[]} imported
 * @returns {ImportMatch<E, I>}
 */
export function matchImported(existing, imported) {
  /** @type {Map<string, E>} */
  const byKey = new Map();
  for (const doc of existing) {
    const key = typedImportKey(doc);
    if (key && !byKey.has(key)) byKey.set(key, doc);
  }

  /** @type {Set<E>} */
  const used = new Set();
  /** @type {Array<[E, I]>} */
  const matched = [];
  /** @type {I[]} */
  const pending = [];
  for (const data of imported) {
    const doc = byKey.get(/** @type {string} */ (typedImportKey(data)));
    if (doc) {
      used.add(doc);
      matched.push([doc, data]);
    } else {
      pending.push(data);
    }
  }

  /** @type {Map<string, E[]>} */
  const byTypeName = new Map();
  for (const doc of existing) {
    if (used.has(doc)) continue;
    const key = typeNameKey(doc);
    byTypeName.set(key, [...(byTypeName.get(key) ?? []), doc]);
  }

  /** @type {I[]} */
  const toCreate = [];
  for (const data of pending) {
    const doc = byTypeName.get(typeNameKey(data))?.shift();
    if (doc) {
      used.add(doc);
      matched.push([doc, data]);
    } else {
      toCreate.push(data);
    }
  }

  const importedKeys = new Set(imported.map(typedImportKey));
  const toDelete = existing.filter((doc) => {
    const key = typedImportKey(doc);
    return !used.has(doc) && key !== undefined && !importedKeys.has(key);
  });

  return { matched, toCreate, toDelete };
}
