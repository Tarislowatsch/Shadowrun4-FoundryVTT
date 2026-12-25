import { describe, it, expect } from 'vitest';
import {
  hardenedArmorRating,
  isDeflectedByHardenedArmor,
} from '../src/models/shared/hardened-armor-rules.js';

function makeCritter({ hardenedArmor, immunityNormalWeapons, magic = 0 } = {}) {
  return {
    system: { modifiers: { hardenedArmor, immunityNormalWeapons } },
    getAttribute: (key) => (key === 'MAGIC' ? magic : 0),
  };
}

describe('hardenedArmorRating', () => {
  it('is 0 for an actor without hardened armor or immunity', () => {
    expect(hardenedArmorRating(makeCritter())).toBe(0);
  });

  it('is 0 for an actor without modifiers', () => {
    expect(hardenedArmorRating({ system: {}, getAttribute: () => 5 })).toBe(0);
  });

  it('takes the hardened armor rating from the modifiers', () => {
    expect(hardenedArmorRating(makeCritter({ hardenedArmor: 4 }))).toBe(4);
  });

  it('ignores a negative hardened armor rating', () => {
    expect(hardenedArmorRating(makeCritter({ hardenedArmor: -2 }))).toBe(0);
  });

  it('grants twice the Magic against normal weapons with immunity', () => {
    const critter = makeCritter({ immunityNormalWeapons: 1, magic: 5 });
    expect(hardenedArmorRating(critter)).toBe(10);
  });

  it('grants no immunity armor against magical attacks', () => {
    const critter = makeCritter({ immunityNormalWeapons: 1, magic: 5 });
    expect(hardenedArmorRating(critter, { magical: true })).toBe(0);
  });

  it('keeps hardened armor against magical attacks', () => {
    const critter = makeCritter({
      hardenedArmor: 3,
      immunityNormalWeapons: 1,
      magic: 5,
    });
    expect(hardenedArmorRating(critter, { magical: true })).toBe(3);
  });

  it('adds hardened armor and immunity armor', () => {
    const critter = makeCritter({
      hardenedArmor: 3,
      immunityNormalWeapons: 1,
      magic: 5,
    });
    expect(hardenedArmorRating(critter)).toBe(13);
  });

  it('treats an immunity value of 0 as off', () => {
    const critter = makeCritter({ immunityNormalWeapons: 0, magic: 5 });
    expect(hardenedArmorRating(critter)).toBe(0);
  });
});

describe('isDeflectedByHardenedArmor', () => {
  it('deflects damage that does not exceed the armor', () => {
    expect(isDeflectedByHardenedArmor(2, 6, 6)).toBe(true);
  });

  it('does not deflect damage that exceeds the armor', () => {
    expect(isDeflectedByHardenedArmor(2, 7, 6)).toBe(false);
  });

  it('does not deflect without hardened armor', () => {
    expect(isDeflectedByHardenedArmor(0, 4, 6)).toBe(false);
  });
});
