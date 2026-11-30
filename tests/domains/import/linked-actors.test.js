import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  buildLinkedActors,
  createLinkedActors,
} from '@domains/import/linked-actors.js';
import { SYSTEM_ID } from '@utils/game/system-id.js';
import { IMPORT_FORMAT_VERSION } from '@models/import/import-item.model.js';

const MODULE = 'test-importer';

const spirit = (extra = {}) => ({
  actorType: 'spirit',
  name: 'Testgeist',
  spiritType: 'Testelementar',
  force: 3,
  services: 2,
  ...extra,
});
const drone = (extra = {}) => ({
  actorType: 'vehicle',
  name: 'Testdrohne',
  ...extra,
});
const tire = { itemType: 'vehicleMod', name: 'Testreifen', key: 'tire-guid' };

const owner = { id: 'runner', uuid: 'Actor.runner' };

/**
 * @param {Record<string, any>} [system]
 * @returns {object}
 */
function critterTemplate(system = {}) {
  return {
    type: 'CritterTemplate',
    name: 'Testelementar',
    img: 'testelementar.webp',
    system: {
      actorType: 'spirit',
      category: 'Testkategorie',
      attributes: { body: { value: 0, formula: 'F' } },
      powers: ['Testkraft'],
      ...system,
    },
  };
}

/**
 * @param {object} data
 * @returns {object}
 */
function fakeActor(data) {
  return { ...data, update: vi.fn(async () => {}) };
}

/**
 * @param {object} entry
 * @returns {Promise<object>}
 */
async function prepared(entry) {
  const { linked } = await buildLinkedActors([entry], { module: MODULE });
  return linked[0];
}

beforeEach(() => {
  globalThis.game.items = [];
  globalThis.game.settings = { get: () => '' };
  globalThis.game.packs = { get: () => undefined };
  globalThis.game.users = [];
  globalThis.game.actors = [];
  globalThis.CONST = { DOCUMENT_OWNERSHIP_LEVELS: { OWNER: 3 } };
  globalThis.Actor = {
    create: vi.fn(async (data) => fakeActor(data)),
    updateDocuments: vi.fn(async () => []),
    deleteDocuments: vi.fn(async () => []),
  };
});

afterEach(() => {
  vi.restoreAllMocks();
  delete globalThis.Actor;
});

