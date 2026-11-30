import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { buildLinkedActors } from '@domains/import/linked-actors.js';
import {
  applyLinkedSync,
  planLinkedSync,
  withAdopted,
} from '@domains/import/linked-actor-sync.js';
import { SYSTEM_ID } from '@utils/game/system-id.js';

const MODULE = 'test-importer';
const owner = { id: 'runner', uuid: 'Actor.runner' };

const spirit = (extra = {}) => ({
  actorType: 'spirit',
  name: 'Testgeist',
  spiritType: 'Testelementar',
  force: 5,
  services: 4,
  bound: true,
  notes: 'Importnotiz',
  ...extra,
});
const drone = (extra = {}) => ({
  actorType: 'vehicle',
  name: 'Testdrohne',
  key: 'drone-guid',
  body: 4,
  armor: 2,
  ...extra,
});

const keyed = (key) => ({ [SYSTEM_ID]: { importedBy: { key } } });

let nextId;

/**
 * @param {object} data
 * @returns {object}
 */
function worldActor(data) {
  const contents = (data.items ?? []).map((item) => ({
    id: `item${++nextId}`,
    system: {},
    ...item,
  }));
  return {
    system: {},
    flags: {},
    ...data,
    items: { contents },
    update: vi.fn(async () => {}),
    deleteEmbeddedDocuments: vi.fn(async () => []),
    updateEmbeddedDocuments: vi.fn(async () => []),
    createEmbeddedDocuments: vi.fn(async () => []),
  };
}

/**
 * @param {object} data
 * @returns {object}
 */
const ownSpirit = (data = {}) =>
  worldActor({
    id: 's1',
    name: 'Alter Name',
    type: 'spirit',
    system: {
      ownerUuid: 'Actor.runner',
      spiritType: 'Testelementar',
      services: 1,
      bound: false,
    },
    flags: keyed('spirit-guid'),
    ...data,
  });

/**
 * @param {object[]} entries
 * @returns {Promise<object[]>}
 */
async function prepared(entries) {
  const { linked } = await buildLinkedActors(entries, { module: MODULE });
  return linked;
}

beforeEach(() => {
  nextId = 0;
  globalThis.game.items = [];
  globalThis.game.settings = { get: () => '' };
  globalThis.game.packs = { get: () => undefined };
  globalThis.game.users = [];
  globalThis.game.actors = [];
  globalThis.foundry.data.operators ??= {};
  globalThis.foundry.data.operators.ForcedDeletion ??= class ForcedDeletion {};
  globalThis.Actor = {
    create: vi.fn(async (data) => ({ ...data, update: vi.fn() })),
    updateDocuments: vi.fn(async () => []),
    deleteDocuments: vi.fn(async () => []),
  };
});

afterEach(() => {
  vi.restoreAllMocks();
  delete globalThis.Actor;
});

