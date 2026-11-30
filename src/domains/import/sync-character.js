import { importKeyOf, matchImported } from './import-provenance.js';

/**
 * @typedef {object} EmbeddedItemLike
 * @property {string} id
 * @property {string} name
 * @property {string} type
 * @property {Record<string, any>} system
 */

/**
 * @typedef {object} DocumentSyncPlan
 * @property {Array<object>} toCreate
 * @property {Array<{_id: string, [key: string]: unknown}>} toUpdate
 * @property {string[]} toDeleteIds
 */

/**
 * @typedef {object} ImportedDocData
 * @property {string} name
 * @property {string} type
 * @property {Record<string, any>} system
 * @property {Record<string, any>} flags
 */

/**
 * @typedef {import('./actor-items.js').InvalidImportItem} InvalidImportItem
 */

const RUNTIME_ITEM_FIELDS = [
  'currentAmmo',
  'loadedAmmoId',
  'installedModIds',
  'hasCustomName',
  'equipped',
  'selectedChoices',
];

/**
 * @param {string} type
 * @param {string} name
 * @returns {string}
 */
function itemKey(type, name) {
  return `${type}::${name}`;
}

/**
 * @param {Record<string, any>} system
 * @returns {Record<string, any>}
 */
function withoutRuntimeFields(system) {
  return Object.fromEntries(
    Object.entries(system).filter(([key]) => !RUNTIME_ITEM_FIELDS.includes(key))
  );
}

/**
 * @param {Array<EmbeddedItemLike & { flags?: Record<string, any> }>} existingItems
 * @param {ImportedDocData[]} importedItems
 * @returns {DocumentSyncPlan}
 */
export function planGenericItemSync(existingItems, importedItems) {
  const { matched, toCreate, toDelete } = matchImported(
    existingItems,
    importedItems
  );
  const toUpdate = matched.map(([item, data]) => ({
    _id: item.id,
    ...(item.system.hasCustomName ? {} : { name: data.name }),
    system: withoutRuntimeFields(data.system),
    flags: data.flags,
  }));
  return { toCreate, toUpdate, toDeleteIds: toDelete.map((i) => i.id) };
}

/**
 * Skill items are matched on (system.type, name). Matches are always
 * updated (rating/specialization reflect Chummer's current values), missing
 * skills are created. Active skills that exist but are absent from the
 * import are left alone (the canonical skill list is exhaustive, so
 * "absent" only happens for skills that were never included in the
 * comparison, e.g. a partial re-import); knowledge skills absent from the
 * import are deleted, since the knowledge skill list only ever contains
 * skills the character actually took.
 *
 * @param {EmbeddedItemLike[]} existingItems
 * @param {Array<{ name: string, type: string, system: object }>} importedSkillItems
 * @returns {DocumentSyncPlan}
 */
export function planSkillSync(existingItems, importedSkillItems) {
  const existingSkills = existingItems.filter((i) => i.type === 'Skill');

  /** @type {Map<string, EmbeddedItemLike>} */
  const existingByKey = new Map();
  for (const item of existingSkills) {
    existingByKey.set(itemKey(item.system?.type, item.name), item);
  }

  /** @type {Set<string>} */
  const importedKeys = new Set();

  /** @type {object[]} */
  const toCreate = [];
  /** @type {Array<{_id: string, [key: string]: unknown}>} */
  const toUpdate = [];

  for (const skill of importedSkillItems) {
    const key = itemKey(skill.system?.type, skill.name);
    importedKeys.add(key);
    const existing = existingByKey.get(key);
    if (!existing) {
      toCreate.push(skill);
      continue;
    }
    toUpdate.push({
      _id: existing.id,
      'system.rating': skill.system.rating,
      'system.specialization': skill.system.specialization ?? '',
    });
  }

  const toDeleteIds = existingSkills
    .filter(
      (item) =>
        item.system?.type === 'knowledge' &&
        !importedKeys.has(itemKey(item.system?.type, item.name))
    )
    .map((item) => item.id);

  return { toCreate, toUpdate, toDeleteIds };
}

/**
 * @param {string[]} toDeleteIds
 * @param {Array<{ id: string, name: string, flags?: Record<string, any> }>} existingItems
 * @param {InvalidImportItem[]} invalidItems
 * @returns {string[]}
 */
export function withoutInvalidDeletes(
  toDeleteIds,
  existingItems,
  invalidItems
) {
  if (!invalidItems.length) return toDeleteIds;
  const keys = new Set(invalidItems.map((i) => i.key).filter(Boolean));
  const names = new Set(invalidItems.filter((i) => !i.key).map((i) => i.name));
  const kept = new Set(
    existingItems
      .filter((item) => keys.has(importKeyOf(item)) || names.has(item.name))
      .map((item) => item.id)
  );
  return toDeleteIds.filter((id) => !kept.has(id));
}
