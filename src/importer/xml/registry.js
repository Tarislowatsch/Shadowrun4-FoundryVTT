import {
  toImportArmor,
  toImportCritter,
  toImportCritterVariant,
  toImportGear,
  toImportImplant,
  toImportMentor,
  toImportMetatype,
  toImportMetavariant,
  toImportMod,
  toImportPower,
  toImportProgram,
  toImportQuality,
  toImportSkill,
  toImportSpell,
  toImportWeapon,
  toImportWeaponMod,
  modKind,
  isAmmunition,
  nonLoadableAmmunitionSubcategory,
  isCommlink,
  isParagonRecord,
} from '../mappers/index.js';

const MOD_TYPE_LABEL = {
  armor: 'Armor Mods',
  weapon: 'Weapon Mods',
  vehicle: 'Vehicle Mods',
};

/**
 * @param {Record<string, unknown>} record
 * @returns {boolean}
 */
const isMelee = (record) => String(record.type ?? '').toLowerCase() === 'melee';

/**
 * @param {string} fallback
 * @returns {(record: Record<string, unknown>) => string}
 */
function categoryOr(fallback) {
  return (record) => String(record.category ?? '').trim() || fallback;
}

/**
 * @param {string} fallback
 * @returns {(record: Record<string, unknown>) => string}
 */
function parentCategoryOr(fallback) {
  return (record) =>
    String(
      record._parentRecord
        ? (record._parentRecord.category ?? '')
        : (record.category ?? '')
    ).trim() || fallback;
}

/**
 * @typedef {object} TagConfig
 * @property {string} xmlTag
 * @property {(record: Record<string, unknown>) => object} toImport
 * @property {(record: Record<string, unknown>) => string} typeLabel
 * @property {(record: Record<string, unknown>) => string} subcategory
 */

/** @type {TagConfig[]} */
export const TAG_CONFIGS = [
  {
    xmlTag: 'weapon',
    toImport: toImportWeapon,
    typeLabel: (record) =>
      isMelee(record) ? 'Melee Weapons' : 'Ranged Weapons',
    subcategory: (record) =>
      String(record.category ?? '').trim() ||
      (isMelee(record) ? 'Melee Weapons' : 'Ranged Weapons'),
  },
  {
    xmlTag: 'armor',
    toImport: toImportArmor,
    typeLabel: () => 'Armor',
    subcategory: categoryOr('Armor'),
  },
  {
    xmlTag: 'gear',
    toImport: (record) => toImportGear(record),
    typeLabel: (record) =>
      isAmmunition(record)
        ? 'Ammunition'
        : isCommlink(record)
          ? 'Commlinks'
          : 'Gear',
    subcategory: (record) =>
      isAmmunition(record)
        ? 'Ammunition'
        : isCommlink(record)
          ? 'Commlink'
          : nonLoadableAmmunitionSubcategory(record) ||
            String(record.category ?? '').trim() ||
            'Gear',
  },
  {
    xmlTag: 'accessory',
    toImport: toImportWeaponMod,
    typeLabel: () => 'Weapon Mods',
    subcategory: () => 'Weapon Accessories',
  },
  {
    xmlTag: 'mod',
    toImport: toImportMod,
    typeLabel: (record) => MOD_TYPE_LABEL[modKind(record)],
    subcategory: (record) =>
      String(record.category ?? '').trim() || MOD_TYPE_LABEL[modKind(record)],
  },
  {
    xmlTag: 'cyberware',
    toImport: (record) => toImportImplant(record, 'CYBERWARE'),
    typeLabel: () => 'Cyberware',
    subcategory: categoryOr('Cyberware'),
  },
  {
    xmlTag: 'bioware',
    toImport: (record) => toImportImplant(record, 'BIOWARE'),
    typeLabel: () => 'Bioware',
    subcategory: categoryOr('Bioware'),
  },
  {
    xmlTag: 'spell',
    toImport: toImportSpell,
    typeLabel: () => 'Spells',
    subcategory: categoryOr('Spells'),
  },
  {
    xmlTag: 'power',
    toImport: toImportPower,
    typeLabel: () => 'Adept Powers',
    subcategory: categoryOr('Adept Powers'),
  },
  {
    xmlTag: 'program',
    toImport: toImportProgram,
    typeLabel: () => 'Programs',
    subcategory: categoryOr('Programs'),
  },
  {
    xmlTag: 'quality',
    toImport: toImportQuality,
    typeLabel: () => 'Qualities',
    subcategory: categoryOr('Qualities'),
  },
  {
    xmlTag: 'mentor',
    toImport: toImportMentor,
    typeLabel: (record) =>
      isParagonRecord(record) ? 'Paragons' : 'Mentor Spirits',
    subcategory: categoryOr('Other'),
  },
  {
    xmlTag: 'skill',
    toImport: toImportSkill,
    typeLabel: () => 'Skills',
    subcategory: categoryOr('Skills'),
  },
  {
    xmlTag: 'metatype',
    toImport: (record) =>
      record._parentRecord
        ? toImportMetavariant(record, record._parentRecord)
        : toImportMetatype(record),
    typeLabel: () => 'Metatypes',
    subcategory: parentCategoryOr('Metahuman'),
  },
  {
    xmlTag: 'critter',
    toImport: (record) =>
      record._parentRecord
        ? toImportCritterVariant(record, record._parentRecord)
        : toImportCritter(record),
    typeLabel: () => 'Critters',
    subcategory: parentCategoryOr('Critters'),
  },
];
