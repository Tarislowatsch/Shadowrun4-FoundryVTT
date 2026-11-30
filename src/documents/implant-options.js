import { SYSTEM_ID } from '@utils/game/system-id.js';

/**
 * @typedef {{ id: string, type: string, system: { installedModIds?: string[], essence?: number }, flags: Record<string, any> }} ItemLike
 */

/**
 * @param {ItemLike} item
 * @returns {boolean}
 */
function belongsToHost(item) {
  return (
    item.type === 'Implant' &&
    item.system.essence === 0 &&
    item.flags[SYSTEM_ID]?.importedBy?.key !== undefined
  );
}

/**
 * @param {ItemLike[]} deleted
 * @param {ItemLike[]} remaining
 * @returns {string[]}
 */
export function implantOptionIdsToDelete(deleted, remaining) {
  const options = new Map(
    remaining.filter(belongsToHost).map((i) => [i.id, i])
  );
  const result = [];
  const queue = [...deleted];
  while (queue.length) {
    const host = queue.shift();
    for (const id of host.system.installedModIds ?? []) {
      const option = options.get(id);
      if (!option) continue;
      options.delete(id);
      result.push(id);
      queue.push(option);
    }
  }
  return result;
}

/**
 * @param {any} actor
 * @param {any[]} deleted
 * @param {{ keepImplantOptions?: boolean }} options
 * @returns {Promise<void>}
 */
export async function deleteInstalledImplantOptions(actor, deleted, options) {
  if (options.keepImplantOptions) return;
  const ids = implantOptionIdsToDelete(deleted, actor.items.contents);
  if (ids.length) await actor.deleteEmbeddedDocuments('Item', ids);
}
