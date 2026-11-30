import { describe, it, expect } from 'vitest';
import {
  MENTOR_CATEGORIES,
  PARAGON_CATEGORIES,
  SR4MentorData,
  isParagonCategory,
} from '../src/models/items/mentor.model.js';

describe('SR4MentorData', () => {
  it('spells the dissonant paragon category correctly', () => {
    expect(MENTOR_CATEGORIES).toEqual([
      'Animal',
      'Other',
      'Toxic',
      'Resonance',
      'Dissonance',
    ]);
  });

  it('turns the legacy category Disonance into Dissonance', () => {
    expect(SR4MentorData.migrateData({ category: 'Disonance' })).toMatchObject({
      category: 'Dissonance',
    });
  });

  it.each([
    ['Resonance', true],
    ['Dissonance', true],
    ['Animal', false],
  ])('flags %s as paragon: %s', (category, expected) => {
    expect(isParagonCategory(category)).toBe(expected);
  });

  it('lists the paragon categories among the mentor categories', () => {
    expect(PARAGON_CATEGORIES).toEqual(['Resonance', 'Dissonance']);
    for (const category of PARAGON_CATEGORIES) {
      expect(MENTOR_CATEGORIES).toContain(category);
    }
  });
});
