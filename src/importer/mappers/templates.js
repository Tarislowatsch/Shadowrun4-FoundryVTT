import {
  asList,
  importSourceOf,
  mappedName,
  parseNumber,
  parseQualities,
  parseBonus,
  parsePowerList,
  mergeVariantOverBase,
} from './helpers.js';
import { critterActorType, ATTRIBUTE_MAP } from './constants.js';

/**
 * @typedef {import('./helpers.js').ImportTemplate & { itemType: 'metatype', category: string, baseMetatype?: string, attributes: Record<string, { min: number, max: number, aug: number }>, movement: string }} ImportMetatypeData
 * @typedef {{ name: string, rating: number, ratingFormula: string, specialization: string }} ImportCritterSkill
 * @typedef {import('./helpers.js').ImportTemplate & { itemType: 'critter', category: string, actorType: 'npc'|'spirit'|'sprite', baseTemplate?: string, attributes: Record<string, { value: number, formula: string }>, movement: string, complexForms: string[], optionalComplexForms: string[], skills: ImportCritterSkill[] }} ImportCritterData
 */

/**
 * @param {Record<string, unknown>} record
 * @returns {Record<string, { min: number, max: number, aug: number }>}
 */
function parseAttributes(record) {
  return Object.fromEntries(
    ATTRIBUTE_MAP.map(([prefix, key]) => [
      key,
      {
        min: parseNumber(record[`${prefix}min`], 0),
        max: parseNumber(record[`${prefix}max`], 0),
        aug: parseNumber(record[`${prefix}aug`], 0),
      },
    ])
  );
}

/**
 * @param {Record<string, unknown>} record
 * @returns {Omit<ImportMetatypeData, 'itemType' | 'name' | 'category' | 'attributes' | 'source'>}
 */
function sharedTemplateFields(record) {
  return {
    bp: parseNumber(record.bp, 0),
    movement: String(record.movement ?? '').trim(),
    qualities: parseQualities(record),
    ...parseBonus(record),
    powers: parsePowerList(record, 'powers'),
    optionalPowers: parsePowerList(record, 'optionalpowers'),
  };
}

/**
 * @param {Record<string, unknown>} record
 * @returns {ImportMetatypeData}
 */
export function toImportMetatype(record) {
  return {
    itemType: 'metatype',
    name: mappedName(record, 'Unnamed Metatype'),
    category: String(record.category ?? '').trim() || 'Metahuman',
    attributes: parseAttributes(record),
    ...sharedTemplateFields(record),
    source: importSourceOf(record),
  };
}

/**
 * @param {Record<string, unknown>} variant
 * @param {Record<string, unknown>} parent
 * @returns {ImportMetatypeData}
 */
export function toImportMetavariant(variant, parent) {
  return mergeVariantOverBase(variant, parent, toImportMetatype, {
    unnamedFallback: 'Unnamed Metavariant',
    baseNameField: 'baseMetatype',
  });
}

/**
 * @param {string} value
 * @returns {boolean}
 */
function isForceFormula(value) {
  return /F/i.test(value);
}

/**
 * @param {Record<string, unknown>} record
 * @param {boolean} forceBased
 * @returns {Record<string, { value: number, formula: string }>}
 */
function parseCritterAttributes(record, forceBased) {
  return Object.fromEntries(
    ATTRIBUTE_MAP.map(([prefix, key]) => {
      const raw = String(record[`${prefix}min`] ?? '').trim();
      return [
        key,
        forceBased && isForceFormula(raw)
          ? { value: 0, formula: raw }
          : { value: parseNumber(raw, 0), formula: '' },
      ];
    })
  );
}

/**
 * @param {Record<string, unknown>} record
 * @param {boolean} forceBased
 * @returns {ImportCritterSkill[]}
 */
function parseSkills(record, forceBased) {
  const entries = [];
  for (const entry of asList(record.skills, 'skill', 'group')) {
    const el =
      typeof entry === 'object'
        ? /** @type {Record<string, unknown> | null} */ (entry)
        : null;
    const name = String(el ? (el['#text'] ?? '') : (entry ?? '')).trim();
    if (!name) continue;
    const rawRating = String(el?.rating ?? '0');
    const specialization = String(el?.spec ?? '').trim();
    const formula = forceBased && isForceFormula(rawRating);
    entries.push({
      name,
      rating: formula ? 0 : parseNumber(rawRating, 0),
      ratingFormula: formula ? rawRating : '',
      specialization,
    });
  }
  return entries;
}

/**
 * @param {Record<string, unknown>} record
 * @returns {ImportCritterData}
 */
export function toImportCritter(record) {
  const category = String(record.category ?? '').trim();
  const actorType = critterActorType(category);
  const forceBased = actorType !== 'npc';

  return {
    itemType: 'critter',
    name: mappedName(record, 'Unnamed Critter'),
    category,
    actorType,
    attributes: parseCritterAttributes(record, forceBased),
    ...sharedTemplateFields(record),
    complexForms: parsePowerList(record, 'complexforms', 'complexform'),
    optionalComplexForms: parsePowerList(
      record,
      'optionalcomplexforms',
      'complexform'
    ),
    skills: parseSkills(record, forceBased),
    source: importSourceOf(record),
  };
}

/**
 * @param {Record<string, unknown>} variant
 * @param {Record<string, unknown>} parent
 * @returns {ImportCritterData}
 */
export function toImportCritterVariant(variant, parent) {
  return mergeVariantOverBase(variant, parent, toImportCritter, {
    unnamedFallback: 'Unnamed Variant',
    baseNameField: 'baseTemplate',
    extraFields: (variantRecord, base) => {
      const variantCFs = parsePowerList(
        variantRecord,
        'complexforms',
        'complexform'
      );
      const variantOptCFs = parsePowerList(
        variantRecord,
        'optionalcomplexforms',
        'complexform'
      );
      const variantSkills = parseSkills(
        variantRecord,
        base.actorType !== 'npc'
      );
      return {
        complexForms: variantCFs.length ? variantCFs : base.complexForms,
        optionalComplexForms: variantOptCFs.length
          ? variantOptCFs
          : base.optionalComplexForms,
        skills: variantSkills.length ? variantSkills : base.skills,
      };
    },
  });
}
