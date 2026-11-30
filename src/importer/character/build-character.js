import { buildLinkedActorSources } from './build-linked-actors.js';
import {
  toImportArmor,
  toImportArmorMod,
  toImportCharacter,
  toImportCharacterMetatype,
  toImportCharacterSkill,
  toImportGear,
  toImportImplant,
  toImportMentor,
  toImportPower,
  toImportProgram,
  toImportQuality,
  toImportSpell,
  toImportWeapon,
  toImportWeaponMod,
  isTrue,
  resolveEssenceModifiers,
  translateSkillNameToEnglish,
} from '../mappers/index.js';
import { visionFromNames } from './vision-from-names.js';
import { recordGuid } from './record-guid.js';

/**
 * @typedef {Record<string, unknown>} ImportRecord
 * @typedef {Record<string, any>} ImportEntry
 */

/**
 * @typedef {object} CollectionContext
 * @property {Map<string, string>} weaponCategoryTranslations
 */

const NO_WEAPON_GUID = /^[0-]*$/;

/**
 * @param {ImportRecord} record
 * @returns {'CYBERWARE'|'BIOWARE'}
 */
function implantTypeOf(record) {
  return String(record.improvementsource ?? '').toLowerCase() === 'bioware'
    ? 'BIOWARE'
    : 'CYBERWARE';
}

/**
 * @param {ImportRecord} record
 * @returns {string[]}
 */
function visionModesOf(record) {
  const vision = visionFromNames([
    String(record.name ?? ''),
    String(record.name_english ?? ''),
  ]);
  return Object.keys(vision).filter((mode) => vision[mode]);
}

/**
 * @param {ImportEntry} entry
 * @param {ImportRecord} record
 * @returns {ImportEntry}
 */
function withVision(entry, record) {
  const vision = visionModesOf(record);
  return vision.length ? { ...entry, vision } : entry;
}

/**
 * @type {Array<[string, (record: ImportRecord, context: CollectionContext) => ImportEntry]>}
 */
const COLLECTIONS = [
  ['weapon', (record) => ({ ...toImportWeapon(record), builtInMods: [] })],
  ['armor', (record) => toImportArmor(record)],
  [
    'gear',
    (record, { weaponCategoryTranslations }) =>
      toImportGear(record, weaponCategoryTranslations),
  ],
  ['spell', (record) => toImportSpell(record)],
  ['quality', (record) => toImportQuality(record)],
  ['power', (record) => toImportPower(record)],
  [
    'cyberware',
    (record) =>
      withVision(
        toImportImplant(record, implantTypeOf(record), { strictEssence: true }),
        record
      ),
  ],
  [
    'bioware',
    (record) => toImportImplant(record, 'BIOWARE', { strictEssence: true }),
  ],
  ['program', (record) => toImportProgram(record)],
  ['mentorspirit', (record) => toImportMentor(record)],
];

/**
 * @type {RegExp}
 */
const MENTOR_QUALITY_NAME =
  /^(Mentor Spirit|Schutzpatron|Paragon)\s*(?:\((.+)\))?$/i;

/**
 * @param {ImportRecord} record
 * @returns {{ name: string, isParagon: boolean } | null}
 */
function mentorFromQuality(record) {
  const match = String(record.name ?? '')
    .trim()
    .match(MENTOR_QUALITY_NAME);
  if (!match) return null;
  const name = (match[2] ?? String(record.extra ?? '')).trim();
  return name ? { name, isParagon: /paragon/i.test(match[1]) } : null;
}

/**
 * @param {import('./parse-character.js').ParsedCharacter} parsed
 * @returns {ImportEntry | null}
 */
function fallbackMentorEntry(parsed) {
  if (parsed.items?.mentorspirit?.length) return null;

  const leaf = parsed.character?.mentorspirit;
  const leafName =
    typeof leaf === 'string'
      ? leaf.trim()
      : String(leaf?.['#text'] ?? '').trim();
  if (leafName) {
    return { itemType: 'mentor', name: leafName, category: 'Other' };
  }

  const fromQuality = (parsed.items?.quality ?? [])
    .map(mentorFromQuality)
    .find(Boolean);
  if (!fromQuality) return null;
  return {
    itemType: 'mentor',
    name: fromQuality.name,
    category: fromQuality.isParagon ? 'Resonance' : 'Other',
  };
}

/**
 * @param {Record<string, Array<ImportRecord>>} [parsedItems]
 * @returns {Map<string, string>}
 */
function buildWeaponCategoryTranslations(parsedItems) {
  /** @type {Map<string, string>} */
  const map = new Map();
  for (const record of parsedItems?.weapon ?? []) {
    const de = String(record.category ?? '').trim();
    const en = String(record.category_english ?? '').trim();
    if (de && en && de !== en) map.set(de, en);
  }
  return map;
}

/**
 * @param {Array<Record<string, any>>} skills
 * @returns {ImportEntry[]}
 */
function skillEntries(skills) {
  return skills.flatMap((record) => {
    const guid = recordGuid(record).trim();
    const entry = {
      ...toImportCharacterSkill(record),
      ...(guid ? { key: guid } : {}),
    };
    if (isTrue(record.knowledge)) return [entry];
    const name = String(record.name ?? '').trim();
    if (!name || (entry.rating <= 0 && !entry.specialization)) return [];
    const canonicalName = translateSkillNameToEnglish(name);
    return [{ ...entry, ...(canonicalName ? { canonicalName } : {}) }];
  });
}

