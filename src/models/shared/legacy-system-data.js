import { ActionType } from '@models/actions/action-types.js';
import { SKILL_CATEGORY_KEYS } from '@models/actions/skill-categories.js';

/** @type {Record<string, string>} */
const TRADITION_MAP = {
  NONE: '',
  SHAMAN: 'SHAMANIC',
  WICCA: 'GARDNERIAN_WICCA',
  CHAOS: 'CHAOS_MAGIC',
};

/** @type {Record<string, string>} */
const IMPLANT_TYPE_MAP = {
  cyberware: 'CYBERWARE',
  bioware: 'BIOWARE',
  nanoware: 'NANOWARE',
  geneware: 'GENEWARE',
};

/** @type {Record<string, string>} */
const IMPLANT_GRADE_MAP = {
  standard: 'STANDARD',
  alpha: 'ALPHA',
  beta: 'BETA',
  delta: 'DELTA',
  'second-hand': 'SECOND_HAND',
};

/** @type {Record<string, string>} */
const SKILL_CATEGORY_MAP = Object.fromEntries(
  SKILL_CATEGORY_KEYS.map((key) => [key.toLowerCase(), key])
);

const ACTION_TYPE_KEYS = Object.keys(ActionType);

/** @type {Record<string, string>} */
const ACTION_TYPE_MAP = Object.fromEntries(
  ACTION_TYPE_KEYS.map((key) => [key.toLowerCase(), key])
);

/** @type {Record<string, string>} */
const MENTOR_CATEGORY_MAP = {
  Disonance: 'Dissonance',
};

/** @type {Record<string, string>} */
const FIRING_MODE_MAP = {
  SS: 'SINGLE_SHOT',
  SA: 'SEMI_AUTOMATIC',
  BF: 'BURST_FIRE',
  FA: 'FULL_AUTO',
  'SS/SA': 'SINGLE_SEMI',
  'SS/SA/BF': 'SINGLE_SEMI_BURST',
  'SS/SA/BF/FA': 'SINGLE_SEMI_BURST_FULL_AUTO',
  'BF/FA': 'BURST_FULL_AUTO',
  'SA/BF': 'SEMI_BURST',
  'SA/BF/FA': 'SEMI_BURST_FULL_AUTO',
};

/**
 * @param {object|null|undefined} source
 * @param {string} key
 * @param {Record<string, string>} map
 */
function migrateLegacyValue(source, key, map) {
  if (!source) return;
  if (typeof source[key] === 'string' && source[key] in map) {
    source[key] = map[source[key]];
  }
}

/**
 * @param {Record<string, any>} source
 * @returns {Record<string, any>}
 */
export function migrateCharacterSystem(source) {
  if (source.technomancer !== undefined) {
    source.technomancy ??= {};
    source.technomancy.technomancer = source.technomancer;
    delete source.technomancer;
  }
  if (source.magic?.spiritBindings !== undefined) {
    source.magic.spiritAffinities ??= source.magic.spiritBindings;
    delete source.magic.spiritBindings;
  }
  if (source.technomancy?.spriteBindings !== undefined) {
    source.technomancy.spriteAffinities ??= source.technomancy.spriteBindings;
    delete source.technomancy.spriteBindings;
  }
  migrateLegacyValue(source.magic, 'tradition', TRADITION_MAP);
  return source;
}

/**
 * @param {Record<string, any>} source
 * @returns {Record<string, any>}
 */
export function migrateImplantSystem(source) {
  migrateLegacyValue(source, 'type', IMPLANT_TYPE_MAP);
  migrateLegacyValue(source, 'grade', IMPLANT_GRADE_MAP);
  return source;
}

/**
 * @param {Record<string, any>} source
 * @returns {Record<string, any>}
 */
export function migrateRangedWeaponSystem(source) {
  migrateLegacyValue(source, 'mode', FIRING_MODE_MAP);
  return source;
}

/**
 * @param {Record<string, any>} source
 * @returns {Record<string, any>}
 */
export function migrateSpellSystem(source) {
  if (source.damageType === undefined && source.damage !== undefined) {
    source.damageType = source.damage === 'S' ? 'STUN' : 'PHYSICAL';
  }
  if (
    source.combatType === undefined &&
    typeof source.descriptor === 'string'
  ) {
    source.combatType = source.descriptor.toLowerCase().includes('indirect')
      ? 'INDIRECT'
      : 'DIRECT';
  }
  if (typeof source.range === 'string') {
    source.range = source.range.toUpperCase();
  }
  if (source.range === 'AREA') {
    source.range = 'LOS';
    source.area = true;
  }
  if (typeof source.category === 'string') {
    source.category = source.category.toUpperCase();
  }
  return source;
}

/**
 * @param {Record<string, any>} source
 * @returns {Record<string, any>}
 */
export function migrateSkillSystem(source) {
  if (typeof source.category !== 'string') return source;
  migrateLegacyValue(source, 'category', SKILL_CATEGORY_MAP);
  if (!SKILL_CATEGORY_KEYS.includes(source.category)) source.category = 'MISC';
  return source;
}

/**
 * @param {Record<string, any>} source
 * @returns {Record<string, any>}
 */
export function migrateActionSystem(source) {
  if (typeof source.actionType !== 'string') return source;
  migrateLegacyValue(source, 'actionType', ACTION_TYPE_MAP);
  if (!ACTION_TYPE_KEYS.includes(source.actionType))
    source.actionType = 'SIMPLE';
  return source;
}

/**
 * @param {Record<string, any>} source
 * @returns {Record<string, any>}
 */
export function migrateMentorSystem(source) {
  migrateLegacyValue(source, 'category', MENTOR_CATEGORY_MAP);
  return source;
}

/** @type {Record<string, string[]>} */
const REWRITTEN_TYPES = {
  Actor: ['character', 'npc'],
  Item: ['Implant', 'Ranged Weapon', 'Skill', 'Spell', 'Action', 'Mentor'],
};

/**
 * @param {string} documentName
 * @param {Array<{ id: string, type: string, _source?: { system?: object } }>} documents
 * @returns {Array<{ _id: string, system: object }>}
 */
export function planSystemDataRewrite(documentName, documents) {
  const types = REWRITTEN_TYPES[documentName] ?? [];
  return documents
    .filter((document) => types.includes(document.type))
    .map((document) => ({
      _id: document.id,
      system: structuredClone(document._source?.system ?? {}),
    }));
}
