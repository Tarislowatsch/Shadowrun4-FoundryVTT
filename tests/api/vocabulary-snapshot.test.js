import { describe, it, expect } from 'vitest';
import { API_VERSION } from '@api/system-api.js';
import { IMPORT_VOCABULARY } from '@domains/import/vocabulary.js';

describe('docs/vocabulary.json', () => {
  it('matches the import vocabulary of the current API version', async () => {
    const content = `${JSON.stringify(
      { apiVersion: API_VERSION, vocabulary: IMPORT_VOCABULARY },
      null,
      2
    )}\n`;

    await expect(content).toMatchFileSnapshot('../../docs/vocabulary.json');
  });
});
