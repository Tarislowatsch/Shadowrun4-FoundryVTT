import { importKeyOf } from './import-provenance.js';

const MOD_KINDS = Object.freeze([
  Object.freeze({
    hosts: ['Ranged Weapon', 'Melee Weapon'],
    mod: 'Weapon Mod',
  }),
  Object.freeze({ hosts: ['Armor'], mod: 'Armor Mod' }),
  Object.freeze({ hosts: ['Implant'], mod: 'Implant' }),
]);

/**
 * @typedef {object} ActorItemLike
 * @property {string} id
 * @property {string} name
 * @property {string} type
 * @property {Record<string, any>} system
 * @property {Record<string, any>} [flags]
 */

/**
 * @typedef {object} ModLink
 * @property {string} hostKey
 * @property {string[]} modKeys
 */

/**
 * @param {ActorItemLike[]} items
 * @param {(type: string) => boolean} acceptsType
 * @returns {Map<string, ActorItemLike>}
 */
function itemsByImportKey(items, acceptsType) {
  /** @type {Map<string, ActorItemLike>} */
  const map = new Map();
  for (const item of items) {
    const key = importKeyOf(item);
    if (key && acceptsType(item.type) && !map.has(key)) map.set(key, item);
  }
  return map;
}

/**
 * @param {ActorItemLike} host
 * @param {string[]} linkedIds
 * @param {Set<string>} [newItemIds]
 * @returns {string[] | null}
 */
function installedModIdsAfterLink(host, linkedIds, newItemIds) {
  if (!newItemIds || newItemIds.has(host.id)) return linkedIds;
  const installed = host.system.installedModIds ?? [];
  const added = linkedIds.filter(
    (id) => newItemIds.has(id) && !installed.includes(id)
  );
  return added.length ? [...installed, ...added] : null;
}

/**
 * @param {ActorItemLike} weapon
 * @param {ActorItemLike[]} items
 * @returns {boolean}
 */
function acceptsAmmoLink(weapon, items) {
  const loadedId = weapon.system.loadedAmmoId;
  return !loadedId || !items.some((item) => item.id === loadedId);
}

/**
 * @param {ActorItemLike[]} items
 * @param {ModLink[]} modLinks
 * @param {{ hosts: readonly string[], mod: string }} kind
 * @param {Set<string>} [newItemIds]
 * @returns {Array<{ _id: string, 'system.installedModIds': string[] }>}
 */
function planModLinks(items, modLinks, kind, newItemIds) {
  const hosts = itemsByImportKey(items, (t) => kind.hosts.includes(t));
  const mods = itemsByImportKey(items, (t) => t === kind.mod);

  const updates = [];
  for (const link of modLinks) {
    const host = hosts.get(link.hostKey);
    const linkedIds = link.modKeys
      .map((key) => mods.get(key)?.id)
      .filter((id) => id !== undefined);
    if (!host || !linkedIds.length) continue;
    const ids = installedModIdsAfterLink(host, linkedIds, newItemIds);
    if (ids) updates.push({ _id: host.id, 'system.installedModIds': ids });
  }
  return updates;
}

/**
 * @param {ActorItemLike[]} items
 * @param {ModLink[]} modLinks
 * @param {Set<string>} [newItemIds]
 * @returns {Array<{ _id: string, 'system.installedModIds': string[] }>}
 */
export function planInstalledModLinks(items, modLinks, newItemIds) {
  return MOD_KINDS.flatMap((kind) =>
    planModLinks(items, modLinks, kind, newItemIds)
  );
}

/**
 * @param {ActorItemLike[]} items
 * @param {Array<{ weaponKey: string, ammoKey: string, currentAmmo: number }>} ammoLinks
 * @returns {Array<{ _id: string, 'system.loadedAmmoId': string, 'system.currentAmmo': number }>}
 */
export function planAmmoLinks(items, ammoLinks) {
  const weapons = itemsByImportKey(items, (t) => t === 'Ranged Weapon');
  const ammo = itemsByImportKey(items, (t) => t === 'Ammo');

  const updates = [];
  for (const link of ammoLinks) {
    const weapon = weapons.get(link.weaponKey);
    const clip = ammo.get(link.ammoKey);
    if (!weapon || !clip) continue;
    if (!acceptsAmmoLink(weapon, items)) continue;
    updates.push({
      _id: weapon.id,
      'system.loadedAmmoId': clip.id,
      'system.currentAmmo': link.currentAmmo,
    });
  }
  return updates;
}
