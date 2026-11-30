import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { importToPack } from '@domains/import/import-to-pack.js';
import { useSystemApi } from '../../helpers/system-api.js';

useSystemApi();

/**
 * @param {string} name
 * @param {Record<string, unknown>} [extra]
 * @returns {Record<string, unknown>}
 */
const armor = (name, extra = {}) => ({ itemType: 'armor', name, ...extra });

/**
 * @param {Array<{ _id: string, name: string, system?: object }>} [index]
 * @returns {any}
 */
const packWith = (index = []) => ({
  collection: 'world.sr4-armor',
  metadata: { type: 'Item' },
  getIndex: vi.fn(async () => index),
});

let previousItem;

beforeEach(() => {
  previousItem = globalThis.Item;
  globalThis.Item = {
    createDocuments: vi.fn(async (docs) => docs),
    updateDocuments: vi.fn(async (updates) => updates),
  };
});

afterEach(() => {
  globalThis.Item = previousItem;
});

describe('importToPack', () => {
  it('rejects a pack that is no Item compendium', async () => {
    await expect(
      importToPack({ metadata: { type: 'Actor' } }, [])
    ).rejects.toThrow('Item compendium');
    await expect(importToPack(null, [])).rejects.toThrow('Item compendium');
    await expect(importToPack({}, [])).rejects.toThrow('Item compendium');
  });

  it('rejects entries that are no array', async () => {
    await expect(importToPack(packWith(), {})).rejects.toThrow(
      'array of entries'
    );
  });

  it('updates a translated item found by its English name and ignores index entries without name', async () => {
    const pack = packWith([
      { _id: 'id-1', name: 'Panzerweste', system: { nameEn: 'Armor Vest' } },
      { _id: 'id-2' },
    ]);

    const result = await importToPack(pack, [armor('Armor Vest')], {
      updateExisting: true,
    });

    expect(result).toMatchObject({ created: 0, updated: 1 });
    expect(Item.updateDocuments.mock.calls[0][0][0].system).not.toHaveProperty(
      'nameEn'
    );
  });

  it('creates new entries in the pack and skips names already in it', async () => {
    const pack = packWith([{ _id: 'id-1', name: 'Testweste' }]);

    const result = await importToPack(pack, [
      armor('Testweste'),
      armor('Testmantel'),
    ]);

    expect(Item.createDocuments).toHaveBeenCalledWith(
      [expect.objectContaining({ name: 'Testmantel', type: 'Armor' })],
      { pack: 'world.sr4-armor' }
    );
    expect(Item.updateDocuments).not.toHaveBeenCalled();
    expect(pack.getIndex).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      created: 1,
      updated: 0,
      skipped: 1,
      problems: [],
      itemNames: [],
    });
  });

  it('does not read the index when neither skipping nor updating', async () => {
    const pack = packWith([{ _id: 'id-1', name: 'Testweste' }]);

    const result = await importToPack(pack, [armor('Testweste')], {
      skipDuplicates: false,
    });

    expect(pack.getIndex).not.toHaveBeenCalled();
    expect(result.created).toBe(1);
  });

  it('updates the metadata of entries found by key or name when updateExisting is set', async () => {
    const pack = packWith([
      { _id: 'id-1', name: 'Alte Weste', system: { chummerId: 'guid-1' } },
      { _id: 'id-2', name: 'Testmantel', system: {} },
    ]);

    const result = await importToPack(
      pack,
      [
        armor('Testweste', { key: 'guid-1' }),
        armor('Testmantel'),
        armor('Testhelm'),
      ],
      { updateExisting: true, skipDuplicates: false }
    );

    expect(pack.getIndex).toHaveBeenCalledWith({
      fields: ['system.chummerId', 'system.label', 'system.nameEn'],
    });
    expect(Item.updateDocuments).toHaveBeenCalledWith(
      [
        expect.objectContaining({ _id: 'id-1' }),
        expect.objectContaining({ _id: 'id-2' }),
      ],
      { pack: 'world.sr4-armor' }
    );
    expect(Item.createDocuments).toHaveBeenCalledWith(
      [expect.objectContaining({ name: 'Testhelm' })],
      { pack: 'world.sr4-armor' }
    );
    expect(result).toMatchObject({ created: 1, updated: 2, skipped: 0 });
  });

  it('writes in chunks of 100', async () => {
    const entries = Array.from({ length: 201 }, (_, i) => armor(`Weste ${i}`));

    await importToPack(packWith(), entries);

    expect(
      Item.createDocuments.mock.calls.map(([chunk]) => chunk.length)
    ).toEqual([100, 100, 1]);
  });

  it('hands every write its own operation object', async () => {
    const entries = Array.from({ length: 102 }, (_, i) => armor(`Weste ${i}`));
    const pack = packWith([{ _id: 'id-1', name: 'Weste 0', system: {} }]);

    await importToPack(pack, entries, {
      updateExisting: true,
      skipDuplicates: false,
    });

    const operations = [
      ...Item.createDocuments.mock.calls,
      ...Item.updateDocuments.mock.calls,
    ].map(([, operation]) => operation);
    expect(operations).toHaveLength(3);
    expect(new Set(operations).size).toBe(3);
    for (const operation of operations) {
      expect(operation).toEqual({ pack: 'world.sr4-armor' });
    }
  });

  it('passes translations through and returns problems and item names', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const result = await importToPack(
      packWith(),
      [armor('Test Vest'), { itemType: 'armor' }],
      {
        translations: {
          names: new Map([['Test Vest', 'Testweste']]),
          books: new Map(),
        },
        lang: 'de',
      }
    );

    expect(result.itemNames).toEqual([
      {
        label: 'test_vest',
        translations: { en: 'Test Vest', de: 'Testweste' },
      },
    ]);
    expect(result.problems).toEqual([
      expect.objectContaining({ kind: 'invalidItem', name: '(unnamed)' }),
    ]);
    warn.mockRestore();
  });
});