describe('buildLinkedActors', () => {
  it('keeps the import values of a spirit without template', async () => {
    const { data } = await prepared(spirit({ key: 'spirit-guid' }));

    expect(data).toMatchObject({
      name: 'Testgeist',
      type: 'spirit',
      items: [],
      system: { force: 3, spiritType: 'Testelementar', services: 2 },
      flags: {
        [SYSTEM_ID]: {
          importedBy: {
            module: MODULE,
            formatVersion: IMPORT_FORMAT_VERSION,
            key: 'spirit-guid',
          },
        },
      },
    });
    expect(data).not.toHaveProperty('img');
  });

  it('builds a spirit from a matching world template and keeps its own state', async () => {
    game.items = [critterTemplate()];

    const { data } = await prepared(
      spirit({ force: 5, bound: true, notes: 'Testnotiz' })
    );

    expect(data.img).toBe('testelementar.webp');
    expect(data.system).toMatchObject({
      force: 5,
      spiritType: 'Testkategorie',
      services: 2,
      bound: true,
      notes: 'Testnotiz',
    });
    expect(data.system.sheetStats.BODY).toBe(5);
    expect(data.items.map((item) => item.name)).toEqual(['Testkraft']);
  });

  it('prefers the imported image over the template image', async () => {
    game.items = [critterTemplate()];

    const { data } = await prepared(spirit({ image: 'eigen.webp' }));

    expect(data.img).toBe('eigen.webp');
  });

  it('builds a sprite from its template with rating and tasks', async () => {
    game.items = [
      critterTemplate({ actorType: 'sprite', complexForms: ['Testform'] }),
    ];

    const { data } = await prepared({
      actorType: 'sprite',
      name: 'Testsprite',
      spriteType: 'Testelementar',
      rating: 4,
      tasks: 1,
      registered: true,
      notes: 'Testnotiz',
    });

    expect(data.system).toMatchObject({
      rating: 4,
      tasks: 1,
      bound: true,
      notes: 'Testnotiz',
    });
    expect(data.system.sheetStats.BODY).toBe(4);
    expect(data.items.map((item) => item.name)).toContain('Testform');
  });

  it('builds without template when the lookup fails', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    game.packs = {
      get: () => {
        throw new Error('offline');
      },
    };
    game.settings = { get: () => 'world.spirits' };

    const { data } = await prepared(spirit());

    expect(data.system.spiritType).toBe('Testelementar');
    expect(console.warn).toHaveBeenCalled();
  });

  it('builds vehicle mods with keys and labels skipped ones with the vehicle', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    const entry = await prepared(
      drone({
        items: [
          tire,
          { itemType: 'vehicleMod', name: 'Testdefekt', slotCost: 'abc' },
          {
            itemType: 'weapon',
            kind: 'melee',
            name: 'Testwaffe',
            key: 'gun-guid',
          },
          null,
        ],
      })
    );

    expect(entry.data.items.map((item) => item.name)).toEqual(['Testreifen']);
    expect(entry.data.items[0].flags[SYSTEM_ID].importedBy).toMatchObject({
      module: MODULE,
      key: 'tire-guid',
    });
    expect(entry.invalidItems).toEqual([
      expect.objectContaining({
        name: 'Testdefekt',
        label: 'Testdrohne: Testdefekt',
      }),
      { name: 'Testwaffe', key: 'gun-guid', label: 'Testdrohne: Testwaffe' },
      { name: '(unnamed)', key: '', label: 'Testdrohne: (unnamed)' },
    ]);
  });

  it('keeps the image of a vehicle', async () => {
    const { data } = await prepared(drone({ image: 'drohne.webp' }));

    expect(data.img).toBe('drohne.webp');
  });

  it('gives linked actors without key the replacement key of their type and name', async () => {
    const { linked } = await buildLinkedActors(
      [spirit(), spirit(), drone({ key: 'drone-guid' })],
      { module: MODULE }
    );

    expect(
      linked.map(({ data }) => data.flags[SYSTEM_ID].importedBy.key)
    ).toEqual(['spirit::Testgeist#0', 'spirit::Testgeist#1', 'drone-guid']);
  });

  it('takes a number as key of linked actors and their vehicle mods', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    const entry = await prepared(
      drone({
        key: 42,
        items: [
          { ...tire, key: 7 },
          { itemType: 'weapon', kind: 'melee', name: 'Testwaffe', key: 8 },
          { itemType: 'weapon', kind: 'melee', name: 'Testkeule', key: {} },
        ],
      })
    );

    expect(entry.data.flags[SYSTEM_ID].importedBy.key).toBe('42');
    expect(entry.data.items[0].flags[SYSTEM_ID].importedBy.key).toBe('7');
    expect(entry.invalidItems).toEqual([
      { name: 'Testwaffe', key: '8', label: 'Testdrohne: Testwaffe' },
      { name: 'Testkeule', key: '', label: 'Testdrohne: Testkeule' },
    ]);
  });

  it.each([
    ['an invalid entry', drone({ armor: 'abc' }), 'Testdrohne', /armor/],
    [
      'a character',
      { actorType: 'character', name: 'Testläufer' },
      'Testläufer',
      /linked actors must be one of spirit, sprite, vehicle/,
    ],
    [
      'vehicle items that are no array',
      drone({ items: 'x' }),
      'Testdrohne',
      /items must be an array/,
    ],
    ['an entry that is no object', null, '(unnamed)', /expected an object/],
    ['an entry that is text', 'Testgeist', '(unnamed)', /expected an object/],
    [
      'a key that is neither text nor a number',
      spirit({ name: ' Testschatten ', key: { id: 1 } }),
      'Testschatten',
      /key must be a string or number, got object/,
    ],
  ])(
    'reports %s and keeps the others',
    async (_label, entry, name, message) => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});

      const { linked, problems } = await buildLinkedActors([entry, spirit()], {
        module: MODULE,
      });

      expect(linked.map(({ data }) => data.name)).toEqual(['Testgeist']);
      expect(problems).toEqual([
        {
          kind: 'linkedActorFailed',
          name,
          message: expect.stringMatching(message),
        },
      ]);
      expect(console.warn).toHaveBeenCalled();
    }
  );

  it('lets unexpected errors through', async () => {
    game.items = [critterTemplate({ powers: 'kaputt' })];

    await expect(
      buildLinkedActors([spirit()], { module: MODULE })
    ).rejects.toThrow(TypeError);
  });
});

