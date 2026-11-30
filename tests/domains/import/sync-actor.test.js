import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('@documents/actor-skill-seed.js', () => ({
  buildCompendiumSkillData: vi.fn(async () => []),
}));

vi.mock('@domains/import/dialogs/reimport-dialogs.js', () => ({
  askKeepRemovedConnections: vi.fn(async () => []),
  askKeepDescriptionFields: vi.fn(async () => []),
  askKeepRemovedLinkedActors: vi.fn(async () => []),
  askAdoptUnflaggedLinkedActors: vi.fn(async () => []),
}));

import { buildCompendiumSkillData } from '@documents/actor-skill-seed.js';
import {
  askAdoptUnflaggedLinkedActors,
  askKeepDescriptionFields,
  askKeepRemovedConnections,
  askKeepRemovedLinkedActors,
} from '@domains/import/dialogs/reimport-dialogs.js';
import { syncActor } from '@domains/import/sync-actor.js';
import { ImportValidationError } from '@domains/import/import-validation-error.js';
import { SYSTEM_ID } from '@utils/game/system-id.js';
import { IMPORT_FORMAT_VERSION } from '@models/import/import-item.model.js';

const MODULE = 'test-importer';

const character = (overrides = {}) => ({
  actorType: 'character',
  name: 'Test Runner',
  description: { bio: 'Testbio', notes: 'Testnotiz' },
  ...overrides,
});
const pistol = {
  itemType: 'weapon',
  kind: 'ranged',
  name: 'Testblaster',
  key: 'pistol-guid',
};
const sight = {
  itemType: 'weaponMod',
  name: 'Testvisier',
  key: 'sight-guid',
  attachedTo: 'pistol-guid',
};

/** @type {string[]} */
let log;
let nextId;

/**
 * @param {object} data
 * @returns {object}
 */
function embeddedItem(data) {
  return {
    effects: { contents: [] },
    ...data,
    id: data.id ?? `item${++nextId}`,
    system: data.system ?? {},
  };
}

/**
 * @param {object} [data]
 * @returns {object}
 */
function existingActor(data = {}) {
  const contents = (data.items ?? []).map(embeddedItem);
  const actor = {
    type: 'character',
    name: 'Old Name',
    system: {
      connections: {},
      descriptionAndNotes: { bio: 'Testbio', notes: 'Testnotiz' },
    },
    flags: {},
    ...data,
    items: {
      contents,
      get: (id) => contents.find((item) => item.id === id),
    },
    getFlag: vi.fn(() => undefined),
    update: vi.fn(async () => {
      log.push('update');
    }),
    deleteEmbeddedDocuments: vi.fn(async (_name, ids) => {
      log.push('delete');
      return ids;
    }),
    updateEmbeddedDocuments: vi.fn(async (_name, updates) => {
      log.push('updateItems');
      return updates;
    }),
    createEmbeddedDocuments: vi.fn(async (_name, items) => {
      log.push('create');
      const created = items.map((item) => embeddedItem(item));
      contents.push(...created);
      return created;
    }),
  };
  return actor;
}

beforeEach(() => {
  vi.clearAllMocks();
  log = [];
  nextId = 0;
  vi.mocked(buildCompendiumSkillData).mockResolvedValue([]);
  vi.mocked(askKeepRemovedConnections).mockResolvedValue([]);
  vi.mocked(askKeepDescriptionFields).mockResolvedValue([]);
  vi.mocked(askKeepRemovedLinkedActors).mockResolvedValue([]);
  vi.mocked(askAdoptUnflaggedLinkedActors).mockResolvedValue([]);
  globalThis.foundry.data.operators ??= {};
  globalThis.foundry.data.operators.ForcedReplacement ??= {
    create: (value) => ({ forcedReplacement: value }),
  };
  Object.assign(globalThis.game, { items: [], packs: [], actors: [] });
  globalThis.Actor = {
    create: vi.fn(async (data) => data),
    updateDocuments: vi.fn(async () => []),
    deleteDocuments: vi.fn(async () => []),
  };
});

afterEach(() => {
  vi.restoreAllMocks();
  delete globalThis.Actor;
});

