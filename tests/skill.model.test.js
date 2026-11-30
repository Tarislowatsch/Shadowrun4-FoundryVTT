import { describe, it, expect } from 'vitest';
import { SR4SkillData } from '../src/models/actions/skills.model.js';

describe('SR4SkillData.migrateData', () => {
  it('turns a legacy lowercase category into its enum key', () => {
    expect(SR4SkillData.migrateData({ category: 'street' })).toMatchObject({
      category: 'STREET',
    });
  });
});
