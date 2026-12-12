import { SR4Attributes } from '@models/attribute.enum.js';
import { Traditions } from '@models/magic/traditions.js';
import { BiocompatibilityTypes } from '@models/items/implant.model.js';
import {
  importDocumentSchema,
  integerField,
  optionalEnumField,
  requiredEnumField,
  textField,
  visionField,
} from './import-item.model.js';

const fields = foundry.data.fields;

/** @type {readonly string[]} */
export const CHARACTER_ATTRIBUTE_KEYS = Object.freeze(
  Object.keys(SR4Attributes).filter((key) => key !== 'ESSENCE')
);

/** @type {readonly string[]} */
export const TRADITION_KEYS = Object.freeze(
  Object.values(Traditions).filter(Boolean)
);

/** @type {readonly string[]} */
export const DRAIN_ATTRIBUTES = Object.freeze([
  'LOGIC',
  'CHARISMA',
  'INTUITION',
]);

/** @type {readonly string[]} */
export const CONNECTION_TYPES = Object.freeze(['Contact', 'Enemy']);

/** @type {readonly string[]} */
export const BIOCOMPATIBILITY_TYPES = Object.freeze(
  Object.keys(BiocompatibilityTypes).filter(Boolean)
);

/**
 * @param {string} actorType
 * @returns {object}
 */
export function importActorSchema(actorType) {
  return {
    ...importDocumentSchema('actorType', actorType),
    image: textField(),
  };
}

export class ImportActor extends foundry.abstract.DataModel {}

export class ImportCharacter extends ImportActor {
  static defineSchema() {
    return {
      ...importActorSchema('character'),
      attributes: new fields.SchemaField(
        Object.fromEntries(
          CHARACTER_ATTRIBUTE_KEYS.map((key) => [
            key,
            new fields.NumberField({
              initial: null,
              integer: true,
              nullable: true,
              min: 0,
            }),
          ])
        )
      ),
      metadata: new fields.SchemaField({
        nuyen: integerField(),
        karma: integerField(),
        totalKarma: integerField(),
        streetCred: integerField(),
        notoriety: integerField(),
        publicAwareness: integerField(),
        age: integerField(25, { min: 0 }),
      }),
      description: new fields.SchemaField({
        realName: textField(),
        metatype: textField(),
        gender: textField(),
        height: textField(),
        weight: textField(),
        eyes: textField(),
        hair: textField(),
        skin: textField(),
        bio: textField(),
        notes: textField(),
      }),
      magic: new fields.SchemaField({
        magician: new fields.BooleanField({ initial: false }),
        adept: new fields.BooleanField({ initial: false }),
        tradition: optionalEnumField(TRADITION_KEYS),
        drainAttribute: optionalEnumField(DRAIN_ATTRIBUTES),
        powerPoints: integerField(0, { min: 0 }),
      }),
      technomancer: new fields.BooleanField({ initial: false }),
      essenceModifiers: new fields.SchemaField({
        biocompatibility: optionalEnumField(BIOCOMPATIBILITY_TYPES),
        sensitiveSystem: new fields.BooleanField({ initial: false }),
      }),
      vision: visionField(),
      connections: new fields.ArrayField(
        new fields.SchemaField({
          name: textField(),
          archetype: textField(),
          connection: integerField(1, { min: 1 }),
          groupConnection: integerField(0, { min: 0 }),
          loyalty: integerField(1, { min: 1 }),
          type: requiredEnumField(CONNECTION_TYPES, 'Contact'),
        })
      ),
      damage: new fields.SchemaField({
        physical: integerField(0, { min: 0 }),
        stun: integerField(0, { min: 0 }),
      }),
    };
  }
}
