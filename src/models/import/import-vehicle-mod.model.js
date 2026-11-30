import {
  ImportItem,
  commerceField,
  importItemSchema,
  integerField,
} from './import-item.model.js';

const fields = foundry.data.fields;

export class ImportVehicleMod extends ImportItem {
  static defineSchema() {
    return {
      ...importItemSchema('vehicleMod'),
      rating: integerField(),
      commerce: commerceField(),
      bonuses: new fields.SchemaField({
        handling: integerField(),
        speed: integerField(),
        accel: integerField(),
        armor: integerField(),
        sensor: integerField(),
        body: integerField(),
        pilot: integerField(),
      }),
      slotCost: integerField(1),
    };
  }
}
