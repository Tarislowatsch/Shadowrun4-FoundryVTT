import { ImplantGrades, ImplantTypes } from '@models/items/implant.model.js';
import {
  ImportItem,
  commerceField,
  importItemSchema,
  integerField,
  requiredEnumField,
  visionField,
} from './import-item.model.js';

const fields = foundry.data.fields;

export class ImportImplant extends ImportItem {
  static defineSchema() {
    return {
      ...importItemSchema('implant'),
      implantType: requiredEnumField(ImplantTypes, 'CYBERWARE'),
      grade: requiredEnumField(ImplantGrades, 'STANDARD'),
      adapsin: new fields.BooleanField({ initial: false }),
      essence: new fields.NumberField({ initial: 0, min: 0, nullable: false }),
      rating: integerField(),
      capacity: integerField(),
      commerce: commerceField(),
      vision: visionField(),
    };
  }
}
