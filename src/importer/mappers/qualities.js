import { ATTRIBUTE_ABBR_TO_KEY } from './constants.js';
import {
  englishOr,
  importSourceOf,
  mappedName,
  parseNumber,
  upper,
} from './helpers.js';
import { systemApi } from '@sheets/importer/system-api.js';

const EXCEPTIONAL_ATTRIBUTE_NAME =
  /^(?:Exceptional Attribute|Außergewöhnliches Attribut)\s*(?:\((.+)\))?\s*$/i;

/**
 * @param {Record<string, string | string[]>} record
 * @returns {string | null}
 */
function exceptionalAttributeKey(record) {
  const match =
    EXCEPTIONAL_ATTRIBUTE_NAME.exec(String(record.name ?? '').trim()) ??
    EXCEPTIONAL_ATTRIBUTE_NAME.exec(englishOr(record, 'name'));
  if (!match) return null;
  const token = upper(match[1] ?? record.extra);
  if (Object.hasOwn(ATTRIBUTE_ABBR_TO_KEY, token)) {
    return ATTRIBUTE_ABBR_TO_KEY[token];
  }
  return systemApi().import.vocabulary.attributes.includes(token)
    ? token
    : null;
}

/**
 * @param {Record<string, string | string[]>} record
 * @returns {object}
 */
export function toImportQuality(record) {
  const category =
    englishOr(record, 'qualitytype') || englishOr(record, 'category');
  const attribute = exceptionalAttributeKey(record);
  return {
    itemType: 'quality',
    name: mappedName(record, 'Unnamed Quality'),
    category: category === 'Negative' ? 'Negative' : 'Positive',
    bp: parseNumber(record.bp, 0),
    modifiers: attribute
      ? [{ target: 'attributeMaximum', key: attribute, value: 1 }]
      : [],
    source: importSourceOf(record),
  };
}
