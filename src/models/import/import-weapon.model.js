import {
  AmmoCategory,
  Attackskill,
  DamageTypes,
  Shootingmodes,
  WeaponCategory,
  WeaponMountPoints,
} from '@models/items/weapon.enums.js';
import {
  ImportItem,
  commerceField,
  importItemSchema,
  integerField,
  optionalEnumField,
  requiredEnumField,
  requiredTextField,
  textField,
} from './import-item.model.js';

const fields = foundry.data.fields;

export class ImportWeapon extends ImportItem {
  static defineSchema() {
    return {
      ...importItemSchema('weapon'),
      kind: new fields.StringField({
        required: true,
        blank: false,
        choices: ['melee', 'ranged'],
      }),
      category: optionalEnumField(WeaponCategory),
      attackSkill: optionalEnumField(Attackskill),
      damage: new fields.SchemaField({
        value: integerField(),
        type: requiredEnumField(DamageTypes, 'PHYSICAL'),
        strengthBased: new fields.BooleanField({ initial: false }),
      }),
      ap: integerField(),
      builtInMods: new fields.ArrayField(
        new fields.SchemaField({
          name: requiredTextField(),
          rating: integerField(),
        })
      ),
      melee: new fields.SchemaField({ reach: integerField() }),
      ranged: new fields.SchemaField({
        mode: optionalEnumField(Shootingmodes),
        rc: integerField(),
        ammo: new fields.SchemaField({
          capacity: integerField(),
          feed: textField(),
        }),
        ammoCategory: optionalEnumField(AmmoCategory),
      }),
    };
  }
}

export class ImportWeaponMod extends ImportItem {
  static defineSchema() {
    return {
      ...importItemSchema('weaponMod'),
      rating: integerField(),
      commerce: commerceField(),
      bonuses: new fields.SchemaField({
        damage: integerField(),
        ap: integerField(),
        rc: integerField(),
      }),
      grantsSmartlink: new fields.BooleanField({ initial: false }),
      mount: requiredEnumField(WeaponMountPoints, 'internal'),
      slotCost: integerField(1),
    };
  }
}
