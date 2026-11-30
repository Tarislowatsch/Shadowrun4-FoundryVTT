import { describe, it, expect } from 'vitest';
import {
  buildGuidTranslationMap,
  applyGuidFallback,
} from '@domains/translation/reference-pack-translation.js';
import { applyTranslation } from '@domains/translation/parse-name-translations.js';

/**
 * @param {Array<{ name: string, system?: object }>} entries
 * @param {string} [type]
 * @returns {{ metadata: { type: string }, getIndex: (options: object) => Promise<Array<object>> }}
 */
function fakePack(entries, type = 'Item') {
  return { metadata: { type }, getIndex: async () => entries };
}

describe('buildGuidTranslationMap', () => {
  it('rejects a pack that is no Item compendium', async () => {
    await expect(
      buildGuidTranslationMap(fakePack([], 'Actor'))
    ).rejects.toThrow(
      new TypeError('loadReferencePack needs an Item compendium')
    );
    await expect(buildGuidTranslationMap(undefined)).rejects.toThrow(TypeError);
  });

  it('maps chummerId to name/nameEn/label for indexed entries', async () => {
    const pack = fakePack([
      {
        name: 'Kleidung',
        system: { chummerId: 'guid-1', nameEn: 'Clothing', label: 'clothing' },
      },
    ]);
    const map = await buildGuidTranslationMap(pack);
    expect(map.get('guid-1')).toEqual({
      name: 'Kleidung',
      nameEn: 'Clothing',
      label: 'clothing',
    });
  });

  it('falls back to name when nameEn is blank, and to an empty label when missing', async () => {
    const pack = fakePack([
      { name: 'Clothing', system: { chummerId: 'guid-1', nameEn: '' } },
    ]);
    const map = await buildGuidTranslationMap(pack);
    expect(map.get('guid-1')).toEqual({
      name: 'Clothing',
      nameEn: 'Clothing',
      label: '',
    });
  });

  it('skips entries without a chummerId', async () => {
    const pack = fakePack([{ name: 'No GUID', system: {} }]);
    const map = await buildGuidTranslationMap(pack);
    expect(map.size).toBe(0);
  });

  it('keeps the first match for a duplicate chummerId', async () => {
    const pack = fakePack([
      { name: 'First', system: { chummerId: 'guid-1', nameEn: 'First' } },
      { name: 'Second', system: { chummerId: 'guid-1', nameEn: 'Second' } },
    ]);
    const map = await buildGuidTranslationMap(pack);
    expect(map.get('guid-1').name).toBe('First');
  });
});

describe('applyGuidFallback', () => {
  it('resolves nameEn/label from the guid map when nameEn is missing, without touching name', () => {
    const data = {
      name: 'Clothing',
      type: 'armor',
      system: { chummerId: 'guid-1' },
    };
    const guidMap = new Map([
      ['guid-1', { name: 'Kleidung', nameEn: 'Clothing', label: 'clothing' }],
    ]);
    const result = applyGuidFallback(data, guidMap);
    expect(result.name).toBe('Clothing');
    expect(result.system.nameEn).toBe('Clothing');
    expect(result.system.label).toBe('clothing');
  });

  it('falls back to the reference name only when the current record has no name', () => {
    const data = { name: '', type: 'armor', system: { chummerId: 'guid-1' } };
    const guidMap = new Map([
      ['guid-1', { name: 'Kleidung', nameEn: 'Clothing', label: 'clothing' }],
    ]);
    const result = applyGuidFallback(data, guidMap);
    expect(result.name).toBe('Kleidung');
  });

  it.each([
    ['no chummerId is present', {}, new Map()],
    ['the guid map has no match', { chummerId: 'guid-9' }, new Map()],
    ['guidMap is null', { chummerId: 'guid-1' }, null],
  ])('does nothing when %s', (_label, system, guidMap) => {
    const data = { name: 'Clothing', type: 'armor', system };
    expect(applyGuidFallback(data, guidMap)).toBe(data);
  });

  it('never overwrites nameEn already resolved via the translation file', () => {
    const origin = { chummerId: 'guid-1', sourceCode: 'SR4' };
    const translations = {
      names: new Map([['Clothing', 'Kleidung']]),
      books: new Map(),
    };
    const { data: translated } = applyTranslation(
      { name: 'Clothing', type: 'armor', system: {} },
      origin,
      translations
    );
    const guidMap = new Map([
      ['guid-1', { name: 'WRONG', nameEn: 'WRONG', label: 'wrong' }],
    ]);
    const result = applyGuidFallback(translated, guidMap);
    expect(result.name).toBe('Clothing');
    expect(result.system.nameEn).toBe('Clothing');
  });
});
