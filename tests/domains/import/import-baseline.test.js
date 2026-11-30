import { describe, it, expect } from 'vitest';
import { importBaselineFlags } from '@domains/import/import-baseline.js';

describe('importBaselineFlags', () => {
  it('stores the imported texts under the system flag scope', () => {
    expect(
      importBaselineFlags({
        descriptionAndNotes: { bio: 'bio', notes: 'notes', metatype: 'Elf' },
      })
    ).toEqual({
      shadowrun4e: { importedDescription: { bio: 'bio', notes: 'notes' } },
    });
  });

  it('stores empty texts when the import has none', () => {
    expect(importBaselineFlags({})).toEqual({
      shadowrun4e: { importedDescription: { bio: '', notes: '' } },
    });
  });
});
