import { MENTOR_CATEGORIES } from '@models/items/mentor.model.js';
import { modifiersField } from './import-modifier.model.js';
import {
  ImportItem,
  importItemSchema,
  integerField,
  requiredEnumField,
  requiredTextField,
  textField,
} from './import-item.model.js';

const fields = foundry.data.fields;

export class ImportMentor extends ImportItem {
  static defineSchema() {
    return {
      ...importItemSchema('mentor'),
      category: requiredEnumField(MENTOR_CATEGORIES, 'Other'),
      advantage: textField(),
      disadvantage: textField(),
      modifiers: modifiersField(),
      choices: new fields.ArrayField(
        new fields.SchemaField({
          set: integerField(1, { min: 1 }),
          name: requiredTextField(),
          modifiers: modifiersField(),
        })
      ),
    };
  }
}
