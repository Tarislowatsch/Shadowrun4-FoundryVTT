import { SR4_ATTRIBUTE_KEYS } from '@models/attribute.enum.js';
import { metatypeAttributeLimits } from '@models/items/metatype.model.js';
import { CRITTER_ACTOR_TYPES } from '@models/items/crittertemplate.model.js';
import {
  ImportItem,
  importItemSchema,
  integerField,
  nameListField,
  requiredEnumField,
  requiredTextField,
  textField,
} from './import-item.model.js';

const fields = foundry.data.fields;

/** @type {readonly string[]} */
export const TEMPLATE_ATTRIBUTE_KEYS = Object.freeze(
  SR4_ATTRIBUTE_KEYS.map((key) => key.toUpperCase())
);

/**
 * @param {(key: string) => object} fieldFactory
 * @returns {object}
 */
function templateAttributesField(fieldFactory) {
  return new fields.SchemaField(
    Object.fromEntries(
      TEMPLATE_ATTRIBUTE_KEYS.map((key) => [
        key,
        fieldFactory(key.toLowerCase()),
      ])
    )
  );
}

/**
 * @returns {object}
 */
function templateSchema() {
  return {
    bp: integerField(),
    movement: textField(),
    qualities: new fields.SchemaField({
      positive: nameListField(),
      negative: nameListField(),
    }),
    reach: integerField(),
    armorBallistic: integerField(),
    armorImpact: integerField(),
    powers: nameListField(),
    optionalPowers: nameListField(),
  };
}

export class ImportMetatype extends ImportItem {
  static defineSchema() {
    return {
      ...importItemSchema('metatype'),
      category: new fields.StringField({ initial: 'Metahuman', blank: false }),
      baseMetatype: textField(),
      templateNames: nameListField(),
      attributes: templateAttributesField((key) => {
        const [min, max, aug] = metatypeAttributeLimits(key);
        return new fields.SchemaField({
          min: integerField(min, { min: 0 }),
          max: integerField(max, { min: 0 }),
          aug: integerField(aug, { min: 0 }),
        });
      }),
      ...templateSchema(),
    };
  }
}

export class ImportCritter extends ImportItem {
  static defineSchema() {
    return {
      ...importItemSchema('critter'),
      category: textField(),
      actorType: requiredEnumField(CRITTER_ACTOR_TYPES, 'npc'),
      baseTemplate: textField(),
      attributes: templateAttributesField(
        () =>
          new fields.SchemaField({
            value: integerField(0, { min: 0 }),
            formula: textField(),
          })
      ),
      ...templateSchema(),
      complexForms: nameListField(),
      optionalComplexForms: nameListField(),
      skills: new fields.ArrayField(
        new fields.SchemaField({
          name: requiredTextField(),
          rating: integerField(0, { min: 0 }),
          ratingFormula: textField(),
          specialization: textField(),
        })
      ),
    };
  }
}
