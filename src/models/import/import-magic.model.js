import {
  SpellCategories,
  SpellCombatTypes,
  SpellDurations,
  SpellElements,
  SpellRanges,
  SpellTypes,
} from '@models/magic/spells.models.js';
import { POWER_RATING_MODES } from '@models/magic/power.models.js';
import { DamageTypes } from '@models/items/weapon.enums.js';
import {
  ImportItem,
  importItemSchema,
  integerField,
  optionalEnumField,
  requiredEnumField,
} from './import-item.model.js';

const fields = foundry.data.fields;

export class ImportSpell extends ImportItem {
  static defineSchema() {
    return {
      ...importItemSchema('spell'),
      category: requiredEnumField(SpellCategories, 'COMBAT'),
      spellType: requiredEnumField(SpellTypes, 'PHYSICAL'),
      combatType: requiredEnumField(SpellCombatTypes, 'DIRECT'),
      range: requiredEnumField(SpellRanges, 'TOUCH'),
      area: new fields.BooleanField({ initial: false }),
      element: optionalEnumField(SpellElements),
      duration: requiredEnumField(SpellDurations, 'PERMANENT'),
      drainModifier: integerField(),
      damageType: requiredEnumField(DamageTypes, 'PHYSICAL'),
      opposed: new fields.BooleanField({ initial: false }),
      limited: new fields.BooleanField({ initial: false }),
    };
  }
}

export class ImportPower extends ImportItem {
  static defineSchema() {
    return {
      ...importItemSchema('power'),
      cost: new fields.NumberField({ initial: 0, min: 0, nullable: false }),
      ratingMode: requiredEnumField(POWER_RATING_MODES, 'none'),
      rating: integerField(1, { min: 1 }),
      geas: new fields.BooleanField({ initial: false }),
    };
  }
}