describe('planLinkedSync', () => {
  it('matches earlier imports by key, then by type and name, and only removes earlier imports', async () => {
    const byKey = ownSpirit();
    const byName = worldActor({
      id: 'v1',
      name: 'Testdrohne',
      type: 'vehicle',
      system: { riggerUuid: 'Actor.runner' },
      flags: keyed('stale-key'),
    });
    const dropped = worldActor({
      id: 'v2',
      name: 'Alte Drohne',
      type: 'vehicle',
      system: { riggerUuid: 'Actor.runner' },
      flags: keyed('gone-guid'),
    });
    const handMade = worldActor({
      id: 'v3',
      name: 'Eigenbau',
      type: 'vehicle',
      system: { riggerUuid: 'Actor.runner' },
    });
    const foreign = worldActor({
      id: 'x1',
      name: 'Testgeist',
      type: 'spirit',
      system: { ownerUuid: 'Actor.other' },
      flags: keyed('gone2'),
    });
    game.actors = [byKey, byName, dropped, handMade, foreign];
    const linked = await prepared([
      spirit({ key: 'spirit-guid' }),
      drone({ key: '' }),
      spirit({ name: 'Neuer Geist', key: 'new-guid' }),
    ]);

    const plan = planLinkedSync(owner, linked);

    expect(plan.matched).toEqual([
      [byKey, linked[0]],
      [byName, linked[1]],
    ]);
    expect(plan.toCreate).toEqual([linked[2]]);
    expect(plan.toRemove).toEqual([dropped]);
  });

  it('offers unflagged linked actors with the same name for adoption instead of matching them', async () => {
    const unflagged = worldActor({
      id: 's9',
      name: 'Testgeist',
      type: 'spirit',
      system: { ownerUuid: 'Actor.runner' },
    });
    const otherName = worldActor({
      id: 's8',
      name: 'Eigener Geist',
      type: 'spirit',
      system: { ownerUuid: 'Actor.runner' },
    });
    game.actors = [unflagged, otherName];
    const linked = await prepared([spirit(), drone()]);

    const plan = planLinkedSync(owner, linked);

    expect(plan.matched).toEqual([]);
    expect(plan.unflagged).toEqual([[unflagged, linked[0]]]);
    expect(plan.toCreate).toEqual(linked);
    expect(plan.toRemove).toEqual([]);
  });

  it('only counts actors linked through the owner field of their type', async () => {
    const strayDrone = worldActor({
      id: 'v1',
      name: 'Testdrohne',
      type: 'vehicle',
      system: { ownerUuid: 'Actor.runner' },
      flags: keyed('drone-guid'),
    });
    const straySpirit = ownSpirit({
      system: { riggerUuid: 'Actor.runner' },
    });
    game.actors = [strayDrone, straySpirit];
    const linked = await prepared([spirit({ key: 'spirit-guid' }), drone()]);

    const plan = planLinkedSync(owner, linked);

    expect(plan.matched).toEqual([]);
    expect(plan.toCreate).toEqual(linked);
    expect(plan.toRemove).toEqual([]);
  });

  it('prefers an earlier import over an unflagged actor with the same name', async () => {
    const imported = ownSpirit({ name: 'Testgeist', flags: keyed('old') });
    const unflagged = worldActor({
      id: 's9',
      name: 'Testgeist',
      type: 'spirit',
      system: { ownerUuid: 'Actor.runner' },
    });
    game.actors = [unflagged, imported];
    const linked = await prepared([spirit({ key: 'spirit-guid' })]);

    const plan = planLinkedSync(owner, linked);

    expect(plan.matched).toEqual([[imported, linked[0]]]);
    expect(plan.unflagged).toEqual([]);
  });
});

describe('withAdopted', () => {
  it('matches adopted unflagged actors and creates the rejected entries anew in source order', async () => {
    const adopted = worldActor({ id: 's1', name: 'Testgeist', type: 'spirit' });
    const rejected = worldActor({
      id: 's2',
      name: 'Testgeist',
      type: 'spirit',
    });
    const [a, b, c] = await prepared([spirit(), spirit(), drone()]);
    const plan = {
      matched: [],
      toCreate: [a, b, c],
      toRemove: [],
      unflagged: [
        [adopted, a],
        [rejected, b],
      ],
    };

    expect(withAdopted(plan, ['s1'])).toEqual({
      matched: [[adopted, a]],
      toCreate: [b, c],
      toRemove: [],
      unflagged: [],
    });
  });
});

