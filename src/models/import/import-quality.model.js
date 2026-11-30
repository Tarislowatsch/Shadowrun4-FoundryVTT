import { QUALITY_CATEGORIES } from '@models/items/quality.model.js';
import { modifiersField } from './import-modifier.model.js';
import {
  ImportItem,
  importItemSchema,
  integerField,
  requiredEnumField,
} from './import-item.model.js';

export class ImportQuality extends ImportItem {
  static defineSchema() {
    return {
      ...importItemSchema('quality'),
      category: requiredEnumField(QUALITY_CATEGORIES, 'Positive'),
      bp: integerField(),
      modifiers: modifiersField(),
    };
  }
}
