import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { resetWorldEssenceBase } from '../../src/models/actor/essence-base-migration.js';

const QUIET_WRITE = { render: false };

/**
 * @param {string} id
 * @param {string} type
 * @param {number} [essence]
 * @param {{ cyber?: number, bio?: number }} [loss]
 * @returns {object}
 */
function makeActor(id, type, essence, { cyber = 2, bio = 0 } = {}) {
  const sheetStats = essence === undefined ? {} : { ESSENCE: essence };
  return {
    id,
    type,
    _source: { system: { sheetStats } },
    system: {
      derivedStats: { essenceLossCyber: cyber, essenceLossBio: bio },
    },
  };
}

/**
 * @param {object} overrides
 * @returns {object}
 */
function makePack(overrides) {
  return {
    collection: 'world.runners',
    locked: false,
    metadata: { packageType: 'world', type: 'Actor' },
    getDocuments: vi.fn(async () => []),
    ...overrides,
  };
}

const updateDocuments = () => CONFIG.Actor.documentClass.updateDocuments;

beforeEach(() => {
  globalThis.CONFIG = {
    Actor: { documentClass: { updateDocuments: vi.fn(async () => []) } },
  };
  globalThis.game.actors = { contents: [] };
  globalThis.game.packs = [];
});

afterEach(() => {
  delete globalThis.CONFIG;
  delete globalThis.game.actors;
  delete globalThis.game.packs;
});

describe('resetWorldEssenceBase', () => {
  it.each([
    ['character', 0],
    ['character', 4],
    ['npc', 2.5],
  ])('resets a drifted %s base essence of %s to 6', async (type, essence) => {
    game.actors.contents = [makeActor('a1', type, essence)];

    expect(await resetWorldEssenceBase()).toBe(1);
    expect(updateDocuments()).toHaveBeenCalledWith(
      [{ _id: 'a1', 'system.sheetStats.ESSENCE': 6 }],
      QUIET_WRITE
    );
  });

  it('resets a drifted base essence that only bioware reduces', async () => {
    game.actors.contents = [
      makeActor('a1', 'character', 4, { cyber: 0, bio: 1 }),
    ];

    expect(await resetWorldEssenceBase()).toBe(1);
  });

  it.each([
    [
      'an npc without implants',
      makeActor('a1', 'npc', 3, { cyber: 0, bio: 0 }),
    ],
    [
      'a character without implants',
      makeActor('a1', 'character', 5, { cyber: 0, bio: 0 }),
    ],
    ['an intact base essence', makeActor('a1', 'character', 6)],
    ['a base essence above 6', makeActor('a1', 'character', 7)],
    ['a missing base essence', makeActor('a1', 'character')],
    ['a spirit', makeActor('a1', 'spirit', 3)],
    ['a sprite', makeActor('a1', 'sprite', 0)],
    ['a vehicle', makeActor('a1', 'vehicle', 0)],
  ])('leaves %s alone', async (_label, actor) => {
    game.actors.contents = [actor];

    expect(await resetWorldEssenceBase()).toBe(0);
    expect(updateDocuments()).not.toHaveBeenCalled();
  });

  it('resets only the drifted actors of a world', async () => {
    game.actors.contents = [
      makeActor('a1', 'character', 0),
      makeActor('a2', 'character', 6),
      makeActor('a3', 'npc', 4),
    ];

    expect(await resetWorldEssenceBase()).toBe(2);
    expect(updateDocuments()).toHaveBeenCalledWith(
      [
        { _id: 'a1', 'system.sheetStats.ESSENCE': 6 },
        { _id: 'a3', 'system.sheetStats.ESSENCE': 6 },
      ],
      QUIET_WRITE
    );
  });

  it('resets the actors of an unlocked world pack inside that pack', async () => {
    const pack = makePack({
      getDocuments: vi.fn(async () => [makeActor('p1', 'character', 2)]),
    });
    game.packs = [pack];

    expect(await resetWorldEssenceBase()).toBe(1);
    expect(updateDocuments()).toHaveBeenCalledWith(
      [{ _id: 'p1', 'system.sheetStats.ESSENCE': 6 }],
      { ...QUIET_WRITE, pack: 'world.runners' }
    );
  });

  it.each([
    ['locked world packs', { locked: true }],
    ['item packs', { metadata: { packageType: 'world', type: 'Item' } }],
    ['system packs', { metadata: { packageType: 'system', type: 'Actor' } }],
  ])('skips %s', async (_label, overrides) => {
    const pack = makePack({
      getDocuments: vi.fn(async () => [makeActor('p1', 'character', 0)]),
      ...overrides,
    });
    game.packs = [pack];

    expect(await resetWorldEssenceBase()).toBe(0);
    expect(pack.getDocuments).not.toHaveBeenCalled();
  });
});
