import {
  commerceFields,
  englishOr,
  importSourceOf,
  lower,
  mappedName,
  parseDecimal,
  parseNumber,
  pickFixedValue,
} from './helpers.js';

export const UNNAMED_IMPLANT = 'Unnamed Implant';

const BASE_GRADE = /alpha|beta|delta/;
const SECOND_HAND_MARKER = /\b(second-?hand|used|gebraucht)\b/;
const ADAPSIN_MARKER = /adapsin/;

/** @type {Record<string, string>} */
const SECOND_HAND_GRADES = {
  STANDARD: 'SECOND_HAND',
  ALPHA: 'ALPHA_SECOND_HAND',
};

/**
 * @param {unknown} raw
 * @returns {string}
 */
function normalizeGrade(raw) {
  const str = lower(raw);
  const base = str.match(BASE_GRADE)?.[0].toUpperCase() ?? 'STANDARD';
  if (!SECOND_HAND_MARKER.test(str)) return base;
  return SECOND_HAND_GRADES[base] ?? base;
}

/**
 * @param {unknown} raw
 * @param {number} rating
 * @param {string} itemName
 * @param {boolean} strict
 * @returns {number | null}
 */
function resolveEssence(raw, rating, itemName, strict) {
  const str = pickFixedValue(String(raw ?? '').trim(), rating)
    .replace(/,/g, '.')
    .trim();
  if (!str) return 0;
  if (/^\d*\.?\d+$/.test(str)) return parseDecimal(str, 0);
  const match =
    str.match(/^Rating\s*\*\s*(\d*\.?\d+)$/i) ??
    str.match(/^(\d*\.?\d+)\s*\*\s*Rating$/i);
  if (match)
    return Math.round((rating || 1) * parseFloat(match[1]) * 100) / 100;
  const message = `unknown essence "${String(raw)}"`;
  if (strict) {
    console.warn(`Implant "${itemName}": ${message}`);
    return null;
  }
  console.warn(`Implant "${itemName}": ${message}, imported with 0`);
  return 0;
}

/**
 * @param {Record<string, unknown>} record
 * @param {'CYBERWARE'|'BIOWARE'} implantType
 * @param {{ strictEssence?: boolean }} [options]
 * @returns {object}
 */
export function toImportImplant(
  record,
  implantType,
  { strictEssence = false } = {}
) {
  const rating = parseNumber(record.rating, 0);
  const rawGrade = englishOr(record, 'grade');
  const name = mappedName(record, UNNAMED_IMPLANT);
  return {
    itemType: 'implant',
    name,
    implantType,
    grade: normalizeGrade(rawGrade),
    adapsin:
      implantType === 'CYBERWARE' && ADAPSIN_MARKER.test(lower(rawGrade)),
    essence: resolveEssence(record.ess, rating, name, strictEssence),
    rating,
    capacity: parseNumber(record.capacity, 0),
    commerce: commerceFields(record),
    source: importSourceOf(record),
  };
}
