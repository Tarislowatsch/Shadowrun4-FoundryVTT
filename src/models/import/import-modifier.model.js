import { textField } from './import-item.model.js';

const fields = foundry.data.fields;

/**
 * @typedef {object} ModifierTarget
 * @property {string} path
 * @property {boolean} keyed
 */

/** @type {Readonly<Record<string, ModifierTarget>>} */
export const MODIFIER_TARGETS = Object.freeze({
  attributeMaximum: {
    path: 'system.modifiers.attributeMaximum',
    keyed: true,
  },
  skill: { path: 'system.modifiers.skillBonuses', keyed: true },
  spellCategory: {
    path: 'system.modifiers.spellCategoryBonuses',
    keyed: true,
  },
  damageResistance: { path: 'system.modifiers.soakBonus', keyed: false },
  physicalDamageResistance: {
    path: 'system.modifiers.physicalSoakBonus',
    keyed: false,
  },
  stunDamageResistance: {
    path: 'system.modifiers.stunSoakBonus',
    keyed: false,
  },
});

export const MODIFIER_TARGET_KEYS = Object.freeze(
  Object.keys(MODIFIER_TARGETS)
);

/**
 * @returns {object}
 */
export function modifiersField() {
  return new fields.ArrayField(
    new fields.SchemaField({
      target: new fields.StringField({
        required: true,
        blank: false,
        choices: [...MODIFIER_TARGET_KEYS],
      }),
      key: textField(),
      value: new fields.NumberField({ required: true, nullable: false }),
    })
  );
}
