import { DamageTypes, WeaponCategory } from '@models/items/weapon.enums.js';
import {
  ImportItem,
  commerceField,
  importItemSchema,
  integerField,
  nullableIntegerField,
  optionalEnumField,
  textField,
} from './import-item.model.js';

const fields = foundry.data.fields;

/**
 * @param {string} itemType
 * @returns {object}
 */
function gearSchema(itemType) {
  return {
    ...importItemSchema(itemType),
    rating: integerField(),
    quantity: integerField(),
    commerce: commerceField(),
  };
}

export class ImportGear extends ImportItem {
  static defineSchema() {
    return gearSchema('gear');
  }
}

export class ImportFetish extends ImportItem {
  static defineSchema() {
    return gearSchema('fetish');
  }
}

export class ImportFocus extends ImportItem {
  static defineSchema() {
    return {
      ...gearSchema('focus'),
      equipped: new fields.BooleanField({ initial: false }),
    };
  }
}

export class ImportCommlink extends ImportItem {
  static defineSchema() {
    return {
      ...gearSchema('commlink'),
      matrix: new fields.SchemaField({
        response: integerField(1, { min: 0 }),
        signal: integerField(1, { min: 0 }),
        firewall: integerField(1, { min: 0 }),
        system: integerField(1, { min: 0 }),
      }),
    };
  }
}

export class ImportAmmo extends ImportItem {
  static defineSchema() {
    return {
      ...gearSchema('ammo'),
      weaponCategory: optionalEnumField(WeaponCategory),
      bonuses: new fields.SchemaField({
        damage: integerField(),
        ap: integerField(),
      }),
      damageOverride: new fields.SchemaField({
        value: nullableIntegerField(),
        type: optionalEnumField(DamageTypes),
      }),
      gelRounds: new fields.BooleanField({ initial: false }),
    };
  }
}

export class ImportProgram extends ImportItem {
  static defineSchema() {
    return {
      ...importItemSchema('program'),
      rating: integerField(),
      commerce: commerceField(),
      category: textField(),
      complexForm: new fields.BooleanField({ initial: false }),
      maxRating: nullableIntegerField(),
    };
  }
}
