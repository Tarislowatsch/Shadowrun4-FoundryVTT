import { evaluateForceFormula } from '@domains/magic/force-formula.js';
import { migrateSkillSystem } from '@models/shared/legacy-system-data.js';
export {
  ActiveSkillCategories,
  KnowledgeSkillCategories,
  SKILL_CATEGORY_KEYS,
  skillCategoryLabel,
} from './skill-categories.js';

const fields = foundry.data.fields;

export const SKILL_TYPES = Object.freeze(['active', 'knowledge']);

/**
 * @typedef {object} SR4Skill
 * @property {string} name
 * @property {string} type
 * @property {SR4SkillSystem} system
 */

/**
 * @typedef {object} SR4SkillSystem
 * @property {string} description
 * @property {keyof import('@models/index').SR4SheetStats} attribute
 * @property {string} type
 * @property {string} group
 * @property {string} specialization
 * @property {string} source
 * @property {number} rating
 * @property {string} ratingFormula
 * @property {string} label
 * @property {string} category
 */
export class SR4SkillData extends foundry.abstract.TypeDataModel {
  static migrateData(source) {
    migrateSkillSystem(source);
    return super.migrateData(source);
  }

  static defineSchema() {
    return {
      description: new fields.StringField({ initial: '' }),
      attribute: new fields.StringField({ initial: '' }),
      type: new fields.StringField({ initial: 'active' }),
      group: new fields.StringField({ initial: '' }),
      specialization: new fields.StringField({ initial: '' }),
      source: new fields.StringField({ initial: '' }),
      label: new fields.StringField({ initial: '' }),
      rating: new fields.NumberField({ initial: 0, integer: true }),
      ratingFormula: new fields.StringField({ initial: '' }),
      category: new fields.StringField({ initial: 'MISC' }),
    };
  }

  prepareDerivedData() {
    if (!this.ratingFormula) return;
    const actor = this.parent?.actor;
    if (!actor) return;
    const force =
      actor.type === 'spirit'
        ? actor.system.force
        : actor.type === 'sprite'
          ? actor.system.rating
          : null;
    if (force === null || force === undefined) return;
    this.rating = evaluateForceFormula(this.ratingFormula, force);
  }
}

/**
 * @type {Readonly<Record<string, string>>}
 */
export const SR4SkillGroupKeys = Object.freeze({
  athletics: 'athletics',
  biotech: 'biotech',
  closeCombat: 'close combat',
  conjuring: 'conjuring',
  cracking: 'cracking',
  electronics: 'electronics',
  influence: 'influence',
  mechanic: 'mechanic',
  outdoors: 'outdoors',
  rangedCombat: 'ranged combat',
  sorcery: 'sorcery',
  stealth: 'stealth',
  tasking: 'tasking',
});

/** @type {Readonly<Record<string, string>>} */
export const SR4SkillGroupByName = Object.freeze(
  Object.fromEntries(Object.entries(SR4SkillGroupKeys).map(([k, v]) => [v, k]))
);
