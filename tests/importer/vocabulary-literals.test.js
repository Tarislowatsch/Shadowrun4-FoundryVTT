import { describe, it, expect } from 'vitest';
import { useFakeSystemApi } from '../helpers/fake-system-api.js';
import {
  ATTRIBUTE_ABBR_TO_KEY,
  ATTRIBUTE_MAP,
  CATEGORY_TO_DAMAGETYPE,
  XML_CATEGORY_TO_ENUM,
  dt,
} from '@importer/mappers/constants.js';
import { GERMAN_TRADITION_NAMES } from '@importer/mappers/character.js';

/**
 * @returns {Record<string, readonly string[]>}
 */
function vocabulary() {
  return game.system.api.import.vocabulary;
}

describe('importer literals stay within the system vocabulary', () => {
  useFakeSystemApi();

  it('maps weapon categories to vocabulary weapon categories', () => {
    for (const key of Object.values(XML_CATEGORY_TO_ENUM)) {
      expect(vocabulary().weaponCategories).toContain(key);
    }
  });

  it('uses only vocabulary damage types', () => {
    const keys = [
      ...Object.values(dt),
      ...Object.values(CATEGORY_TO_DAMAGETYPE),
    ];
    for (const key of keys) {
      expect(vocabulary().damageTypes).toContain(key);
    }
  });

  it('keys damage types by their own name', () => {
    for (const [name, key] of Object.entries(dt)) {
      expect(key).toBe(name);
    }
  });

  it('maps attribute abbreviations to vocabulary attributes', () => {
    for (const key of Object.values(ATTRIBUTE_ABBR_TO_KEY)) {
      expect(vocabulary().attributes).toContain(key);
    }
  });

  it('maps template attributes to vocabulary template attributes', () => {
    for (const [, key] of ATTRIBUTE_MAP) {
      expect(vocabulary().templateAttributes).toContain(key);
    }
  });

  it('maps german tradition names to vocabulary traditions', () => {
    for (const key of Object.values(GERMAN_TRADITION_NAMES)) {
      expect(vocabulary().traditions).toContain(key);
    }
  });
});