describe('syncActor', () => {
  it('needs the id of the importing module', async () => {
    await expect(syncActor(existingActor(), character(), {})).rejects.toThrow(
      new TypeError('options.module must be the id of the importing module')
    );
  });

  it('rejects an actor of another type', async () => {
    const actor = existingActor({ type: 'npc' });

    await expect(
      syncActor(actor, character(), { module: MODULE })
    ).rejects.toThrow(
      new TypeError('syncActor needs an actor of type "character", got "npc"')
    );
    expect(actor.update).not.toHaveBeenCalled();
  });

  it('throws on invalid actor data and leaves the actor alone', async () => {
    const actor = existingActor();

    await expect(
      syncActor(actor, character({ name: '' }), { module: MODULE })
    ).rejects.toThrow(ImportValidationError);
    expect(actor.update).not.toHaveBeenCalled();
  });

  it('updates the actor and records the importing module', async () => {
    const actor = existingActor({
      flags: { [SYSTEM_ID]: { importedBy: { module: 'other-importer' } } },
    });

    const result = await syncActor(actor, character(), { module: MODULE });

    expect(result).toEqual({ actor, problems: [], cancelled: false });
    const [update] = actor.update.mock.calls[0];
    expect(update.name).toBe('Test Runner');
    expect(update.flags[SYSTEM_ID].importedBy).toEqual({
      module: MODULE,
      formatVersion: IMPORT_FORMAT_VERSION,
    });
  });

  it.each([
    [
      'replaces the image with the imported one',
      'data:image/png;base64,AA',
      {
        img: 'data:image/png;base64,AA',
      },
    ],
    ['keeps the image without an imported one', undefined, {}],
  ])('%s', async (_label, image, expected) => {
    const actor = existingActor({ img: 'old.webp' });

    await syncActor(actor, character({ image }), { module: MODULE });

    const [update] = actor.update.mock.calls[0];
    expect(update).toMatchObject(expected);
    if (!image) expect(update).not.toHaveProperty('img');
  });

  it('updates the metatype from a matching world template', async () => {
    game.items = [
      { type: 'Metatype', name: 'Testtyp', system: { powers: ['Testkraft'] } },
    ];
    const actor = existingActor({
      items: [
        {
          id: 'metatype',
          name: 'Testtyp',
          type: 'Metatype',
          system: { powers: [] },
          flags: {
            [SYSTEM_ID]: { importedBy: { key: 'Metatype::Testtyp#0' } },
          },
        },
      ],
    });

    await syncActor(
      actor,
      character({ items: [{ itemType: 'metatype', name: 'Testtyp' }] }),
      { module: MODULE }
    );

    const [, updates] = actor.updateEmbeddedDocuments.mock.calls[0];
    expect(updates).toEqual([
      expect.objectContaining({
        _id: 'metatype',
        system: expect.objectContaining({ powers: ['Testkraft'] }),
      }),
    ]);
  });

  it('writes nothing when the contact dialog is closed', async () => {
    vi.mocked(askKeepRemovedConnections).mockResolvedValueOnce(null);
    const actor = existingActor();

    const result = await syncActor(actor, character({ items: [pistol] }), {
      module: MODULE,
    });

    expect(result).toEqual({ actor, problems: [], cancelled: true });
    expect(askKeepDescriptionFields).not.toHaveBeenCalled();
    expect(log).toEqual([]);
  });

  it('writes nothing when the description dialog is closed', async () => {
    vi.mocked(askKeepDescriptionFields).mockResolvedValueOnce(null);
    const actor = existingActor();

    const result = await syncActor(actor, character({ items: [pistol] }), {
      module: MODULE,
    });

    expect(result.cancelled).toBe(true);
    expect(log).toEqual([]);
  });

  it('lets a failed actor update reject and leaves the items alone', async () => {
    const actor = existingActor();
    actor.update.mockRejectedValueOnce(new Error('kaputt'));

    await expect(
      syncActor(actor, character({ items: [pistol] }), { module: MODULE })
    ).rejects.toThrow('kaputt');
    expect(actor.createEmbeddedDocuments).not.toHaveBeenCalled();
  });

  it('deletes, updates and syncs effects before it creates new items', async () => {
    const actor = existingActor({
      items: [
        {
          name: 'Alter Blaster',
          type: 'Ranged Weapon',
          flags: { [SYSTEM_ID]: { importedBy: { key: 'old-guid' } } },
        },
        {
          name: 'Testblaster',
          type: 'Ranged Weapon',
          flags: { [SYSTEM_ID]: { importedBy: { key: 'pistol-guid' } } },
        },
      ],
    });

    await syncActor(
      actor,
      character({ items: [pistol, { ...sight, attachedTo: undefined }] }),
      { module: MODULE }
    );

    expect(log).toEqual(['update', 'delete', 'updateItems', 'create']);
    expect(actor.deleteEmbeddedDocuments).toHaveBeenCalledWith(
      'Item',
      ['item1'],
      { keepImplantOptions: true }
    );
  });

  it('reports invalid items and keeps their earlier import', async () => {
    const actor = existingActor({
      items: [
        {
          name: 'Testblaster',
          type: 'Ranged Weapon',
          flags: { [SYSTEM_ID]: { importedBy: { key: 'pistol-guid' } } },
        },
      ],
    });

    const { problems } = await syncActor(
      actor,
      character({ items: [{ ...pistol, kind: 'laser' }] }),
      { module: MODULE }
    );

    expect(problems).toEqual([
      expect.objectContaining({
        kind: 'invalidItem',
        name: 'Testblaster',
        key: 'pistol-guid',
      }),
    ]);
    expect(actor.deleteEmbeddedDocuments).not.toHaveBeenCalled();
  });

  it.each([
    ['delete', 'deleteEmbeddedDocuments'],
    ['update', 'updateEmbeddedDocuments'],
    ['create', 'createEmbeddedDocuments'],
  ])(
    'reports a failed %s step and goes on with the next one',
    async (step, method) => {
      const actor = existingActor({
        items: [
          {
            name: 'Alter Blaster',
            type: 'Ranged Weapon',
            flags: { [SYSTEM_ID]: { importedBy: { key: 'old-guid' } } },
          },
          {
            name: 'Testblaster',
            type: 'Ranged Weapon',
            flags: { [SYSTEM_ID]: { importedBy: { key: 'pistol-guid' } } },
          },
        ],
      });
      actor[method].mockRejectedValueOnce(new Error('kaputt'));

      const { problems } = await syncActor(
        actor,
        character({ items: [pistol, { ...sight, attachedTo: undefined }] }),
        { module: MODULE }
      );

      expect(problems).toEqual([
        { kind: 'syncFailed', step, message: 'kaputt' },
      ]);
      expect(actor.createEmbeddedDocuments).toHaveBeenCalled();
    }
  );

  it('reports failed effect syncs and still creates new items', async () => {
    const effectItem = {
      name: 'Testvorteil',
      type: 'Quality',
      flags: { [SYSTEM_ID]: { importedBy: { key: 'quality-guid' } } },
      effects: { contents: [] },
      createEmbeddedDocuments: vi.fn(async () => {
        throw new Error('kaputt');
      }),
    };
    const actor = existingActor({ items: [effectItem] });

    const { problems } = await syncActor(
      actor,
      character({
        items: [
          pistol,
          {
            itemType: 'quality',
            name: 'Testvorteil',
            key: 'quality-guid',
            modifiers: [{ target: 'attributeMaximum', key: 'BODY', value: 1 }],
          },
        ],
      }),
      { module: MODULE }
    );

    expect(problems).toEqual([
      { kind: 'syncFailed', step: 'effects', message: 'kaputt' },
    ]);
    expect(actor.createEmbeddedDocuments).toHaveBeenCalled();
  });

  it('leaves skills to the skill sync even if they carry an import key', async () => {
    const actor = existingActor({
      items: [
        {
          name: 'Testfertigkeit',
          type: 'Skill',
          system: { type: 'active', rating: 3 },
          flags: {
            [SYSTEM_ID]: { importedBy: { key: 'Skill::Testfertigkeit#0' } },
          },
        },
      ],
    });

    await syncActor(actor, character(), { module: MODULE });

    expect(actor.deleteEmbeddedDocuments).not.toHaveBeenCalled();
  });

  it('leaves linked actors alone when the import has no linkedActors', async () => {
    const actor = { ...existingActor(), uuid: 'Actor.runner' };
    game.actors = [
      {
        id: 'a1',
        name: 'Testgeist',
        type: 'spirit',
        system: { ownerUuid: 'Actor.runner' },
        flags: { [SYSTEM_ID]: { importedBy: { key: 'spirit-guid' } } },
      },
    ];

    await syncActor(actor, character(), { module: MODULE });

    expect(Actor.deleteDocuments).not.toHaveBeenCalled();
  });

  it('removes imported linked actors missing from an empty list', async () => {
    const actor = { ...existingActor(), uuid: 'Actor.runner' };
    game.actors = [
      {
        id: 'a1',
        name: 'Testgeist',
        type: 'spirit',
        system: { ownerUuid: 'Actor.runner' },
        flags: { [SYSTEM_ID]: { importedBy: { key: 'spirit-guid' } } },
      },
    ];

    await syncActor(actor, character({ linkedActors: [] }), { module: MODULE });

    expect(askKeepRemovedLinkedActors).toHaveBeenCalledWith([game.actors[0]]);
    expect(Actor.deleteDocuments).toHaveBeenCalledWith(['a1']);
  });

  it('writes nothing when the linked actor dialog is closed', async () => {
    vi.mocked(askKeepRemovedLinkedActors).mockResolvedValueOnce(null);
    const actor = { ...existingActor(), uuid: 'Actor.runner' };

    const result = await syncActor(
      actor,
      character({ items: [pistol], linkedActors: [] }),
      { module: MODULE }
    );

    expect(result.cancelled).toBe(true);
    expect(log).toEqual([]);
    expect(Actor.deleteDocuments).not.toHaveBeenCalled();
  });

  it('does not ask about linked actors without a linkedActors field', async () => {
    await syncActor(existingActor(), character(), { module: MODULE });

    expect(askKeepRemovedLinkedActors).toHaveBeenCalledWith([]);
  });

  it.each([
    [['a1'], 'updates', 0],
    [[], 'creates anew', 1],
  ])(
    'asks about an unflagged linked actor with the same name and %s it',
    async (adoptIds, _label, created) => {
      vi.mocked(askAdoptUnflaggedLinkedActors).mockResolvedValueOnce(adoptIds);
      const actor = { ...existingActor(), uuid: 'Actor.runner' };
      const legacy = {
        id: 'a1',
        name: 'Testdrohne',
        type: 'vehicle',
        system: { riggerUuid: 'Actor.runner' },
        flags: {},
        items: { contents: [] },
        update: vi.fn(async () => {}),
      };
      game.actors = [legacy];

      await syncActor(
        actor,
        character({
          linkedActors: [{ actorType: 'vehicle', name: 'Testdrohne' }],
        }),
        { module: MODULE }
      );

      expect(askAdoptUnflaggedLinkedActors).toHaveBeenCalledWith([legacy]);
      expect(legacy.update).toHaveBeenCalledTimes(1 - created);
      expect(Actor.create).toHaveBeenCalledTimes(created);
    }
  );

  it('writes nothing when the adopt dialog is closed', async () => {
    vi.mocked(askAdoptUnflaggedLinkedActors).mockResolvedValueOnce(null);
    const actor = { ...existingActor(), uuid: 'Actor.runner' };

    const result = await syncActor(
      actor,
      character({ items: [pistol], linkedActors: [] }),
      { module: MODULE }
    );

    expect(result.cancelled).toBe(true);
    expect(log).toEqual([]);
  });

  it('creates linked actors that are new in the import', async () => {
    const actor = { ...existingActor(), uuid: 'Actor.runner' };

    const { problems } = await syncActor(
      actor,
      character({
        linkedActors: [{ actorType: 'vehicle', name: 'Testdrohne' }],
      }),
      { module: MODULE }
    );

    expect(problems).toEqual([]);
    const [[drone]] = Actor.create.mock.calls;
    expect(drone.system.riggerUuid).toBe('Actor.runner');
  });

  it('installs mods on new items only once they exist', async () => {
    const actor = existingActor();

    const { problems } = await syncActor(
      actor,
      character({ items: [pistol, sight] }),
      { module: MODULE }
    );

    expect(problems).toEqual([]);
    expect(log).toEqual(['update', 'create', 'updateItems']);
  });
});
