import { describe, it, expect } from 'vitest';
import {
  ATTACK_SKILL_BY_CATEGORY,
  Attackskill,
  WeaponCategory,
} from '@models/items/weapon.enums.js';

describe('ATTACK_SKILL_BY_CATEGORY', () => {
  it('maps weapon categories to attack skills', () => {
    for (const [category, skill] of Object.entries(ATTACK_SKILL_BY_CATEGORY)) {
      expect(Object.keys(WeaponCategory), category).toContain(category);
      expect(Object.keys(Attackskill), `${category} → ${skill}`).toContain(
        skill
      );
    }
  });
});
