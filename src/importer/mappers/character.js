import { englishOr, isTrue, lower, parseNumber, upper } from './helpers.js';
import { ATTRIBUTE_ABBR_TO_KEY, ATTRIBUTE_MAP } from './constants.js';
import { skillCategory, toImportSkill } from './skills.js';
import { systemApi } from '@sheets/importer/system-api.js';

/** @type {Readonly<Record<string, string>>} */
export const GERMAN_TRADITION_NAMES = Object.freeze({
  aborigines: 'ABORIGINAL',
  aztekisch: 'AZTEC',
  'schwarze magie': 'BLACK_MAGIC',
  buddistisch: 'BUDDHIST',
  buddhistisch: 'BUDDHIST',
  chaosmagie: 'CHAOS_MAGIC',
  'christliche theurgie': 'CHRISTIAN_THEURGY',
  druidisch: 'DRUIDIC',
  ägyptisch: 'EGYPTIAN',
  'wicca (gardner)': 'GARDNERIAN_WICCA',
  'wicca (göttlich)': 'GODDESS_WICCA',
  hermetisch: 'HERMETIC',
  hinduistisch: 'HINDU',
  insektisch: 'INSECT',
  islamisch: 'ISLAMIC',
  nordisch: 'NORSE',
  'pfad des rades': 'PATH_OF_THE_WHEEL',
  vergifter: 'POISONER',
  psionisch: 'PSIONIC',
  kabbalistisch: 'QABBALISTIC',
  rastafarisch: 'RASTAFARIAN',
  schamanisch: 'SHAMANIC',
  shintō: 'SHINTO',
  'trad. hexenkunst': 'WITCHCRAFT',
  zarathustrisch: 'ZOROASTRIAN',
});

/**
 * @param {unknown} raw
 * @returns {string}
 */
function traditionFromName(raw) {
  const name = lower(raw);
  const key = name.toUpperCase().replace(/\s+/g, '_');
  if (systemApi().import.vocabulary.traditions.includes(key)) return key;
  return GERMAN_TRADITION_NAMES[name] ?? '';
}

/**
 * @param {Record<string, any>} character
 * @returns {string}
 */
function resolveTradition(character) {
  return (
    traditionFromName(character.tradition_english) ||
    traditionFromName(character.tradition)
  );
}

/**
 * @param {unknown} drain
 * @returns {'' | 'LOGIC' | 'CHARISMA' | 'INTUITION'}
 */
function resolveDrainAttribute(drain) {
  const s = upper(drain);
  if (/\bCHA\b/.test(s)) return 'CHARISMA';
  if (/\bLOG\b/.test(s)) return 'LOGIC';
  if (/\bINT\b/.test(s)) return 'INTUITION';
  return '';
}

/**
 * @param {Record<string, string>} attributes
 * @returns {Record<string, number>}
 */
function toImportAttributes(attributes) {
  /** @type {Record<string, number>} */
  const values = {};
  for (const [abbr, key] of Object.entries(ATTRIBUTE_ABBR_TO_KEY)) {
    const raw = attributes?.[abbr];
    if (raw === undefined || key === 'ESSENCE') continue;
    values[key] = parseNumber(raw, 0);
  }
  return values;
}

/**
 * @param {unknown} raw
 * @returns {{ connection: number, groupConnection: number }}
 */
export function parseConnectionRating(raw) {
  const match = String(raw ?? '').match(/(\d+)(?:\s*\((\d+)\))?/);
  return {
    connection: match ? parseInt(match[1], 10) : 1,
    groupConnection: match?.[2] ? parseInt(match[2], 10) : 0,
  };
}

/**
 * @param {Array<Record<string, unknown>>} [contacts]
 * @returns {Array<{ name: string, archetype: string, connection: number, groupConnection: number, loyalty: number, type: 'Contact' | 'Enemy' }>}
 */
export function toImportConnections(contacts) {
  return (contacts ?? []).map((contact) => {
    const rawName = String(contact.name ?? '').trim();
    const suffix = rawName.match(/^(.*?)\s*\(([^)]*)\)\s*$/);
    return {
      name: suffix ? suffix[1].trim() : rawName,
      archetype: suffix ? suffix[2].trim() : '',
      ...parseConnectionRating(contact.connection),
      loyalty: parseNumber(contact.loyalty, 1),
      type: upper(contact.type) === 'ENEMY' ? 'Enemy' : 'Contact',
    };
  });
}

/**
 * @param {Array<Record<string, unknown>>} [qualities]
 * @returns {{ biocompatibility: string, sensitiveSystem: boolean }}
 */
export function resolveEssenceModifiers(qualities) {
  let biocompatibility = '';
  let sensitiveSystem = false;
  for (const quality of qualities ?? []) {
    const name = String(quality?.name ?? '');
    if (/biocompat|biokompat/i.test(name)) {
      const paren = name.match(/\(([^)]+)\)/)?.[1] ?? '';
      if (/cyber/i.test(paren)) biocompatibility = 'CYBERWARE';
      else if (/bio/i.test(paren)) biocompatibility = 'BIOWARE';
    }
    if (/sensitive system|empfindliches system/i.test(name)) {
      sensitiveSystem = true;
    }
  }
  return { biocompatibility, sensitiveSystem };
}

