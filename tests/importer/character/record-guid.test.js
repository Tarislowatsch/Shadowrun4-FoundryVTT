import { describe, it, expect } from 'vitest';
import { recordGuid } from '@importer/character/record-guid.js';

describe('recordGuid', () => {
  it('returns the guid of the record', () => {
    expect(recordGuid({ guid: 'g1' })).toBe('g1');
  });

  it('returns an empty key for a record without guid', () => {
    expect(recordGuid({})).toBe('');
  });
});
