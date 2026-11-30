import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { rewriteWorldSystemData } from '../../src/models/shared/legacy-system-data-migration.js';

const RAW_WRITE = { diff: false, render: false };

/**
 * @param {string} id
 * @param {string} type
 * @param {object} system
 * @param {object[]} [items]
 * @returns {object}
 */
function makeDocument(id, type, system, items = []) {
  return {
    id,
    type,
    _source: { system },
    items: { contents: items },
    updateEmbeddedDocuments: vi.fn(async () => []),
  };
}

/**
 * @param {object} overrides
 * @returns {object}
 */
function makePack(overrides) {
  return {
    collection: 'world.stuff',
    locked: false,
    metadata: { packageType: 'world', type: 'Item' },
    getDocuments: vi.fn(async () => []),
    ...overrides,
  };
}

beforeEach(() => {
  globalThis.CONFIG = {
    Actor: { documentClass: { updateDocuments: vi.fn(async () => []) } },
    Item: { documentClass: { updateDocuments: vi.fn(async () => []) } },
  };
  globalThis.game.actors = { contents: [] };
  globalThis.game.items = { contents: [] };
  globalThis.game.packs = [];
});

afterEach(() => {
  delete globalThis.CONFIG;
  delete globalThis.game.actors;
  delete globalThis.game.items;
  delete globalThis.game.packs;
});

describe('rewriteWorldSystemData', () => {
  it('writes world actors without diffing and without re-rendering', async () => {
    const system = { magic: { tradition: 'SHAMANIC' } };
    game.actors.contents = [makeDocument('a1', 'character', system)];

    expect(await rewriteWorldSystemData()).toBe(1);
    expect(CONFIG.Actor.documentClass.updateDocuments).toHaveBeenCalledWith(
      [{ _id: 'a1', system }],
      RAW_WRITE
    );
  });

  it('writes the items an actor owns through the actor', async () => {
    const system = { mode: 'SEMI_AUTOMATIC' };
    const weapon = makeDocument('w1', 'Ranged Weapon', system);
    const actor = makeDocument('a1', 'vehicle', {}, [weapon]);
    game.actors.contents = [actor];

    expect(await rewriteWorldSystemData()).toBe(1);
    expect(actor.updateEmbeddedDocuments).toHaveBeenCalledWith(
      'Item',
      [{ _id: 'w1', system }],
      RAW_WRITE
    );
    expect(CONFIG.Actor.documentClass.updateDocuments).not.toHaveBeenCalled();
  });

  it('writes world items', async () => {
    const system = { grade: 'ALPHA' };
    game.items.contents = [makeDocument('i1', 'Implant', system)];

    expect(await rewriteWorldSystemData()).toBe(1);
    expect(CONFIG.Item.documentClass.updateDocuments).toHaveBeenCalledWith(
      [{ _id: 'i1', system }],
      RAW_WRITE
    );
  });

  it('writes world items into the world even after Foundry filled in an actor operation', async () => {
    const weapon = makeDocument('w1', 'Ranged Weapon', { mode: 'SA' });
    const actor = makeDocument('a1', 'character', {}, [weapon]);
    actor.updateEmbeddedDocuments.mockImplementation(
      async (_name, _updates, operation) => {
        operation.parent = actor;
        operation.modifiedTime = 1;
      }
    );
    const otherActor = makeDocument('a2', 'vehicle', {}, [
      makeDocument('w2', 'Ranged Weapon', { mode: 'SA' }),
    ]);
    game.actors.contents = [actor, otherActor];
    game.items.contents = [makeDocument('i1', 'Implant', { grade: 'ALPHA' })];
    game.packs = [
      makePack({
        getDocuments: async () => [makeDocument('s1', 'Spell', {})],
      }),
    ];

    await rewriteWorldSystemData();

    const [[, itemOperation], [, packOperation]] =
      CONFIG.Item.documentClass.updateDocuments.mock.calls;
    expect(itemOperation).toEqual(RAW_WRITE);
    expect(packOperation).toEqual({ ...RAW_WRITE, pack: 'world.stuff' });
    expect(otherActor.updateEmbeddedDocuments).toHaveBeenCalledWith(
      'Item',
      expect.any(Array),
      RAW_WRITE
    );
  });

  it('writes documents inside world compendia, owned items included', async () => {
    const spell = makeDocument('s1', 'Spell', { range: 'LOS' });
    const packActor = makeDocument('a1', 'npc', {}, [spell]);
    game.packs = [
      makePack({
        collection: 'world.npcs',
        metadata: { packageType: 'world', type: 'Actor' },
        getDocuments: async () => [packActor],
      }),
    ];

    expect(await rewriteWorldSystemData()).toBe(2);
    expect(CONFIG.Actor.documentClass.updateDocuments).toHaveBeenCalledWith(
      [{ _id: 'a1', system: {} }],
      { ...RAW_WRITE, pack: 'world.npcs' }
    );
    expect(packActor.updateEmbeddedDocuments).toHaveBeenCalledWith(
      'Item',
      [{ _id: 's1', system: { range: 'LOS' } }],
      RAW_WRITE
    );
  });

  it.each([
    ['locked compendia', { locked: true }],
    ['system compendia', { metadata: { packageType: 'system', type: 'Item' } }],
    [
      'other document types',
      { metadata: { packageType: 'world', type: 'Scene' } },
    ],
  ])('leaves %s alone', async (_label, overrides) => {
    const pack = makePack(overrides);
    game.packs = [pack];

    await rewriteWorldSystemData();

    expect(pack.getDocuments).not.toHaveBeenCalled();
  });

  it('writes nothing when the world has no actor or item collection', async () => {
    delete game.actors;
    delete game.items;

    expect(await rewriteWorldSystemData()).toBe(0);
    expect(CONFIG.Actor.documentClass.updateDocuments).not.toHaveBeenCalled();
    expect(CONFIG.Item.documentClass.updateDocuments).not.toHaveBeenCalled();
  });

  it('writes an actor that has no item collection', async () => {
    const actor = makeDocument('a1', 'character', {});
    delete actor.items;
    game.actors.contents = [actor];

    expect(await rewriteWorldSystemData()).toBe(1);
    expect(actor.updateEmbeddedDocuments).not.toHaveBeenCalled();
  });

  it('writes nothing when the world holds no affected types', async () => {
    const actor = makeDocument('a1', 'spirit', {}, [
      makeDocument('g1', 'Gear', {}),
    ]);
    game.actors.contents = [actor];

    expect(await rewriteWorldSystemData()).toBe(0);
    expect(CONFIG.Actor.documentClass.updateDocuments).not.toHaveBeenCalled();
    expect(actor.updateEmbeddedDocuments).not.toHaveBeenCalled();
  });
});
