import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('@documents/actor-skill-seed.js', () => ({
  buildCompendiumSkillData: vi.fn(async () => []),
}));

import { buildCompendiumSkillData } from '@documents/actor-skill-seed.js';
import { createActor } from '@domains/import/create-actor.js';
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
const loadedPistol = { ...pistol, loadedAmmo: 'ammo-guid', loadedRounds: 9 };
const sight = {
  itemType: 'weaponMod',
  name: 'Testvisier',
  key: 'sight-guid',
  attachedTo: 'pistol-guid',
};
const ammo = {
  itemType: 'ammo',
  name: 'Testmunition',
  key: 'ammo-guid',
};

let nextId;

/**
 * @param {object} data
 * @returns {object}
 */
function fakeActor(data) {
  const contents = (data.items ?? []).map((item) => ({
    ...item,
    id: `item${++nextId}`,
  }));
  return {
    ...data,
    items: { contents },
    updateEmbeddedDocuments: vi.fn(async () => []),
  };
}

beforeEach(() => {
  nextId = 0;
  vi.mocked(buildCompendiumSkillData).mockResolvedValue([]);
  globalThis.Actor = { create: vi.fn(async (data) => fakeActor(data)) };
  Object.assign(globalThis.game, {
    items: [],
    packs: [],
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  delete globalThis.Actor;
});

describe('createActor', () => {
  it('creates the actor with its items and import flags', async () => {
    const { actor, problems } = await createActor(
      character({ items: [pistol] }),
      { module: MODULE }
    );

    expect(problems).toEqual([]);
    const [[data, options]] = Actor.create.mock.calls;
    expect(options).toEqual({ renderSheet: false });
    expect(data).toMatchObject({ name: 'Test Runner', type: 'character' });
    expect(data).not.toHaveProperty('img');
    expect(data.items.map((i) => i.name)).toEqual(['Testblaster']);
    expect(data.flags[SYSTEM_ID]).toEqual({
      importedDescription: { bio: 'Testbio', notes: 'Testnotiz' },
      importedBy: { module: MODULE, formatVersion: IMPORT_FORMAT_VERSION },
    });
    expect(data.items[0].flags[SYSTEM_ID].importedBy.module).toBe(MODULE);
    expect(actor.name).toBe('Test Runner');
  });

  it('keeps the portrait and renders the sheet when asked to', async () => {
    await createActor(character({ image: 'portrait.webp' }), {
      module: MODULE,
      renderSheet: true,
    });

    const [[data, options]] = Actor.create.mock.calls;
    expect(data.img).toBe('portrait.webp');
    expect(options).toEqual({ renderSheet: true });
  });

  it('seeds the canonical skills from the compendium', async () => {
    vi.mocked(buildCompendiumSkillData).mockResolvedValue([
      { name: 'Pistols', type: 'Skill', system: { type: 'active', rating: 0 } },
    ]);

    await createActor(
      character({ items: [{ itemType: 'skill', name: 'Pistols', rating: 4 }] }),
      { module: MODULE }
    );

    expect(buildCompendiumSkillData).toHaveBeenCalledWith(false);
    const [[data]] = Actor.create.mock.calls;
    expect(data.items).toMatchObject([
      { name: 'Pistols', system: { rating: 4 } },
    ]);
  });

  it('applies the essence modifiers of the character to implants', async () => {
    await createActor(
      character({
        essenceModifiers: {
          biocompatibility: 'CYBERWARE',
          sensitiveSystem: true,
        },
        items: [{ itemType: 'implant', name: 'Testauge', essence: 0.9 }],
      }),
      { module: MODULE }
    );

    const [[data]] = Actor.create.mock.calls;
    expect(data.items[0].system.essence).toBe(0.5);
  });

  it('installs mods and loads ammunition after creating the actor', async () => {
    const { actor, problems } = await createActor(
      character({ items: [loadedPistol, sight, ammo] }),
      { module: MODULE }
    );

    expect(problems).toEqual([]);
    const [weapon, mod, clip] = actor.items.contents;
    expect(actor.updateEmbeddedDocuments.mock.calls).toEqual([
      [
        'Item',
        [
          {
            _id: weapon.id,
            'system.loadedAmmoId': clip.id,
            'system.currentAmmo': 9,
          },
        ],
      ],
      ['Item', [{ _id: weapon.id, 'system.installedModIds': [mod.id] }]],
    ]);
  });

  it('adds the vision modes of created implants to the character', async () => {
    await createActor(
      character({
        vision: ['ultrasound'],
        items: [
          { itemType: 'implant', name: 'Testauge', vision: ['lowLight'] },
        ],
      }),
      { module: MODULE }
    );

    const [[data]] = Actor.create.mock.calls;
    expect(data.system.vision).toEqual({ ultrasound: true, lowLight: true });
  });

  it('reports skipped items and creates the rest', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    const { problems } = await createActor(
      character({
        items: [
          { ...pistol, category: 'NOPE', key: 'broken-guid' },
          { itemType: 'ammo', name: 'Testmunition' },
        ],
      }),
      { module: MODULE }
    );

    expect(problems).toEqual([
      { kind: 'invalidItem', name: 'Testblaster', key: 'broken-guid' },
    ]);
    const [[data]] = Actor.create.mock.calls;
    expect(data.items.map((i) => i.name)).toEqual(['Testmunition']);
  });

  it('reports a weapon loaded with unknown ammunition', async () => {
    const { problems } = await createActor(
      character({ items: [{ ...pistol, loadedAmmo: 'nowhere' }] }),
      { module: MODULE }
    );

    expect(problems).toEqual([
      {
        kind: 'linkFailed',
        link: 'ammo',
        message: 'Testblaster: loadedAmmo "nowhere" matches no item key or ref',
      },
    ]);
  });

  it.each([
    [
      'an object with a message',
      { message: 'plain rejection' },
      'plain rejection',
    ],
    ['a plain value', 'locked', 'locked'],
    ['null', null, 'null'],
    ['an object without message', { code: 7 }, '[object Object]'],
  ])(
    'reports a failed link rejected with %s',
    async (_label, reason, message) => {
      Actor.create.mockImplementationOnce(async (data) => {
        const actor = fakeActor(data);
        actor.updateEmbeddedDocuments.mockRejectedValue(reason);
        return actor;
      });

      const { problems } = await createActor(
        character({ items: [pistol, sight] }),
        { module: MODULE }
      );

      expect(problems).toEqual([{ kind: 'linkFailed', link: 'mods', message }]);
    }
  );

  it('reports a failed link and still returns the actor', async () => {
    Actor.create.mockImplementationOnce(async (data) => {
      const actor = fakeActor(data);
      actor.updateEmbeddedDocuments.mockRejectedValue(new Error('locked'));
      return actor;
    });

    const { actor, problems } = await createActor(
      character({ items: [loadedPistol, sight, ammo] }),
      { module: MODULE }
    );

    expect(actor).not.toBeNull();
    expect(problems).toEqual([
      { kind: 'linkFailed', link: 'ammo', message: 'locked' },
      { kind: 'linkFailed', link: 'mods', message: 'locked' },
    ]);
  });

  it('returns no actor when Foundry vetoes the creation', async () => {
    Actor.create.mockResolvedValueOnce(undefined);

    expect(
      await createActor(character({ items: [pistol, sight] }), {
        module: MODULE,
      })
    ).toEqual({ actor: null, problems: [] });
  });

  it('creates the linked actors after the actor and reports their problems', async () => {
    const created = [];
    Actor.create.mockImplementation(async (data) => {
      created.push(data.name);
      return { ...fakeActor(data), uuid: `Actor.${data.name}` };
    });

    const { problems } = await createActor(
      character({
        linkedActors: [
          { actorType: 'vehicle', name: 'Testdrohne' },
          { actorType: 'vehicle', name: 'Testdefekt', armor: 'abc' },
        ],
      }),
      { module: MODULE }
    );

    expect(created).toEqual(['Test Runner', 'Testdrohne']);
    const [, [drone]] = Actor.create.mock.calls;
    expect(drone.system.riggerUuid).toBe('Actor.Test Runner');
    expect(drone.flags[SYSTEM_ID].importedBy.module).toBe(MODULE);
    expect(problems).toEqual([
      expect.objectContaining({
        kind: 'linkedActorFailed',
        name: 'Testdefekt',
      }),
    ]);
  });

  it('passes errors of the creation on', async () => {
    Actor.create.mockRejectedValueOnce(new Error('invalid data'));

    await expect(createActor(character(), { module: MODULE })).rejects.toThrow(
      'invalid data'
    );
  });

  it.each([
    ['an empty name', character({ name: '' }), 'name: may not be blank'],
    [
      'items that are no list',
      character({ items: { pistol } }),
      'items must be an array',
    ],
    [
      'linked actors that are no list',
      character({ linkedActors: {} }),
      'linkedActors must be an array',
    ],
    [
      'linked actors that are null',
      character({ linkedActors: null }),
      'linkedActors must be an array',
    ],
    [
      'an actor that is no character',
      { actorType: 'spirit', name: 'Testgeist' },
      'spirits, sprites and vehicles go into linkedActors',
    ],
    ['no object', null, 'expected an object'],
    ['a string', 'Test Runner', 'expected an object'],
  ])('rejects %s', async (_label, source, message) => {
    const result = createActor(source, { module: MODULE });

    await expect(result).rejects.toThrow(ImportValidationError);
    await expect(result).rejects.toThrow(message);
    expect(Actor.create).not.toHaveBeenCalled();
  });

  it.each([undefined, '', '  ', 5])(
    'needs a module id, not %j',
    async (module) => {
      await expect(createActor(character(), { module })).rejects.toThrow(
        new TypeError('options.module must be the id of the importing module')
      );
    }
  );
});

describe('createActor – metatype template', () => {
  const template = (name) => ({
    type: 'Metatype',
    name,
    system: {
      powers: [`${name} Power`],
      qualities: { positive: [], negative: [] },
    },
  });
  const metatype = (overrides = {}) => ({
    itemType: 'metatype',
    name: 'Testvariante',
    baseMetatype: 'Testtyp',
    ...overrides,
  });
  const createdMetatype = () =>
    Actor.create.mock.calls[0][0].items.find((i) => i.type === 'Metatype');

  it('fills the metatype from the template named after it', async () => {
    game.items = [template('Testtyp'), template('Testvariante')];

    await createActor(character({ items: [metatype()] }), { module: MODULE });

    expect(createdMetatype().system.powers).toEqual(['Testvariante Power']);
  });

  it('falls back to the template of the base metatype', async () => {
    game.items = [template('Testtyp')];

    await createActor(character({ items: [metatype()] }), { module: MODULE });

    expect(createdMetatype().system.powers).toEqual(['Testtyp Power']);
  });

  it('looks the template up under the given template names', async () => {
    game.items = [template('Testvariante'), template('Template')];

    await createActor(
      character({ items: [metatype({ templateNames: ['Template'] })] }),
      { module: MODULE }
    );

    expect(createdMetatype().system.powers).toEqual(['Template Power']);
  });

  it('creates the metatype without template when the lookup fails', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    game.packs = [
      {
        documentName: 'Item',
        metadata: { packageType: 'world' },
        getIndex: async () => {
          throw new Error('pack offline');
        },
      },
    ];

    await createActor(character({ items: [metatype()] }), { module: MODULE });

    expect(createdMetatype().system.powers).toEqual([]);
    expect(console.warn).toHaveBeenCalledWith(new Error('pack offline'));
  });

  it('finds the metatype among entries that are no objects', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    game.items = [template('Testvariante')];

    await createActor(character({ items: [null, 'Testtext', metatype()] }), {
      module: MODULE,
    });

    expect(createdMetatype().system.powers).toEqual(['Testvariante Power']);
  });

  it('looks a metatype without base metatype up by its name', async () => {
    game.items = [template('Testtyp')];

    await createActor(
      character({
        items: [{ itemType: 'metatype', name: 'Testtyp', baseMetatype: '' }],
      }),
      { module: MODULE }
    );

    expect(createdMetatype().system.powers).toEqual(['Testtyp Power']);
  });

  it('skips lookup names that are no text', async () => {
    game.items = [template('Testtyp')];

    await createActor(
      character({
        items: [{ itemType: 'metatype', name: 'Testtyp', baseMetatype: 7 }],
      }),
      { module: MODULE }
    );

    expect(createdMetatype().system.powers).toEqual(['Testtyp Power']);
  });
});
