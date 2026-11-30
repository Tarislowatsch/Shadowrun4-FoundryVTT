import { migrateActionSystem } from '@models/shared/legacy-system-data.js';
export { ActionType } from './action-types.js';

const fields = foundry.data.fields;

/** @enum {string} */
export const ActionCategory = Object.freeze({
  MATRIX: 'MATRIX',
  RIGGING: 'RIGGING',
});

/** @type {readonly string[]} */
export const ACTION_CATEGORY_VALUES = Object.freeze(
  Object.values(ActionCategory)
);

export class SR4ActionData extends foundry.abstract.TypeDataModel {
  static migrateData(source) {
    migrateActionSystem(source);
    return super.migrateData(source);
  }

  static defineSchema() {
    return {
      actionType: new fields.StringField({ initial: 'SIMPLE' }),
      category: new fields.StringField({
        initial: '',
        choices: ['', ...ACTION_CATEGORY_VALUES],
        blank: true,
      }),
      actionPart1: new fields.StringField({ initial: '' }),
      actionPart2: new fields.StringField({ initial: '' }),
      rating1: new fields.NumberField({ initial: 0, integer: true }),
      rating2: new fields.NumberField({ initial: 0, integer: true }),
      label: new fields.StringField({ initial: '' }),
      description: new fields.StringField({ initial: '' }),
      source: new fields.StringField({ initial: '' }),
      linkedItemId: new fields.StringField({ initial: '', blank: true }),
    };
  }
}

/**
 * @enum {string}
 * @readonly
 */
export const ActionCategories = Object.freeze({
  '': 'sr4.action.categories.none',
  ...Object.fromEntries(
    ACTION_CATEGORY_VALUES.map((category) => [
      category,
      `sr4.action.categories.${category.toLowerCase()}`,
    ])
  ),
});