/**
 * @param {ImportRecord} record
 * @returns {ImportRecord[]}
 */
function cyberwareOptions(record) {
  const children = /** @type {ImportRecord[]} */ (record._children ?? []);
  return children.filter((child) =>
    NO_WEAPON_GUID.test(String(child.weaponguid ?? ''))
  );
}

/**
 * @param {string} field
 * @returns {(record: ImportRecord) => ImportRecord[]}
 */
function recordList(field) {
  return (record) => /** @type {ImportRecord[]} */ (record[field] ?? []);
}

/**
 * @param {ImportRecord} mod
 * @returns {boolean}
 */
function isEquipped(mod) {
  return String(mod.equipped).toLowerCase() !== 'false';
}

/**
 * @param {ImportRecord} mod
 * @returns {ImportEntry}
 */
function weaponModEntry(mod) {
  return toImportWeaponMod(
    mod.slots === undefined ? { ...mod, slots: '0' } : mod
  );
}

/**
 * @param {ImportRecord} child
 * @returns {ImportEntry}
 */
function implantOptionEntry(child) {
  return withVision(
    toImportImplant({ ...child, ess: '0' }, implantTypeOf(child)),
    child
  );
}

/**
 * @type {Array<{ tag: string, modsOf: (record: ImportRecord) => ImportRecord[], toEntry: (mod: ImportRecord) => ImportEntry, isInstalled: (mod: ImportRecord) => boolean }>}
 */
const ATTACHMENTS = [
  {
    tag: 'cyberware',
    modsOf: cyberwareOptions,
    toEntry: implantOptionEntry,
    isInstalled: () => true,
  },
  {
    tag: 'weapon',
    modsOf: recordList('_weaponMods'),
    toEntry: weaponModEntry,
    isInstalled: () => true,
  },
  {
    tag: 'armor',
    modsOf: recordList('_armorMods'),
    toEntry: (mod) => toImportArmorMod(mod),
    isInstalled: isEquipped,
  },
];

/**
 * @param {string} tag
 * @param {number} index
 * @returns {string}
 */
function positionOf(tag, index) {
  return `${tag}#${index}`;
}

/**
 * @param {Record<string, Array<ImportRecord>>} [parsedItems]
 * @returns {Map<string, { key: string } | { ref: string }>}
 */
function itemReferences(parsedItems) {
  /** @type {Map<string, { key: string } | { ref: string }>} */
  const references = new Map();
  const hasAttachments = (tag, record) =>
    ATTACHMENTS.some((a) => a.tag === tag && a.modsOf(record).length);
  const tags = new Set([
    ...COLLECTIONS.map(([tag]) => tag),
    ...ATTACHMENTS.map(({ tag }) => tag),
  ]);
  for (const tag of tags) {
    for (const [index, record] of (parsedItems?.[tag] ?? []).entries()) {
      const position = positionOf(tag, index);
      const guid = recordGuid(record).trim();
      if (guid) references.set(position, { key: guid });
      else if (hasAttachments(tag, record)) {
        references.set(position, { ref: position });
      }
    }
  }
  return references;
}

/**
 * @param {{ key: string } | { ref: string }} reference
 * @returns {string}
 */
function referenceTarget(reference) {
  return 'key' in reference ? reference.key : reference.ref;
}

/**
 * @param {import('./parse-character.js').ParsedCharacter} parsed
 * @returns {ImportEntry}
 */
export function buildImportCharacter(parsed) {
  const essenceModifiers = resolveEssenceModifiers(parsed.items?.quality);
  const context = {
    weaponCategoryTranslations: buildWeaponCategoryTranslations(parsed.items),
  };
  const references = itemReferences(parsed.items);

  const collectionEntries = COLLECTIONS.flatMap(([tag, toEntry]) =>
    (parsed.items?.[tag] ?? []).map((record, index) => ({
      ...toEntry(record, context),
      ...references.get(positionOf(tag, index)),
    }))
  );

  const attachmentEntries = ATTACHMENTS.flatMap(
    ({ tag, modsOf, toEntry, isInstalled }) =>
      (parsed.items?.[tag] ?? []).flatMap((record, index) =>
        modsOf(record).map((mod) => ({
          ...toEntry(mod),
          ...(recordGuid(mod) ? { key: recordGuid(mod) } : {}),
          attachedTo: referenceTarget(
            /** @type {{ key: string } | { ref: string }} */ (
              references.get(positionOf(tag, index))
            )
          ),
          installed: isInstalled(mod),
        }))
      )
  );

  const metatype = parsed.character
    ? toImportCharacterMetatype(parsed.character)
    : null;
  const fallbackMentor = fallbackMentorEntry(parsed);

  return {
    ...toImportCharacter(parsed.character, essenceModifiers),
    items: [
      ...(metatype ? [metatype] : []),
      ...collectionEntries,
      ...(fallbackMentor ? [fallbackMentor] : []),
      ...attachmentEntries,
      ...skillEntries(parsed.skills ?? []),
    ],
    linkedActors: buildLinkedActorSources(parsed),
  };
}
