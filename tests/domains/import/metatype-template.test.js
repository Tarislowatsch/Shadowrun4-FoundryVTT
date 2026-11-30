import { describe, it, expect, afterEach } from 'vitest';
import { findMetatypeTemplate } from '@domains/import/metatype-template.js';

const elfTemplate = {
  type: 'Metatype',
  name: 'Elf',
  system: {
    qualities: { positive: ['Low-Light Vision'], negative: [] },
    powers: [],
    optionalPowers: [],
  },
};

describe('findMetatypeTemplate', () => {
  /**
   * @param {object[]} entries
   * @param {string} [packageType]
   * @param {string} [packageName]
   * @returns {object}
   */
  function makePack(
    entries,
    packageType = 'system',
    packageName = 'shadowrun4e'
  ) {
    return {
      documentName: 'Item',
      metadata: { packageType, packageName },
      getIndex: async () => entries,
      getDocument: async (id) => ({ ...entries.find((e) => e._id === id) }),
    };
  }

  it('prefers a world item with a matching name', async () => {
    const pack = makePack([{ _id: 'p1', type: 'Metatype', name: 'Elf' }]);
    const result = await findMetatypeTemplate(['Elf'], {
      items: [elfTemplate],
      packs: [pack],
    });
    expect(result).toBe(elfTemplate);
  });

  it('falls back to item compendia and checks names in order', async () => {
    const pack = makePack([
      { _id: 'p1', type: 'Metatype', name: 'Elf' },
      { _id: 'p2', type: 'Metatype', name: 'Night One' },
    ]);
    const result = await findMetatypeTemplate(['Night One', 'Elf'], {
      items: [],
      packs: [pack],
    });
    expect(result._id).toBe('p2');
  });

  it('ignores non-metatype entries and other document packs', async () => {
    const actorPack = { ...makePack([]), documentName: 'Actor' };
    const pack = makePack([{ _id: 'p1', type: 'Quality', name: 'Elf' }]);
    const result = await findMetatypeTemplate(['Elf'], {
      items: [],
      packs: [actorPack, pack],
    });
    expect(result).toBeNull();
  });

  it('ignores packs from other modules', async () => {
    const modulePack = makePack(
      [{ _id: 'm1', type: 'Metatype', name: 'Elf' }],
      'module',
      'some-module'
    );
    const result = await findMetatypeTemplate(['Elf'], {
      items: [],
      packs: [modulePack],
    });
    expect(result).toBeNull();
  });

  it('prefers world packs over the system pack', async () => {
    const systemPack = makePack([{ _id: 's1', type: 'Metatype', name: 'Elf' }]);
    const worldPack = makePack(
      [{ _id: 'w1', type: 'Metatype', name: 'Elf' }],
      'world',
      'my-world'
    );
    const result = await findMetatypeTemplate(['Elf'], {
      items: [],
      packs: [systemPack, worldPack],
    });
    expect(result._id).toBe('w1');
  });

  it('ignores packs without metadata and other systems', async () => {
    const bare = {
      ...makePack([{ _id: 'b1', type: 'Metatype', name: 'Elf' }]),
    };
    delete bare.metadata;
    const otherSystem = makePack(
      [{ _id: 'o1', type: 'Metatype', name: 'Elf' }],
      'system',
      'other-system'
    );
    const result = await findMetatypeTemplate(['Elf'], {
      items: [],
      packs: [bare, otherSystem],
    });
    expect(result).toBeNull();
  });

  describe('default sources', () => {
    afterEach(() => {
      delete game.items;
      delete game.packs;
    });

    it('reads world items and packs from game', async () => {
      game.items = [elfTemplate];
      expect(await findMetatypeTemplate(['Elf'])).toBe(elfTemplate);
      game.items = undefined;
      game.packs = [makePack([{ _id: 'p1', type: 'Metatype', name: 'Elf' }])];
      expect((await findMetatypeTemplate(['Elf']))._id).toBe('p1');
    });

    it('finds nothing when game has no items or packs', async () => {
      expect(await findMetatypeTemplate(['Elf'])).toBeNull();
    });
  });
});
