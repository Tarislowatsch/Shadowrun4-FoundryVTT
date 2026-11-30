// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import { parseTranslationData } from '@domains/translation/parse-name-translations.js';

describe('parseTranslationData', () => {
  it('throws on malformed XML', () => {
    expect(() => parseTranslationData('<chummer><weapons>')).toThrow();
  });

  it('collects names and books from the whole document', () => {
    const { names, books } = parseTranslationData(
      '<?xml version="1.0"?><chummer>' +
        '<weapons><weapon><name>Test Pistol</name><translate>Testpistole</translate></weapon></weapons>' +
        '<books><book><name>Test Book</name><code>TB</code><translate>Testbuch</translate></book></books>' +
        '</chummer>'
    );
    expect([...names]).toEqual([['Test Pistol', 'Testpistole']]);
    expect([...books]).toEqual([
      ['TB', { en: 'Test Book', translated: 'Testbuch' }],
    ]);
  });

  it('returns empty maps for a document without translations', () => {
    const { names, books } = parseTranslationData('<chummer/>');
    expect(names.size).toBe(0);
    expect(books.size).toBe(0);
  });
});
