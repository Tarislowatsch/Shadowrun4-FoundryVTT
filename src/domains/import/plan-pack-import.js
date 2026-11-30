import { applyTranslation } from '@domains/translation/parse-name-translations.js';
import { applyGuidFallback } from '@domains/translation/reference-pack-translation.js';
import { ImportValidationError } from './import-validation-error.js';
import { importId, importSourceName, isRecord } from './import-source.js';
import {
  buildUpdatePayload,
  lowerName,
  resolveExistingItemId,
} from './pack-item-match.js';
import { toItemData } from './to-item-data.js';

/**
 * @typedef {import('@domains/translation/parse-name-translations.js').TranslationData} TranslationData
 * @typedef {import('@domains/translation/parse-name-translations.js').TranslationEntry} TranslationEntry
 * @typedef {import('@domains/translation/reference-pack-translation.js').GuidTranslation} GuidTranslation
 * @typedef {{ kind: 'invalidItem', name: string, key: string, message: string }} PackImportProblem
 */

/**
 * @typedef {object} PackImportTranslation
 * @property {TranslationData | null} [translations]
 * @property {string | null} [lang]
 * @property {Map<string, GuidTranslation> | null} [referenceNames]
 */

/**
 * @typedef {object} PackImportPlan
 * @property {Array<{ name: string, type: string, system: object }>} docs
 * @property {Array<{ _id: string, system: object }>} updates
 * @property {number} skipped
 * @property {PackImportProblem[]} problems
 * @property {TranslationEntry[]} itemNames
 */

/**
 * @param {unknown} value
 * @returns {string}
 */
function trimmed(value) {
  return typeof value === 'string' ? value.trim() : '';
}

/**
 * @param {unknown} entry
 * @returns {{ name: string, type: string, system: object }}
 */
function itemDataOf(entry) {
  if (!isRecord(entry)) {
    throw new ImportValidationError(
      importSourceName(entry),
      'expected an object'
    );
  }
  const source = { ...entry };
  delete source.key;
  return toItemData(source);
}

/**
 * @param {unknown[]} entries
 * @param {PackImportTranslation & {
 *   existingIndex: import('./pack-item-match.js').ExistingItemIndex | null,
 *   skipDuplicates: boolean,
 *   known: Set<string>,
 * }} options
 * @returns {PackImportPlan}
 */
export function planPackImport(
  entries,
  {
    translations = null,
    lang = null,
    referenceNames = null,
    existingIndex,
    skipDuplicates,
    known,
  }
) {
  const seen = new Set(known);
  /** @type {PackImportPlan} */
  const plan = {
    docs: [],
    updates: [],
    skipped: 0,
    problems: [],
    itemNames: [],
  };

  /** @type {Array<{ key: string, sourceName: string, data: { name: string, type: string, system: object } }>} */
  const prepared = [];
  const seenKeys = new Set();

  for (const entry of entries) {
    let key = '';
    let mapped;
    try {
      key = importId(entry, 'key');
      mapped = itemDataOf(entry);
    } catch (err) {
      if (!(err instanceof ImportValidationError)) throw err;
      console.warn(err.message, err.cause);
      plan.problems.push({
        kind: 'invalidItem',
        name: err.itemName,
        key,
        message: err.message,
      });
      continue;
    }
    if (key && seenKeys.has(key)) {
      plan.skipped += 1;
      continue;
    }
    if (key) seenKeys.add(key);
    const sourceCode = trimmed(
      /** @type {{ source?: { book?: unknown } }} */ (entry).source?.book
    );
    const { data: translated, translationEntry } = applyTranslation(
      mapped,
      { chummerId: key, sourceCode },
      translations,
      lang
    );
    if (translationEntry) plan.itemNames.push(translationEntry);
    prepared.push({
      key,
      sourceName: lowerName(mapped.name),
      data: applyGuidFallback(translated, referenceNames),
    });
  }

  const reserved = new Set(
    prepared
      .map(({ key }) => key && existingIndex?.byGuid.get(key))
      .filter(Boolean)
  );
  const updatedIds = new Set();
  const createdSourceNames = new Set();

  for (const { key, sourceName, data } of prepared) {
    const matchId =
      existingIndex &&
      resolveExistingItemId(key, sourceName, existingIndex, reserved);
    if (matchId) {
      const update = updatedIds.has(matchId)
        ? null
        : buildUpdatePayload(matchId, data);
      if (update) {
        updatedIds.add(matchId);
        plan.updates.push(update);
      } else plan.skipped += 1;
      continue;
    }

    const nameKey = lowerName(data.name);
    if (
      (skipDuplicates && seen.has(nameKey)) ||
      (existingIndex && !key && createdSourceNames.has(sourceName))
    ) {
      plan.skipped += 1;
      continue;
    }
    seen.add(nameKey);
    createdSourceNames.add(sourceName);
    plan.docs.push(data);
  }

  return plan;
}