describe('createLinkedActors', () => {
  it('links spirits to the owner and vehicles to the rigger', async () => {
    const linked = [await prepared(spirit()), await prepared(drone())];

    expect(await createLinkedActors(owner, linked)).toEqual([]);

    const [[spiritData, options], [droneData]] = Actor.create.mock.calls;
    expect(options).toEqual({ renderSheet: false });
    expect(spiritData.system.ownerUuid).toBe('Actor.runner');
    expect(droneData.system.riggerUuid).toBe('Actor.runner');
  });

  it('gives the linked actors to the player of the owner', async () => {
    game.users = [
      { id: 'user0', character: null },
      { id: 'user1', character: { id: 'runner' } },
    ];

    await createLinkedActors(owner, [await prepared(spirit())]);

    const created = await Actor.create.mock.results[0].value;
    expect(created.update).toHaveBeenCalledWith({ ownership: { user1: 3 } });
  });

  it('keeps the default ownership without an assigned player', async () => {
    game.users = [{ id: 'user0', character: null }];

    expect(await createLinkedActors(owner, [await prepared(spirit())])).toEqual(
      []
    );

    const created = await Actor.create.mock.results[0].value;
    expect(created.update).not.toHaveBeenCalled();
  });

  it('reports failed creations and ownership and keeps the import order', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    game.users = [{ id: 'user1', character: { id: 'runner' } }];
    const slow = Promise.withResolvers();
    Actor.create.mockImplementation(async (data) => {
      if (data.type === 'spirit') throw 'no spirits';
      if (data.name === 'Drohne A') await slow.promise;
      const created = fakeActor(data);
      created.update.mockRejectedValue(new Error('no owner'));
      return created;
    });
    const linked = [
      await prepared(spirit()),
      await prepared(
        drone({ name: 'Drohne A', items: [{ itemType: 'vehicleMod' }] })
      ),
      await prepared(drone({ name: 'Drohne B' })),
    ];

    const done = createLinkedActors(owner, linked);
    await new Promise((resolve) => setTimeout(resolve));
    slow.resolve();

    expect(await done).toEqual([
      { kind: 'linkedActorFailed', name: 'Testgeist', message: 'no spirits' },
      expect.objectContaining({
        kind: 'invalidItem',
        label: 'Drohne A: (unnamed)',
      }),
      { kind: 'ownershipFailed', name: 'Drohne A', message: 'no owner' },
      { kind: 'ownershipFailed', name: 'Drohne B', message: 'no owner' },
    ]);
    expect(console.error).toHaveBeenCalledTimes(2);
  });

  it('reports nothing for a vehicle Foundry vetoed', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    game.users = [{ id: 'user1', character: { id: 'runner' } }];
    Actor.create.mockResolvedValue(undefined);

    const problems = await createLinkedActors(owner, [
      await prepared(drone({ items: [{ itemType: 'vehicleMod' }] })),
    ]);

    expect(problems).toEqual([]);
  });
});
