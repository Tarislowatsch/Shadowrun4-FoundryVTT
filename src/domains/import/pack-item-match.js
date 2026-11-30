/**
 * @param {unknown} value
 * @returns {string}
 */
export function lowerName(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

/**
 * @typedef {object} ExistingItemIndex
 * @property {Map<string, string>} byGuid
 * @property {Map<string, string[]>} byName
 * @property {Map<string, string>} guidById
 */

/**
 * @param {Map<string, string>} byGuid
 * @param {string | undefined} guid
 * @param {string} id
 */
function setFirstGuid(byGuid, guid, id) {
  if (!guid) return;
  if (byGuid.has(guid)) {
    console.warn(
      `SR4 | Importer: duplicate chummerId "${guid}" in pack, using first match for update-matching.`
    );
    return;
  }
  byGuid.set(guid, id);
}

/**
 * @param {Array<{ _id: string, name?: string, system?: { chummerId?: string, nameEn?: string } }>} indexEntries
 * @returns {ExistingItemIndex}
 */
export function buildExistingItemIndex(indexEntries) {
  /** @type {Map<string, string>} */
  const byGuid = new Map();
  /** @type {Map<string, string[]>} */
  const byName = new Map();
  /** @type {Map<string, string>} */
  const guidById = new Map();
  for (const entry of indexEntries) {
    const guid = entry.system?.chummerId;
    const name = lowerName(entry.name);
    if (name) {
      const ids = byName.get(name);
      if (!ids) byName.set(name, [entry._id]);
      else {
        if (ids.length === 1) {
          console.warn(
            `SR4 | Importer: duplicate item name "${entry.name}" in pack, trying the items in pack order for update-matching.`
          );
        }
        ids.push(entry._id);
      }
    }
    setFirstGuid(byGuid, guid, entry._id);
    if (guid) guidById.set(entry._id, guid);
  }
  for (const entry of indexEntries) {
    const nameEn = lowerName(entry.system?.nameEn);
    if (!nameEn) continue;
    const ids = byName.get(nameEn);
    if (!ids) byName.set(nameEn, [entry._id]);
    else if (!ids.includes(entry._id)) ids.push(entry._id);
  }
  return { byGuid, byName, guidById };
}

/**
 * @param {string} key
 * @param {string} name
 * @param {ExistingItemIndex} index
 * @param {Set<string>} [reserved]
 * @returns {string | null}
 */
export function resolveExistingItemId(key, name, index, reserved = new Set()) {
  if (key && index.byGuid.has(key)) return index.byGuid.get(key);
  const ids = index.byName.get(lowerName(name)) ?? [];
  return (
    ids.find((id) => {
      if (reserved.has(id)) return false;
      const owner = index.guidById.get(id);
      return !key || !owner || owner === key;
    }) ?? null
  );
}

const UPDATE_FIELDS = [
  'nameEn',
  'sourceCode',
  'sourceBookEn',
  'chummerId',
  'label',
];

/**
 * @param {string} matchId
 * @param {{ name: string, system: Record<string, unknown> }} data
 * @returns {{ _id: string, system: Record<string, unknown> } | null}
 */
export function buildUpdatePayload(matchId, data) {
  const fields = UPDATE_FIELDS.filter((field) => data.system[field]);
  if (fields.length === 0) return null;
  return {
    _id: matchId,
    system: Object.fromEntries(
      fields.map((field) => [field, data.system[field]])
    ),
  };
}
