import { ARMOR_STACKING_TYPES } from '@models/items/armor.model.js';
import {
  ImportItem,
  commerceField,
  importItemSchema,
  integerField,
  requiredEnumField,
} from './import-item.model.js';

const fields = foundry.data.fields;

export class ImportArmor extends ImportItem {
  static defineSchema() {
    return {
      ...importItemSchema('armor'),
      armor: new fields.SchemaField({
        ballistic: integerField(),
        impact: integerField(),
      }),
      stackingType: requiredEnumField(ARMOR_STACKING_TYPES, 'standard'),
      capacity: integerField(),
      commerce: commerceField(),
    };
  }
}

export class ImportArmorMod extends ImportItem {
  static defineSchema() {
    return {
      ...importItemSchema('armorMod'),
      rating: integerField(),
      commerce: commerceField(),
      bonuses: new fields.SchemaField({
        ballistic: integerField(),
        impact: integerField(),
      }),
      capacityCost: integerField(1),
    };
  }
}
