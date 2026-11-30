import {
  importSourceOf,
  lower,
  mappedName,
  parseDecimal,
  parseNumber,
} from './helpers.js';

/**
 * @param {unknown} raw
 * @returns {boolean}
 */
function isLeveled(raw) {
  const levels = lower(raw);
  return levels === 'yes' || levels === 'true' || parseNumber(levels, 0) > 0;
}

/**
 * @param {Record<string, unknown>} record
 * @returns {{ cost: number, leveled: boolean, rating: number }}
 */
function powerStats(record) {
  if (record.pointsperlevel !== undefined) {
    const rating = parseNumber(record.rating, 0);
    return {
      cost: parseDecimal(record.pointsperlevel, 0),
      leveled: rating > 0,
      rating: Math.max(rating, 1),
    };
  }
  return {
    cost: parseDecimal(record.points, 0),
    leveled: isLeveled(record.levels),
    rating: 1,
  };
}

/**
 * @param {Record<string, unknown>} record
 * @returns {object}
 */
export function toImportPower(record) {
  const { cost, leveled, rating } = powerStats(record);
  return {
    itemType: 'power',
    name: mappedName(record, 'Unnamed Power'),
    cost,
    ratingMode: leveled ? 'rated' : 'none',
    rating,
    source: importSourceOf(record),
  };
}
