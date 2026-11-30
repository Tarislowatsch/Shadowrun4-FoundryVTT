import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  SKILL_CATEGORY_KEYS,
  skillCategoryLabel,
} from '../../src/models/actions/skill-categories.js';

describe('skillCategoryLabel', () => {
  it.each([
    ['COMBAT', 'sr4.skills.categories.combat'],
    ['STREET', 'sr4.skills.categories.street'],
    ['MISC', 'sr4.skills.categories.misc'],
  ])('labels %s as %s', (key, label) => {
    expect(skillCategoryLabel(key)).toBe(label);
  });

  it.each([['combat'], ['UNKNOWN'], [undefined]])(
    'labels the unknown key %s as misc',
    (key) => {
      expect(skillCategoryLabel(key)).toBe('sr4.skills.categories.misc');
    }
  );
});

describe('shipped skills', () => {
  it('only use skill category enum keys', () => {
    const entries = JSON.parse(
      fs.readFileSync(path.resolve('utility/packs/skills.json'), 'utf8')
    );
    const invalid = entries
      .map((entry) => entry.data)
      .filter((skill) => !SKILL_CATEGORY_KEYS.includes(skill.system.category))
      .map((skill) => `${skill.name}: ${skill.system.category}`);

    expect(invalid).toEqual([]);
  });
});
