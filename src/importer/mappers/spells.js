import {
  damageTypeFromCode,
  importSourceOf,
  mappedName,
  upper,
} from './helpers.js';

/** @type {Record<string, string>} */
const TYPE_MAP = { P: 'PHYSICAL', M: 'MANA' };

/** @type {Record<string, string>} */
const DURATION_MAP = { I: 'INSTANT', S: 'SUSTAINED', P: 'PERMANENT' };

/**
 * German Chummer exports carry no `_english` fields for spells, and their
 * duration/category letters collide with the English scheme (e.g. "S" means
 * Sofort/Instant in German but Sustained in English) — detect German via the
 * category word and switch both maps together.
 * @type {Record<string, string>}
 */
const DE_CATEGORY_MAP = {
  KAMPFZAUBER: 'COMBAT',
  DETEKTIONSZAUBER: 'DETECTION',
  WAHRNEHMUNGSZAUBER: 'DETECTION',
  GESUNDHEITSZAUBER: 'HEALTH',
  HEILZAUBER: 'HEALTH',
  ILLUSIONSZAUBER: 'ILLUSION',
  MANIPULATIONSZAUBER: 'MANIPULATION',
  GEOMANTIEZAUBER: 'GEOMANCY',
  'GEOMATISCHES RITUAL': 'GEOMANCY',
  'GEOMANTISCHES RITUAL': 'GEOMANCY',
};

/** @type {Record<string, string>} */
const OTHER_CATEGORY_MAP = {
  'GEOMANCY RITUAL': 'GEOMANCY',
  DÉTECTION: 'DETECTION',
  SANTÉ: 'HEALTH',
  戦闘: 'COMBAT',
  探知: 'DETECTION',
  身体: 'HEALTH',
  幻影: 'ILLUSION',
  操作: 'MANIPULATION',
  地霊術儀式: 'GEOMANCY',
};

const LIMITED_SUFFIX = /\s*\((?:Limited|begrenzt)\)$/i;

/** @type {Record<string, string>} */
const DE_TO_EN_DURATION_LETTER = { S: 'I', A: 'S', P: 'P' };

/**
 * @type {Array<[RegExp, string]>}
 */
const ELEMENT_PATTERNS = [
  [/acid|säure/i, 'ACID'],
  [/lightning|electr|blitz|elektr/i, 'ELECTRICITY'],
  [/fire|flame|fireball|feuer/i, 'FIRE'],
  [/radiation|strahlung/i, 'RADIATION'],
  [/sound|noise|lärm|klang/i, 'SOUND'],
  [/blast|explosion/i, 'BLAST'],
  [/ice|frost|cold|eis|kälte/i, 'ICE'],
  [/light|licht/i, 'LIGHT'],
  [/metal/i, 'METAL'],
  [/sand/i, 'SAND'],
  [/smoke|rauch/i, 'SMOKE'],
  [/water|wasser/i, 'WATER'],
];

/**
 * @param {string} [raw]
 * @returns {{ range: string, area: boolean }}
 */
function parseRange(raw) {
  const str = upper(raw);
  const base = str.replace(/\(\s*[AF]\s*\)/, '').trim();
  const area = base !== str;
  if (base === 'B' || base.startsWith('T')) return { range: 'TOUCH', area };
  if (base === 'SELF' || base === 'SELBST' || base === 'S') {
    return { range: 'SELF', area };
  }
  return { range: 'LOS', area };
}

/**
 * @param {string} [raw]
 * @returns {number}
 */
function parseDrain(raw) {
  const match = String(raw).match(/([+-]\s*\d+)\s*$/);
  return match ? parseInt(match[1].replace(/\s/g, ''), 10) : 0;
}

/**
 * @param {string} [name]
 * @returns {string}
 */
function inferElement(name) {
  for (const [pattern, element] of ELEMENT_PATTERNS) {
    if (pattern.test(name)) return element;
  }
  return '';
}

/**
 * @param {string} category
 * @param {string} descriptor
 * @returns {boolean}
 */
function inferOpposed(category, descriptor) {
  switch (category) {
    case 'DETECTION':
      return /active|aktiv/i.test(descriptor);
    case 'ILLUSION':
      return descriptor !== '' && !/obvious|offensichtlich/i.test(descriptor);
    case 'MANIPULATION':
      return /\bmental\b/i.test(descriptor);
    case 'HEALTH':
      return /negativ/i.test(descriptor);
    default:
      return false;
  }
}

/**
 * @param {Record<string, string | string[]>} record
 * @returns {object}
 */
export function toImportSpell(record) {
  const rawName = mappedName(record, 'Unnamed Spell');
  const limited = LIMITED_SUFFIX.test(rawName);
  const name = rawName.replace(LIMITED_SUFFIX, '');
  const descriptor = String(record.descriptor ?? record.descriptors ?? '');
  const rawCategory = upper(record.category);
  const isGerman = Object.hasOwn(DE_CATEGORY_MAP, rawCategory);
  const category =
    DE_CATEGORY_MAP[rawCategory] ??
    OTHER_CATEGORY_MAP[rawCategory] ??
    (rawCategory || 'COMBAT');
  const combatType = /indire[ck]t/i.test(descriptor) ? 'INDIRECT' : 'DIRECT';
  const { range, area: rangeArea } = parseRange(
    /** @type {string} */ (record.range)
  );
  const area =
    rangeArea ||
    (category !== 'DETECTION' && /\b(area|fläche)\b/i.test(descriptor));
  return {
    itemType: 'spell',
    name,
    category,
    spellType: TYPE_MAP[upper(record.type)] ?? 'PHYSICAL',
    combatType,
    range,
    area,
    element: combatType === 'INDIRECT' ? inferElement(name) : '',
    duration:
      DURATION_MAP[
        isGerman
          ? DE_TO_EN_DURATION_LETTER[upper(record.duration)]
          : upper(record.duration)
      ] ?? 'PERMANENT',
    drainModifier: parseDrain(/** @type {string} */ (record.dv)),
    damageType: damageTypeFromCode(record.damage) || 'PHYSICAL',
    opposed: inferOpposed(category, descriptor),
    limited,
    source: importSourceOf(record),
  };
}
