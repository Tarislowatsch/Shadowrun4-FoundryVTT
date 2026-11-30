import { genericItemSchema } from '@models/shared';
import { migrateImplantSystem } from '@models/shared/legacy-system-data.js';

const fields = foundry.data.fields;

/**
 * @enum {number}
 * @readonly
 */
export const GradeEssenceMultipliers = Object.freeze({
  /** @type {number} */ SECOND_HAND: 1.2,
  /** @type {number} */ STANDARD: 1,
  /** @type {number} */ ALPHA_SECOND_HAND: 0.96,
  /** @type {number} */ ALPHA: 0.8,
  /** @type {number} */ BETA: 0.7,
  /** @type {number} */ DELTA: 0.5,
});

export const ADAPSIN_ESSENCE_MULTIPLIER = 0.9;

/**
 * @param {string} grade
 * @param {boolean} adapsin
 * @returns {number}
 */
export function implantGradeMultiplier(grade, adapsin) {
  const mult = GradeEssenceMultipliers[grade] ?? 1;
  return adapsin ? mult * ADAPSIN_ESSENCE_MULTIPLIER : mult;
}

/**
 * @param {number} essence
 * @returns {number}
 */
export function roundEssence(essence) {
  return Math.round(essence * 1000) / 1000;
}

/**
 * @param {number} essence
 * @param {string} grade
 * @param {boolean} [adapsin]
 * @returns {number}
 */
export function essenceAfterGrade(essence, grade, adapsin = false) {
  return roundEssence((essence ?? 0) * implantGradeMultiplier(grade, adapsin));
}

export class SR4ImplantData extends foundry.abstract.TypeDataModel {
  static migrateData(source) {
    migrateImplantSystem(source);
    return super.migrateData(source);
  }

  static defineSchema() {
    return {
      ...genericItemSchema(),
      essence: new fields.NumberField({ initial: 0 }),
      essenceActual: new fields.NumberField({ initial: 0 }),
      capacity: new fields.NumberField({ initial: 0, integer: true }),
      grade: new fields.StringField({ initial: 'STANDARD' }),
      type: new fields.StringField({ initial: 'CYBERWARE' }),
      adapsin: new fields.BooleanField({ initial: false }),
      installedModIds: new fields.ArrayField(new fields.StringField()),
    };
  }

  prepareDerivedData() {
    this.essenceActual = essenceAfterGrade(
      this.essence,
      this.grade,
      this.adapsin && this.type === 'CYBERWARE'
    );
  }
}

/**
 * @enum {string}
 * @readonly
 */
export const ImplantGrades = Object.freeze({
  /** @type {string} */ SECOND_HAND: 'sr4.implant.grade.secondHand',
  /** @type {string} */ STANDARD: 'sr4.implant.grade.standard',
  /** @type {string} */ ALPHA_SECOND_HAND: 'sr4.implant.grade.alphaSecondHand',
  /** @type {string} */ ALPHA: 'sr4.implant.grade.alpha',
  /** @type {string} */ BETA: 'sr4.implant.grade.beta',
  /** @type {string} */ DELTA: 'sr4.implant.grade.delta',
});

/**
 * @enum {string}
 * @readonly
 */
export const ImplantTypes = Object.freeze({
  /** @type {string} */ CYBERWARE: 'sr4.implant.type.cyberware',
  /** @type {string} */ BIOWARE: 'sr4.implant.type.bioware',
  /** @type {string} */ NANOWARE: 'sr4.implant.type.nanoware',
  /** @type {string} */ GENEWARE: 'sr4.implant.type.geneware',
});

/**
 * @enum {string}
 * @readonly
 */
export const BiocompatibilityTypes = Object.freeze({
  /** @type {string} */ '': 'sr4.implant.biocompatibility.none',
  /** @type {string} */ CYBERWARE: 'sr4.implant.type.cyberware',
  /** @type {string} */ BIOWARE: 'sr4.implant.type.bioware',
});
