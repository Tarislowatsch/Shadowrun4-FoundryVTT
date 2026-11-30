import { SR4Attributes } from '@models/attribute.enum.js';
import {
  SKILL_CATEGORY_KEYS,
  SKILL_TYPES,
} from '@models/actions/skills.model.js';
import {
  ImportItem,
  importItemSchema,
  integerField,
  optionalEnumField,
  requiredEnumField,
  textField,
} from './import-item.model.js';

export class ImportSkill extends ImportItem {
  static defineSchema() {
    return {
      ...importItemSchema('skill'),
      skillType: requiredEnumField(SKILL_TYPES, 'active'),
      attribute: optionalEnumField(SR4Attributes),
      category: requiredEnumField(SKILL_CATEGORY_KEYS, 'MISC'),
      group: textField(),
      rating: integerField(0, { min: 0 }),
      specialization: textField(),
      canonicalName: textField(),
    };
  }
}
