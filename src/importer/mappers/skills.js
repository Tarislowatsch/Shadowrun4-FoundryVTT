import { importSourceOf, lower, mappedName, upper } from './helpers.js';
import { ATTRIBUTE_ABBR_TO_KEY } from './constants.js';

/** @type {Readonly<Record<string, string>>} */
const SKILL_CATEGORY_MAP = Object.freeze({
  academic: 'ACADEMIC',
  professional: 'ACADEMIC',
  interest: 'HOBBY',
  hobby: 'HOBBY',
  street: 'STREET',
  language: 'LANGUAGE',
  combat: 'COMBAT',
  physical: 'PHYSICAL',
  social: 'SOCIAL',
  technical: 'TECHNICAL',
  vehicle: 'VEHICLE',
  magical: 'MAGIC',
  resonance: 'RESONANCE',
});

/**
 * @param {unknown} raw
 * @returns {string}
 */
export function skillCategory(raw) {
  return SKILL_CATEGORY_MAP[lower(raw).replace(/\s*active$/, '')] ?? 'MISC';
}

/**
 * @param {Record<string, string | string[]>} record
 * @returns {object}
 */
export function toImportSkill(record) {
  return {
    itemType: 'skill',
    name: mappedName(record, 'Unnamed Skill'),
    skillType: /\bactive\b/.test(lower(record.category))
      ? 'active'
      : 'knowledge',
    attribute: ATTRIBUTE_ABBR_TO_KEY[upper(record.attribute)] ?? '',
    category: skillCategory(record.category),
    group: String(record.skillgroup ?? '').trim(),
    source: importSourceOf(record),
  };
}