describe('applyLinkedSync', () => {
  it('updates values and name of a spirit but keeps its play state', async () => {
    const actor = ownSpirit();
    const [entry] = await prepared([spirit({ key: 'spirit-guid' })]);

    const problems = await applyLinkedSync(
      owner,
      { matched: [[actor, entry]], toCreate: [], toRemove: [] },
      []
    );

    expect(problems).toEqual([]);
    const [update] = actor.update.mock.calls[0];
    expect(update).toEqual({
      name: 'Testgeist',
      system: {
        force: 5,
        spiritType: 'Testelementar',
        sheetStats: expect.objectContaining({ BODY: 5 }),
      },
      flags: entry.data.flags,
    });
    expect(update.system.sheetStats).not.toHaveProperty('CURRENTEDGE');
  });

  it('replaces the image only with one from the import', async () => {
    game.items = [
      {
        type: 'CritterTemplate',
        name: 'Testelementar',
        img: 'vorlage.webp',
        system: {
          actorType: 'spirit',
          category: 'Testkategorie',
          attributes: {},
        },
      },
    ];
    const fromTemplate = ownSpirit();
    const fromImport = ownSpirit({ id: 's2' });
    const [templated, imaged] = await prepared([
      spirit({ key: 'spirit-guid' }),
      spirit({ key: 'spirit-guid', image: 'eigen.webp' }),
    ]);

    await applyLinkedSync(
      owner,
      {
        matched: [
          [fromTemplate, templated],
          [fromImport, imaged],
        ],
        toCreate: [],
        toRemove: [],
      },
      []
    );

    expect(fromTemplate.update.mock.calls[0][0]).not.toHaveProperty('img');
    expect(fromImport.update.mock.calls[0][0].img).toBe('eigen.webp');
  });

  it('leaves the items of a spirit alone', async () => {
    const actor = ownSpirit({
      items: [
        {
          id: 'p1',
          name: 'Testkraft',
          type: 'CritterPower',
          flags: keyed('power-guid'),
        },
      ],
    });
    const [entry] = await prepared([spirit({ key: 'spirit-guid' })]);

    await applyLinkedSync(
      owner,
      { matched: [[actor, entry]], toCreate: [], toRemove: [] },
      []
    );

    expect(actor.deleteEmbeddedDocuments).not.toHaveBeenCalled();
  });

  it('reports a spirit or sprite whose type changed', async () => {
    const fire = ownSpirit({
      system: { ownerUuid: 'Actor.runner', spiritType: 'Testfeuer' },
    });
    const air = ownSpirit({
      id: 's2',
      type: 'sprite',
      system: { ownerUuid: 'Actor.runner', spriteType: 'Testbote' },
    });
    const same = ownSpirit({
      id: 's3',
      system: { ownerUuid: 'Actor.runner', spiritType: 'Testelementar' },
    });
    const [toAir, sprite, unchanged] = await prepared([
      spirit({ spiritType: 'Testluft' }),
      { actorType: 'sprite', name: 'Testsprite', spriteType: 'Testkurier' },
      spirit(),
    ]);

    const problems = await applyLinkedSync(
      owner,
      {
        matched: [
          [fire, toAir],
          [air, sprite],
          [same, unchanged],
        ],
        toCreate: [],
        toRemove: [],
      },
      []
    );

    expect(problems).toEqual([
      {
        kind: 'critterTypeChanged',
        name: 'Testgeist',
        from: 'Testfeuer',
        to: 'Testluft',
      },
      {
        kind: 'critterTypeChanged',
        name: 'Testsprite',
        from: 'Testbote',
        to: 'Testkurier',
      },
    ]);
  });

  it('updates sprite rating and type', async () => {
    const actor = ownSpirit({ type: 'sprite' });
    const [entry] = await prepared([
      {
        actorType: 'sprite',
        name: 'Testsprite',
        spriteType: 'Testkurier',
        rating: 3,
        tasks: 2,
      },
    ]);

    await applyLinkedSync(
      owner,
      { matched: [[actor, entry]], toCreate: [], toRemove: [] },
      []
    );

    expect(actor.update.mock.calls[0][0].system).toEqual({
      rating: 3,
      spriteType: 'Testkurier',
      sheetStats: expect.objectContaining({ BODY: 3 }),
    });
  });

  it('updates the vehicle values and syncs its mods by key', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const actor = worldActor({
      id: 'v1',
      name: 'Testdrohne',
      type: 'vehicle',
      system: { riggerUuid: 'Actor.runner' },
      flags: keyed('drone-guid'),
      items: [
        {
          id: 'm1',
          name: 'Testreifen',
          type: 'Vehicle Mod',
          flags: keyed('tire-guid'),
        },
        {
          id: 'm2',
          name: 'Alter Mod',
          type: 'Vehicle Mod',
          flags: keyed('old-guid'),
        },
        {
          id: 'm3',
          name: 'Kaputter Mod',
          type: 'Vehicle Mod',
          flags: keyed('broken-guid'),
        },
        { id: 'm4', name: 'Eigenbau', type: 'Vehicle Mod' },
      ],
    });
    const [entry] = await prepared([
      drone({
        items: [
          { itemType: 'vehicleMod', name: 'Testreifen', key: 'tire-guid' },
          { itemType: 'vehicleMod', name: 'Neuer Mod', key: 'new-guid' },
          {
            itemType: 'vehicleMod',
            name: 'Kaputter Mod',
            key: 'broken-guid',
            slotCost: 'abc',
          },
        ],
      }),
    ]);

    const problems = await applyLinkedSync(
      owner,
      { matched: [[actor, entry]], toCreate: [], toRemove: [] },
      []
    );

    expect(actor.update.mock.calls[0][0].system).toEqual({
      vehicleType: '',
      body: 4,
      pilot: 1,
      response: 1,
      armor: 2,
      sensor: 1,
      handling: 3,
      speed: 3,
      accel: 2,
      cost: 0,
      availability: '',
    });
    expect(actor.deleteEmbeddedDocuments).toHaveBeenCalledWith('Item', ['m2']);
    const [[updatedType, updated]] = actor.updateEmbeddedDocuments.mock.calls;
    expect(updatedType).toBe('Item');
    expect(updated.map((u) => u._id)).toEqual(['m1']);
    const [[createdType, created]] = actor.createEmbeddedDocuments.mock.calls;
    expect(createdType).toBe('Item');
    expect(created.map((i) => i.name)).toEqual(['Neuer Mod']);
    expect(problems).toEqual([
      expect.objectContaining({
        kind: 'invalidItem',
        label: 'Testdrohne: Kaputter Mod',
      }),
    ]);
  });

  it('writes no empty item changes', async () => {
    const actor = worldActor({
      id: 'v1',
      name: 'Testdrohne',
      type: 'vehicle',
      system: { riggerUuid: 'Actor.runner' },
    });
    const [entry] = await prepared([drone()]);

    await applyLinkedSync(
      owner,
      { matched: [[actor, entry]], toCreate: [], toRemove: [] },
      []
    );

    expect(actor.deleteEmbeddedDocuments).not.toHaveBeenCalled();
    expect(actor.updateEmbeddedDocuments).not.toHaveBeenCalled();
    expect(actor.createEmbeddedDocuments).not.toHaveBeenCalled();
  });

  it('removes dropped imports and unlinks the ones the user keeps', async () => {
    const gone = ownSpirit({ id: 'gone' });
    const kept = ownSpirit({ id: 'kept' });

    await applyLinkedSync(
      owner,
      { matched: [], toCreate: [], toRemove: [gone, kept] },
      ['kept']
    );

    expect(Actor.deleteDocuments).toHaveBeenCalledWith(['gone']);
    const [[unlink]] = Actor.updateDocuments.mock.calls[0];
    expect(unlink._id).toBe('kept');
    expect(unlink[`flags.${SYSTEM_ID}.importedBy`]).toBeInstanceOf(
      foundry.data.operators.ForcedDeletion
    );
  });

  it('creates linked actors that are new', async () => {
    const [entry] = await prepared([drone()]);

    await applyLinkedSync(
      owner,
      { matched: [], toCreate: [entry], toRemove: [] },
      []
    );

    expect(Actor.create.mock.calls[0][0].system.riggerUuid).toBe(
      'Actor.runner'
    );
  });

  it('reports a linked actor that could not be updated and goes on', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const broken = ownSpirit();
    broken.update.mockRejectedValue(new Error('locked'));
    const fine = ownSpirit({ id: 's2' });
    const [first, second] = await prepared([
      spirit({ key: 'spirit-guid' }),
      spirit({ key: 'spirit-guid' }),
    ]);

    const problems = await applyLinkedSync(
      owner,
      {
        matched: [
          [broken, first],
          [fine, second],
        ],
        toCreate: [],
        toRemove: [],
      },
      []
    );

    expect(problems).toEqual([
      { kind: 'linkedActorFailed', name: 'Testgeist', message: 'locked' },
    ]);
    expect(fine.update).toHaveBeenCalled();
    expect(console.error).toHaveBeenCalled();
  });

  it('reports a failed removal and still updates the matches', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    Actor.deleteDocuments.mockRejectedValue(new Error('delete failed'));
    const actor = ownSpirit();
    const [entry] = await prepared([spirit({ key: 'spirit-guid' })]);

    const problems = await applyLinkedSync(
      owner,
      { matched: [[actor, entry]], toCreate: [], toRemove: [ownSpirit()] },
      []
    );

    expect(problems).toEqual([
      { kind: 'linkedStepFailed', message: 'delete failed' },
    ]);
    expect(actor.update).toHaveBeenCalled();
    expect(console.error).toHaveBeenCalled();
  });
});
