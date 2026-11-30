import { VISION_FLAGS } from '@models/shared/visibility-rules.js';

const fields = foundry.data.fields;

export const IMPORT_FORMAT_VERSION = 1;

/**
 * @returns {object}
 */
export function textField() {
  return new fields.StringField({ initial: '', blank: true });
}

/**
 * @returns {object}
 */
export function requiredTextField() {
  return new fields.StringField({ required: true, blank: false });
}

/**
 * @returns {object}
 */
export function nameListField() {
  return new fields.ArrayField(requiredTextField());
}

/**
 * @returns {object}
 */
export function visionField() {
  return new fields.ArrayField(
    new fields.StringField({
      required: true,
      blank: false,
      choices: [...VISION_FLAGS],
    })
  );
}

/**
 * @param {ReadonlyArray<string> | Record<string, string>} values
 * @returns {string[]}
 */
function choicesOf(values) {
  return Array.isArray(values) ? [...values] : Object.keys(values);
}

/**
 * @param {ReadonlyArray<string> | Record<string, string>} values
 * @returns {object}
 */
export function optionalEnumField(values) {
  return new fields.StringField({
    initial: '',
    blank: true,
    choices: choicesOf(values),
  });
}

/**
 * @param {ReadonlyArray<string> | Record<string, string>} values
 * @param {string} initial
 * @returns {object}
 */
export function requiredEnumField(values, initial) {
  return new fields.StringField({
    initial,
    blank: false,
    choices: choicesOf(values),
  });
}

/**
 * @param {'itemType' | 'actorType'} discriminator
 * @param {string} type
 * @returns {object}
 */
export function importDocumentSchema(discriminator, type) {
  return {
    formatVersion: new fields.NumberField({
      initial: IMPORT_FORMAT_VERSION,
      integer: true,
      required: true,
      nullable: false,
    }),
    [discriminator]: new fields.StringField({
      required: true,
      blank: false,
      choices: [type],
    }),
    name: requiredTextField(),
  };
}

/**
 * @param {string} itemType
 * @returns {object}
 */
export function importItemSchema(itemType) {
  return {
    ...importDocumentSchema('itemType', itemType),
    source: new fields.SchemaField({
      book: textField(),
      page: textField(),
      sourceId: textField(),
    }),
  };
}

/**
 * @param {number} [initial=0]
 * @param {{ min?: number }} [options]
 * @returns {object}
 */
export function integerField(initial = 0, options = {}) {
  return new fields.NumberField({
    initial,
    integer: true,
    nullable: false,
    ...options,
  });
}

/**
 * @returns {object}
 */
export function nullableIntegerField() {
  return new fields.NumberField({
    initial: null,
    integer: true,
    nullable: true,
  });
}

/**
 * @returns {object}
 */
export function commerceField() {
  return new fields.SchemaField({
    cost: integerField(),
    avail: integerField(),
    availability: textField(),
  });
}

export class ImportItem extends foundry.abstract.DataModel {}