/**
 * @param {Record<string, any>} character
 * @returns {number}
 */
function powerPointsOf(character) {
  const raw =
    character.powerpoints ?? character.totalpowerpoints ?? character.magadept;
  return raw === undefined ? 0 : parseNumber(raw, 0);
}

/**
 * @param {Record<string, any>} character
 * @param {{ biocompatibility?: string, sensitiveSystem?: boolean }} [essenceModifiers]
 * @returns {Record<string, any> & { actorType: 'character', name: string }}
 */
export function toImportCharacter(character, essenceModifiers = {}) {
  const mugshot = String(character.mugshotbase64 ?? '').trim();
  return {
    actorType: 'character',
    name:
      String(character.alias ?? '').trim() ||
      String(character.name ?? '').trim() ||
      'Imported Character',
    image: mugshot ? `data:image/jpeg;base64,${mugshot}` : '',
    attributes: toImportAttributes(character.attributes ?? {}),
    metadata: {
      nuyen: parseNumber(character.nuyen, 0),
      karma: parseNumber(character.karma, 0),
      totalKarma: parseNumber(character.totalkarma, 0),
      streetCred: parseNumber(character.totalstreetcred, 0),
      notoriety: parseNumber(character.totalnotoriety, 0),
      publicAwareness: parseNumber(character.totalpublicawareness, 0),
      age: parseNumber(character.age, 25),
    },
    description: {
      metatype: String(character.metatype ?? '').trim() || 'Human',
      gender: String(character.sex ?? '').trim() || 'Unknown',
      height: String(character.height ?? '').trim(),
      weight: String(character.weight ?? '').trim(),
      eyes: String(character.eyes ?? '').trim(),
      hair: String(character.hair ?? '').trim(),
      skin: String(character.skin ?? '').trim(),
      bio: String(character.background ?? character.description ?? '').trim(),
      notes: String(character.gamenotes ?? '').trim(),
    },
    magic: {
      magician: isTrue(character.magician),
      adept: isTrue(character.adept),
      tradition: resolveTradition(character),
      drainAttribute: resolveDrainAttribute(character.drain),
      powerPoints: powerPointsOf(character),
    },
    technomancer: isTrue(character.technomancer),
    essenceModifiers: {
      biocompatibility: essenceModifiers.biocompatibility ?? '',
      sensitiveSystem: essenceModifiers.sensitiveSystem ?? false,
    },
    connections: toImportConnections(character.contacts),
    damage: {
      physical: parseNumber(character.physicalcmfilled, 0),
      stun: parseNumber(character.stuncmfilled, 0),
    },
  };
}

/**
 * @param {Record<string, unknown>} record
 * @returns {object}
 */
export function toImportCharacterSkill(record) {
  return {
    ...toImportSkill(record),
    skillType: isTrue(record.knowledge) ? 'knowledge' : 'active',
    category: skillCategory(englishOr(record, 'skillcategory')),
    rating: parseNumber(record.rating, 0),
    specialization: String(record.spec ?? '').trim(),
  };
}

/**
 * @param {Record<string, any>} character
 * @returns {string[]}
 */
export function metatypeLookupNames(character) {
  const names = ['metavariant', 'metatype'].flatMap((field) => {
    const localized = String(character[field] ?? '').trim();
    return [
      String(character[`${field}_english`] ?? '').trim(),
      GERMAN_METATYPE_NAMES[localized],
      localized,
    ];
  });
  return [...new Set(names.filter(Boolean))];
}

/** @type {Readonly<Record<string, string>>} */
const GERMAN_METATYPE_NAMES = Object.freeze({
  Mensch: 'Human',
  Zwerg: 'Dwarf',
});

/**
 * @param {Record<string, any>} character
 * @returns {Partial<import('./templates.js').ImportMetatypeData> & { itemType: 'metatype', name: string } | null}
 */
export function toImportCharacterMetatype(character) {
  const metatypeName = String(character.metatype ?? '').trim();
  if (!metatypeName) return null;

  const limits = character.attributeLimits ?? {};
  /** @type {Record<string, { min: number, max: number, aug: number }>} */
  const attributes = {};
  for (const [abbr, key] of ATTRIBUTE_MAP) {
    const limit = limits[upper(abbr)];
    if (limit) {
      attributes[key] = {
        min: parseNumber(limit.min, 0),
        max: parseNumber(limit.max, 0),
        aug: parseNumber(limit.aug, 0),
      };
    }
  }

  const metavariant = String(character.metavariant ?? '').trim();

  return {
    itemType: 'metatype',
    name: metavariant || metatypeName,
    baseMetatype: metavariant ? metatypeName : '',
    attributes,
    movement: String(character.movement ?? '').trim(),
    templateNames: metatypeLookupNames(character),
  };
}
