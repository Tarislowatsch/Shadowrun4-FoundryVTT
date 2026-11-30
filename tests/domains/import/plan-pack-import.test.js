import { describe, it, expect, vi } from 'vitest';
import { planPackImport } from '@domains/import/plan-pack-import.js';
import { buildExistingItemIndex } from '@domains/import/pack-item-match.js';
import { useSystemApi } from '../../helpers/system-api.js';

useSystemApi();

/**
 * @param {string} name
 * @param {Record<string, unknown>} [extra]
 * @returns {Record<string, unknown>}
 */
const armor = (name, extra = {}) => ({
  itemType: 'armor',
  name,
  source: { book: 'SR4', page: '' },
  ...extra,
});

const baseOptions = {
  translations: null,
  lang: null,
  referenceNames: null,
  existingIndex: null,
  skipDuplicates: true,
  known: new Set(),
};

describe('planPackImport', () => {
  it('creates a doc for each entry when nothing is known or matched', () => {
    const result = planPackImport(
      [armor('Testweste', { key: 'guid-1' })],
      baseOptions
    );
    expect(result.docs).toHaveLength(1);
    expect(result.docs[0]).toMatchObject({
      name: 'Testweste',
      type: 'Armor',
      system: { chummerId: 'guid-1', sourceCode: 'SR4', label: 'testweste' },
    });
    expect(result.updates).toEqual([]);
    expect(result.skipped).toBe(0);
  });

  it('trims key and source book and leaves them empty when missing', () => {
    const result = planPackImport(
      [
        armor('Testweste', { key: ' guid-1 ', source: { book: ' SR4 ' } }),
        { itemType: 'armor', name: 'Testmantel' },
      ],
      baseOptions
    );
    expect(result.docs.map(({ system }) => system.chummerId)).toEqual([
      'guid-1',
      '',
    ]);
    expect(result.docs.map(({ system }) => system.sourceCode)).toEqual([
      'SR4',
      '',
    ]);
  });

  it('does not mutate the known set passed in', () => {
    const known = new Set(['existing']);
    planPackImport([armor('Testweste')], { ...baseOptions, known });
    expect([...known]).toEqual(['existing']);
  });

  it.each([
    [
      'skips an entry whose name is already known when skipDuplicates is on',
      [armor('Testweste')],
      { known: new Set(['testweste']) },
      [],
      1,
    ],
    [
      'deduplicates entries within the same call',
      [armor('Testweste'), armor('testweste')],
      {},
      ['Testweste'],
      1,
    ],
    [
      'creates every entry, including same-named ones, when skipDuplicates is off',
      [armor('Testweste'), armor('Testweste')],
      { skipDuplicates: false, known: new Set(['testweste']) },
      ['Testweste', 'Testweste'],
      0,
    ],
    [
      'skips a later entry with a key already seen, even with skipDuplicates off',
      [
        armor('Testweste', { key: 'guid-1' }),
        armor('Testweste Mk2', { key: 'guid-1' }),
      ],
      { skipDuplicates: false },
      ['Testweste'],
      1,
    ],
  ])('%s', (_title, entries, options, names, skipped) => {
    const result = planPackImport(entries, { ...baseOptions, ...options });
    expect(result.docs.map(({ name }) => name)).toEqual(names);
    expect(result.skipped).toBe(skipped);
  });

  it('routes an entry matching the existing index by key to updates', () => {
    const existingIndex = {
      byGuid: new Map([['guid-1', 'id-1']]),
      guidById: new Map(),
      byName: new Map(),
    };
    const result = planPackImport([armor('Andere Weste', { key: 'guid-1' })], {
      ...baseOptions,
      existingIndex,
      known: new Set(['andere weste']),
    });
    expect(result.docs).toEqual([]);
    expect(result.skipped).toBe(0);
    expect(result.updates).toEqual([
      {
        _id: 'id-1',
        system: {
          sourceCode: 'SR4',
          chummerId: 'guid-1',
          label: 'andere_weste',
        },
      },
    ]);
  });

  it('matches the existing index by name when the key is unknown', () => {
    const existingIndex = {
      byGuid: new Map(),
      guidById: new Map(),
      byName: new Map([['testweste', ['id-2']]]),
    };
    const result = planPackImport([armor('Testweste', { key: 'guid-9' })], {
      ...baseOptions,
      existingIndex,
    });
    expect(result.updates.map(({ _id }) => _id)).toEqual(['id-2']);
  });

  it('applies the reference name when the entry has no translation', () => {
    const referenceNames = new Map([
      [
        'guid-1',
        { name: 'Testweste', nameEn: 'Test Vest', label: 'test_vest' },
      ],
    ]);
    const result = planPackImport([armor('Testweste', { key: 'guid-1' })], {
      ...baseOptions,
      referenceNames,
    });
    expect(result.docs[0].system).toMatchObject({
      nameEn: 'Test Vest',
      label: 'testweste',
    });
  });

  it('translates names and returns the item names in entry order', () => {
    const translations = {
      names: new Map([
        ['Test Vest', 'Testweste'],
        ['Test Coat', 'Testmantel'],
      ]),
      books: new Map([['SR4', { en: 'Shadowrun 4', translated: 'SR4 DE' }]]),
    };
    const result = planPackImport([armor('Test Vest'), armor('Test Coat')], {
      ...baseOptions,
      translations,
      lang: 'de',
    });
    expect(result.docs[0].system).toMatchObject({
      nameEn: 'Test Vest',
      sourceBookEn: 'Shadowrun 4',
    });
    expect(result.itemNames).toEqual([
      {
        label: 'test_vest',
        translations: { en: 'Test Vest', de: 'Testweste' },
      },
      {
        label: 'test_coat',
        translations: { en: 'Test Coat', de: 'Testmantel' },
      },
    ]);
  });

  it('returns no item names without a language', () => {
    const result = planPackImport([armor('Test Vest')], {
      ...baseOptions,
      translations: {
        names: new Map([['Test Vest', 'Testweste']]),
        books: new Map(),
      },
    });
    expect(result.itemNames).toEqual([]);
  });

  it('skips invalid entries and reports them with name and key', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const result = planPackImport(
      [
        armor('Gut'),
        armor('Schlecht', { key: 'guid-2', stackingType: 'x' }),
        { itemType: 'unbekannt', name: 'Fremd' },
        armor('Auch gut'),
      ],
      baseOptions
    );
    expect(result.docs.map(({ name }) => name)).toEqual(['Gut', 'Auch gut']);
    expect(result.problems).toEqual([
      {
        kind: 'invalidItem',
        name: 'Schlecht',
        key: 'guid-2',
        message: expect.stringContaining('stackingType'),
      },
      {
        kind: 'invalidItem',
        name: 'Fremd',
        key: '',
        message: expect.any(String),
      },
    ]);
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });

  it('reports an entry that is no object without key', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const result = planPackImport(['Testweste', null], baseOptions);
    expect(result.docs).toEqual([]);
    expect(result.problems).toEqual([
      {
        kind: 'invalidItem',
        name: '(unnamed)',
        key: '',
        message: expect.stringContaining('expected an object'),
      },
      {
        kind: 'invalidItem',
        name: '(unnamed)',
        key: '',
        message: expect.stringContaining('expected an object'),
      },
    ]);
    warn.mockRestore();
  });

  it('treats a null key like a missing one and never skips entries without key', () => {
    const result = planPackImport(
      [armor('Testweste', { key: null }), armor('Testmantel')],
      baseOptions
    );
    expect(result.problems).toEqual([]);
    expect(result.docs.map(({ system }) => system.chummerId)).toEqual(['', '']);
  });

  it('takes a numeric key as text', () => {
    const result = planPackImport(
      [armor('Testweste', { key: 12345 })],
      baseOptions
    );
    expect(result.docs[0].system.chummerId).toBe('12345');
  });

  it('reports a key that is neither text nor a number', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const result = planPackImport(
      [armor('Testweste', { key: { id: 1 } })],
      baseOptions
    );
    expect(result.docs).toEqual([]);
    expect(result.problems).toEqual([
      {
        kind: 'invalidItem',
        name: 'Testweste',
        key: '',
        message: expect.stringContaining('key'),
      },
    ]);
    warn.mockRestore();
  });

  it('skips an entry without key matching one created in the same call when updateExisting is set', () => {
    const existingIndex = buildExistingItemIndex([]);
    const entries = [
      armor('Testweste', { key: 'guid-1' }),
      armor('testweste'),
      armor('Testweste', { key: 'guid-2' }),
    ];

    const updating = planPackImport(entries, {
      ...baseOptions,
      existingIndex,
      skipDuplicates: false,
    });
    const notUpdating = planPackImport(entries, {
      ...baseOptions,
      skipDuplicates: false,
    });

    expect(updating.docs.map(({ system }) => system.chummerId)).toEqual([
      'guid-1',
      'guid-2',
    ]);
    expect(updating.skipped).toBe(1);
    expect(notUpdating.docs).toHaveLength(3);
  });

  it('keeps the key of an existing item whatever the entry order', () => {
    const existingIndex = buildExistingItemIndex([
      { _id: 'id-1', name: 'Testweste', system: { chummerId: 'guid-1' } },
    ]);
    const result = planPackImport(
      [
        armor('Testweste', { key: 'guid-2' }),
        armor('Testweste', { key: 'guid-1' }),
      ],
      { ...baseOptions, existingIndex, skipDuplicates: false }
    );
    expect(result.updates).toEqual([
      expect.objectContaining({
        _id: 'id-1',
        system: expect.objectContaining({ chummerId: 'guid-1' }),
      }),
    ]);
    expect(result.docs.map(({ system }) => system.chummerId)).toEqual([
      'guid-2',
    ]);
  });

  it('does not let an entry without key take an item another entry has the key of', () => {
    const existingIndex = buildExistingItemIndex([
      { _id: 'id-1', name: 'Testweste', system: { chummerId: 'guid-1' } },
    ]);
    const result = planPackImport(
      [armor('Testweste'), armor('Testweste Neu', { key: 'guid-1' })],
      { ...baseOptions, existingIndex, known: new Set(['testweste']) }
    );
    expect(result.updates.map(({ _id }) => _id)).toEqual(['id-1']);
    expect(result.updates[0].system.label).toBe('testweste_neu');
    expect(result.docs).toEqual([]);
    expect(result.skipped).toBe(1);
  });

  it('reserves no item for an invalid entry', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const existingIndex = buildExistingItemIndex([
      { _id: 'id-1', name: 'Testweste', system: { chummerId: 'guid-1' } },
    ]);
    const result = planPackImport(
      [{ key: 'guid-1', itemType: 'nope', name: 'Kaputt' }, armor('Testweste')],
      { ...baseOptions, existingIndex }
    );
    expect(result.updates.map(({ _id }) => _id)).toEqual(['id-1']);
    warn.mockRestore();
  });

  it('updates an existing item only once when several entries match it', () => {
    const existingIndex = {
      byGuid: new Map(),
      guidById: new Map(),
      byName: new Map([['testweste', ['id-1']]]),
    };
    const result = planPackImport(
      [
        armor('Testweste', { key: 'guid-1' }),
        armor('Testweste', { key: 'guid-2' }),
      ],
      { ...baseOptions, existingIndex, skipDuplicates: false }
    );
    expect(result.updates.map(({ _id }) => _id)).toEqual(['id-1']);
    expect(result.docs).toEqual([]);
    expect(result.skipped).toBe(1);
  });

  it('counts a match without any metadata to write as skipped', () => {
    const existingIndex = buildExistingItemIndex([
      { _id: 'id-1', name: '!!!', system: {} },
    ]);
    const result = planPackImport(
      [
        { itemType: 'armor', name: '!!!' },
        { itemType: 'armor', name: '!!!' },
      ],
      { ...baseOptions, existingIndex, skipDuplicates: false }
    );
    expect(result.updates).toEqual([]);
    expect(result.docs).toEqual([]);
    expect(result.skipped).toBe(2);
  });

  it('leaves an item a match had nothing to write for to a later entry', () => {
    const existingIndex = buildExistingItemIndex([
      { _id: 'id-1', name: '!!!', system: {} },
    ]);
    const result = planPackImport(
      [
        { itemType: 'armor', name: '!!!' },
        { itemType: 'armor', name: '!!!', key: 'guid-1' },
      ],
      { ...baseOptions, existingIndex, skipDuplicates: false }
    );
    expect(result.updates).toEqual([
      { _id: 'id-1', system: { chummerId: 'guid-1' } },
    ]);
    expect(result.skipped).toBe(1);
  });

  it('rethrows unexpected errors', () => {
    const broken = {
      name: 'Kaputt',
      get itemType() {
        throw new TypeError('boom');
      },
    };
    expect(() => planPackImport([broken], baseOptions)).toThrow(TypeError);
  });
});
