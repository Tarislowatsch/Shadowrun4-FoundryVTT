import { buildExistingItemIndex, lowerName } from './pack-item-match.js';
import { planPackImport } from './plan-pack-import.js';

const CHUNK_SIZE = 100;

/**
 * @typedef {import('./plan-pack-import.js').PackImportTranslation & {
 *   updateExisting?: boolean,
 *   skipDuplicates?: boolean,
 * }} ImportToPackOptions
 */

/**
 * @typedef {object} ImportToPackResult
 * @property {number} created
 * @property {number} updated
 * @property {number} skipped
 * @property {import('./plan-pack-import.js').PackImportProblem[]} problems
 * @property {import('./plan-pack-import.js').TranslationEntry[]} itemNames
 */

/**
 * @template T
 * @param {T[]} list
 * @param {(chunk: T[]) => Promise<unknown>} write
 * @returns {Promise<void>}
 */
async function inChunks(list, write) {
  for (let i = 0; i < list.length; i += CHUNK_SIZE) {
    await write(list.slice(i, i + CHUNK_SIZE));
  }
}

/**
 * @param {any} pack
 * @param {unknown[]} entries
 * @param {ImportToPackOptions} [options]
 * @returns {Promise<ImportToPackResult>}
 */
export async function importToPack(
  pack,
  entries,
  { updateExisting = false, skipDuplicates = true, ...translation } = {}
) {
  if (pack?.metadata?.type !== 'Item') {
    throw new TypeError('importToPack needs an Item compendium');
  }
  if (!Array.isArray(entries)) {
    throw new TypeError('importToPack needs an array of entries');
  }
  const known = skipDuplicates
    ? new Set(
        [...(await pack.getIndex())].map((entry) => lowerName(entry.name))
      )
    : new Set();
  const existingIndex = updateExisting
    ? buildExistingItemIndex([
        ...(await pack.getIndex({
          fields: ['system.chummerId', 'system.label', 'system.nameEn'],
        })),
      ])
    : null;

  const { docs, updates, skipped, problems, itemNames } = planPackImport(
    entries,
    { ...translation, existingIndex, skipDuplicates, known }
  );

  await inChunks(docs, (chunk) =>
    Item.createDocuments(chunk, { pack: pack.collection })
  );
  await inChunks(updates, (chunk) =>
    Item.updateDocuments(chunk, { pack: pack.collection })
  );

  return {
    created: docs.length,
    updated: updates.length,
    skipped,
    problems,
    itemNames,
  };
}
