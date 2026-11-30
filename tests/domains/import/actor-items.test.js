import { describe, it, expect, vi } from 'vitest';

const crashingNames = vi.hoisted(() => new Set());

vi.mock('@domains/import/to-item-data.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    toItemData: (source, options) => {
      if (crashingNames.has(source?.name)) throw new TypeError('crash');
      return actual.toItemData(source, options);
    },
  };
});

import { buildActorItems } from '@domains/import/actor-items.js';
import { SYSTEM_ID } from '@utils/game/system-id.js';
import { IMPORT_FORMAT_VERSION } from '@models/import/import-item.model.js';

const MODULE = 'test-importer';

const keyOf = (item) => item.flags?.[SYSTEM_ID]?.importedBy?.key;
const byName = (items, name) => items.find((item) => item.name === name);

const pistol = (overrides = {}) => ({
  itemType: 'weapon',
  kind: 'ranged',
  name: 'Testblaster',
  key: 'pistol-guid',
  ...overrides,
});
const sight = (overrides = {}) => ({
  itemType: 'weaponMod',
  name: 'Testvisier',
  key: 'sight-guid',
  attachedTo: 'pistol-guid',
  ...overrides,
});
const broken = (overrides = {}) => ({
  itemType: 'weapon',
  kind: 'ranged',
  name: 'Testdefekt',
  category: 'NOPE',
  ...overrides,
});
const implant = (overrides = {}) => ({
  itemType: 'implant',
  name: 'Testauge',
  essence: 0.5,
  ...overrides,
});

/**
 * @param {object[]} entries
 * @param {object} [options]
 * @returns {ReturnType<typeof buildActorItems>}
 */
function build(entries, options = {}) {
  return buildActorItems(entries, { module: MODULE, ...options });
}

describe('buildActorItems – items', () => {
  it('converts each entry and records its origin', () => {
    const { items, invalidItems } = build([pistol()]);

    expect(invalidItems).toEqual([]);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      name: 'Testblaster',
      type: 'Ranged Weapon',
    });
    expect(items[0].flags[SYSTEM_ID].importedBy).toEqual({
      module: MODULE,
      formatVersion: IMPORT_FORMAT_VERSION,
      key: 'pistol-guid',
    });
  });

  it('keeps the placement fields out of the item data', () => {
    const { items } = build([pistol(), sight({ installed: false })]);

    for (const item of items) {
      expect(item).not.toHaveProperty('key');
      expect(item).not.toHaveProperty('attachedTo');
      expect(item).not.toHaveProperty('installed');
    }
  });

  it('gives entries without key a key from type, name and occurrence', () => {
    const { items } = build([pistol({ key: undefined }), pistol({ key: '' })]);

    expect(items.map(keyOf)).toEqual([
      'Ranged Weapon::Testblaster#0',
      'Ranged Weapon::Testblaster#1',
    ]);
  });

  it('passes the essence modifiers on to implants', () => {
    const { items } = build([implant({ essence: 0.9 })], {
      essenceModifiers: {
        biocompatibility: 'CYBERWARE',
        sensitiveSystem: true,
      },
    });

    expect(items[0].system.essence).toBe(0.5);
  });
});

describe('buildActorItems – invalid entries', () => {
  it('skips an invalid entry and reports it with its key', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { items, invalidItems } = build([
      broken({ key: 'broken-guid' }),
      pistol(),
    ]);

    expect(items.map((i) => i.name)).toEqual(['Testblaster']);
    expect(invalidItems).toEqual([{ name: 'Testdefekt', key: 'broken-guid' }]);
  });

  it('reports an entry that is not an object', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    expect(build([null]).invalidItems).toEqual([
      { name: '(unnamed)', key: '' },
    ]);
  });

  it('rejects invalid placement fields', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    const { items, invalidItems } = build([pistol({ loadedRounds: 'abc' })]);

    expect(items).toEqual([]);
    expect(invalidItems).toEqual([{ name: 'Testblaster', key: 'pistol-guid' }]);
  });

  it('rejects a mod attached to an unknown key', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    const { items, invalidItems } = build([sight({ attachedTo: 'nowhere' })]);

    expect(items).toEqual([]);
    expect(invalidItems).toEqual([{ name: 'Testvisier', key: 'sight-guid' }]);
  });

  it('names the host of an invalid mod', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    const { invalidItems } = build([
      pistol(),
      sight({ name: 'Testdefekt', mount: 'side' }),
    ]);

    expect(invalidItems).toEqual([
      {
        name: 'Testdefekt',
        key: 'sight-guid',
        label: 'Testblaster: Testdefekt',
      },
    ]);
  });

  it('skips the mods of a skipped host as skipped with their parent', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    const { items, invalidItems } = build([
      broken({ key: 'pistol-guid' }),
      sight(),
    ]);

    expect(items).toEqual([]);
    expect(invalidItems).toEqual([
      { name: 'Testdefekt', key: 'pistol-guid' },
      {
        name: 'Testvisier',
        key: 'sight-guid',
        label: 'Testdefekt: Testvisier',
        parentSkipped: true,
      },
    ]);
  });

  it('keeps the occurrence of a skipped implant reserved', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    const { items } = build([
      implant({ grade: 'GAMMA' }),
      implant({ name: 'Testauge' }),
    ]);

    expect(items.map(keyOf)).toEqual(['Implant::Testauge#1']);
  });

  it('does not reserve occurrences of other skipped item types', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    const { items } = build([
      broken({ name: 'Testblaster' }),
      pistol({ key: undefined }),
    ]);

    expect(items.map(keyOf)).toEqual(['Ranged Weapon::Testblaster#0']);
  });
});

describe('buildActorItems – links', () => {
  it('links installed mods to their host', () => {
    const { modLinks } = build([
      pistol(),
      sight(),
      sight({ name: 'Testlauf', key: 'barrel-guid' }),
    ]);

    expect(modLinks).toEqual([
      { hostKey: 'pistol-guid', modKeys: ['sight-guid', 'barrel-guid'] },
    ]);
  });

  it('creates mods that are not installed without linking them', () => {
    const { items, modLinks } = build([pistol(), sight({ installed: false })]);

    expect(items.map((i) => i.name)).toEqual(['Testblaster', 'Testvisier']);
    expect(modLinks).toEqual([]);
  });

  it('links mods to a host given by its fallback-free key only', () => {
    const { modLinks } = build([
      implant({ key: 'eye-guid' }),
      implant({ name: 'Testzoom', key: 'zoom-guid', attachedTo: 'eye-guid' }),
    ]);

    expect(modLinks).toEqual([{ hostKey: 'eye-guid', modKeys: ['zoom-guid'] }]);
  });

  it('links mods to a host without key through its ref', () => {
    const { items, modLinks } = build([
      pistol({ key: undefined, ref: 'host-1' }),
      sight({ attachedTo: 'host-1' }),
    ]);

    expect(items.map(keyOf)).toEqual([
      'Ranged Weapon::Testblaster#0',
      'sight-guid',
    ]);
    expect(items[0]).not.toHaveProperty('ref');
    expect(modLinks).toEqual([
      { hostKey: 'Ranged Weapon::Testblaster#0', modKeys: ['sight-guid'] },
    ]);
  });

  const rounds = (overrides = {}) => ({
    itemType: 'ammo',
    name: 'Testmunition',
    key: 'ammo-guid',
    ...overrides,
  });

  it('loads a weapon with its ammunition', () => {
    const { ammoLinks } = build([
      rounds(),
      pistol({ loadedAmmo: 'ammo-guid', loadedRounds: 9 }),
    ]);

    expect(ammoLinks).toEqual([
      { weaponKey: 'pistol-guid', ammoKey: 'ammo-guid', currentAmmo: 9 },
    ]);
  });

  it('loads a weapon with ammunition referenced by a number', () => {
    const { ammoLinks, linkProblems } = build([
      rounds({ key: undefined, ref: 5 }),
      pistol({ loadedAmmo: 5, loadedRounds: 9 }),
    ]);

    expect(linkProblems).toEqual([]);
    expect(ammoLinks).toEqual([
      {
        weaponKey: 'pistol-guid',
        ammoKey: 'Ammo::Testmunition#0',
        currentAmmo: 9,
      },
    ]);
  });

  it('loads several weapons from the same ammunition', () => {
    const { ammoLinks } = build([
      rounds(),
      pistol({ loadedAmmo: 'ammo-guid', loadedRounds: 9 }),
      pistol({ key: 'second-guid', loadedAmmo: 'ammo-guid', loadedRounds: 4 }),
    ]);

    expect(ammoLinks).toEqual([
      { weaponKey: 'pistol-guid', ammoKey: 'ammo-guid', currentAmmo: 9 },
      { weaponKey: 'second-guid', ammoKey: 'ammo-guid', currentAmmo: 4 },
    ]);
  });

  it('loads ammunition given by its ref into a weapon without key', () => {
    const { ammoLinks } = build([
      rounds({ key: undefined, ref: 'ammo-1' }),
      pistol({ key: undefined, loadedAmmo: 'ammo-1' }),
    ]);

    expect(ammoLinks).toEqual([
      {
        weaponKey: 'Ranged Weapon::Testblaster#0',
        ammoKey: 'Ammo::Testmunition#0',
        currentAmmo: 0,
      },
    ]);
  });

  it('keeps a weapon unloaded when its ammunition was skipped', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    const { items, ammoLinks, invalidItems } = build([
      rounds({ weaponCategory: 'NOPE' }),
      pistol({ loadedAmmo: 'ammo-guid', loadedRounds: 9 }),
    ]);

    expect(items.map((i) => i.name)).toEqual(['Testblaster']);
    expect(ammoLinks).toEqual([]);
    expect(invalidItems).toEqual([{ name: 'Testmunition', key: 'ammo-guid' }]);
  });

  it('creates a weapon loaded with unknown ammunition unloaded and reports it', () => {
    const { items, ammoLinks, invalidItems, linkProblems } = build([
      pistol({ loadedAmmo: 'nowhere', loadedRounds: 9 }),
    ]);

    expect(items.map((i) => i.name)).toEqual(['Testblaster']);
    expect(ammoLinks).toEqual([]);
    expect(invalidItems).toEqual([]);
    expect(linkProblems).toEqual([
      {
        kind: 'linkFailed',
        link: 'ammo',
        message: 'Testblaster: loadedAmmo "nowhere" matches no item key or ref',
      },
    ]);
  });

  it('reports no link problems for a clean import', () => {
    expect(build([pistol()]).linkProblems).toEqual([]);
  });
});

describe('buildActorItems – vision', () => {
  it('collects the vision modes of created implants', () => {
    const { vision } = build([
      implant({ key: 'eye-guid', vision: ['lowLight'] }),
      implant({
        name: 'Testoptik',
        key: 'optic-guid',
        attachedTo: 'eye-guid',
        vision: ['thermographic', 'lowLight'],
      }),
    ]);

    expect(vision).toEqual(['lowLight', 'thermographic']);
  });

  it('leaves out the vision modes of skipped implants and their options', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    const { vision } = build([
      implant({ key: 'eye-guid', grade: 'GAMMA', vision: ['lowLight'] }),
      implant({
        name: 'Testoptik',
        attachedTo: 'eye-guid',
        vision: ['thermographic'],
      }),
    ]);

    expect(vision).toEqual([]);
  });

  it('keeps the vision modes out of the implant data', () => {
    const { items } = build([implant({ vision: ['lowLight'] })]);

    expect(JSON.stringify(items[0])).not.toContain('lowLight');
  });

  it('rejects an unknown vision mode', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    const { invalidItems } = build([implant({ vision: ['xray'] })]);

    expect(invalidItems).toEqual([{ name: 'Testauge', key: '' }]);
  });
});

describe('buildActorItems – skills', () => {
  const canonicalSkills = [
    { name: 'Pistols', type: 'Skill', system: { type: 'active', rating: 0 } },
    {
      name: 'Pilot Ground Craft',
      type: 'Skill',
      system: { type: 'active', rating: 0, specialization: '' },
    },
    { name: 'Sneaking', type: 'Skill', system: { type: 'active', rating: 0 } },
  ];
  const skill = (overrides) => ({ itemType: 'skill', ...overrides });

  it('seeds the canonical active skills after the other items', () => {
    const { items } = build([pistol()], { canonicalSkills });

    expect(items.map((i) => i.name)).toEqual([
      'Testblaster',
      'Pistols',
      'Pilot Ground Craft',
      'Sneaking',
    ]);
  });

  it('merges rating and specialization into the matching canonical skill', () => {
    const { items } = build(
      [
        skill({
          name: 'pilot ground-craft',
          rating: 3,
          specialization: 'Bikes',
        }),
      ],
      { canonicalSkills }
    );

    expect(byName(items, 'Pilot Ground Craft').system).toMatchObject({
      rating: 3,
      specialization: 'Bikes',
    });
  });

  it('finds the skill by canonicalName and keeps the source name', () => {
    const { items } = build(
      [skill({ name: 'Schleichen', canonicalName: 'Sneaking', rating: 4 })],
      { canonicalSkills }
    );

    expect(items.map((i) => i.name)).toEqual([
      'Pistols',
      'Pilot Ground Craft',
      'Schleichen',
    ]);
    expect(byName(items, 'Schleichen').system.rating).toBe(4);
  });

  it('keeps the canonical specialization when the source has none', () => {
    const seeded = [
      {
        name: 'Pistols',
        type: 'Skill',
        system: { type: 'active', rating: 0, specialization: 'Seeded' },
      },
    ];

    const { items } = build([skill({ name: 'Pistols', rating: 2 })], {
      canonicalSkills: seeded,
    });

    expect(items[0].system.specialization).toBe('Seeded');
  });

  it('drops active skills that are not in the canonical list', () => {
    const { items } = build([skill({ name: 'Testfertigkeit', rating: 2 })], {
      canonicalSkills,
    });

    expect(byName(items, 'Testfertigkeit')).toBeUndefined();
  });

  it('appends knowledge skills without import key', () => {
    const { items } = build(
      [skill({ name: 'Testwissen', skillType: 'knowledge', rating: 2 })],
      { canonicalSkills }
    );

    const knowledge = items.at(-1);
    expect(knowledge).toMatchObject({
      name: 'Testwissen',
      system: { type: 'knowledge', rating: 2 },
    });
    expect(keyOf(knowledge)).toBeUndefined();
    expect(keyOf(byName(items, 'Pistols'))).toBeUndefined();
  });

  it('leaves the canonical skills untouched', () => {
    build([skill({ name: 'Pistols', rating: 5 })], { canonicalSkills });

    expect(canonicalSkills[0].system.rating).toBe(0);
  });
});

describe('buildActorItems – metatype', () => {
  const template = {
    system: {
      qualities: { positive: ['Test Edge'], negative: ['Test Flaw'] },
      powers: ['Test Power'],
      optionalPowers: ['Test Option'],
    },
  };

  it('fills missing qualities and powers from the template', () => {
    const { items } = build([{ itemType: 'metatype', name: 'Testtyp' }], {
      metatypeTemplate: template,
    });

    expect(items[0].system).toMatchObject({
      qualities: { positive: ['Test Edge'], negative: ['Test Flaw'] },
      powers: ['Test Power'],
      optionalPowers: ['Test Option'],
    });
    expect(keyOf(items[0])).toBe('Metatype::Testtyp#0');
  });

  it('keeps qualities and powers the source gives', () => {
    const { items } = build(
      [
        {
          itemType: 'metatype',
          name: 'Testtyp',
          qualities: { positive: [], negative: [] },
          powers: ['Own Power'],
        },
      ],
      { metatypeTemplate: template }
    );

    expect(items[0].system).toMatchObject({
      qualities: { positive: [], negative: [] },
      powers: ['Own Power'],
      optionalPowers: ['Test Option'],
    });
  });

  it.each([
    ['an empty quality', { qualities: { positive: [''] } }],
    ['an empty power', { powers: [''] }],
  ])(
    'skips the metatype and reports it when the template has %s',
    (_label, system) => {
      const { items, invalidItems } = build(
        [{ itemType: 'metatype', name: 'Testtyp' }],
        { metatypeTemplate: { system } }
      );

      expect(items).toEqual([]);
      expect(invalidItems).toEqual([{ name: 'Testtyp', key: '' }]);
    }
  );
});

describe('buildActorItems – edge cases', () => {
  const warnings = () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    warn.mockClear();
    return () => warn.mock.calls.map(([message]) => message);
  };

  it.each([
    ['a string', 'Testblaster'],
    ['a list', [pistol()]],
  ])('reports an entry that is %s', (_label, entry) => {
    const messages = warnings();

    const { items, invalidItems } = build([entry, pistol()]);

    expect(items.map((i) => i.name)).toEqual(['Testblaster']);
    expect(invalidItems).toEqual([{ name: '(unnamed)', key: '' }]);
    expect(messages()[0]).toContain('expected an object');
  });

  it('says which host a mod points to when the host is missing', () => {
    const messages = warnings();

    build([sight({ attachedTo: 'nowhere' })]);

    expect(messages()[0]).toContain(
      'attachedTo "nowhere" matches no item key or ref'
    );
  });

  it('trims key and ref', () => {
    const { items, modLinks } = build([
      pistol({ key: ' pistol-guid ' }),
      sight({ key: undefined, ref: ' mod ', attachedTo: 'pistol-guid' }),
    ]);

    expect(items.map(keyOf)).toEqual([
      'pistol-guid',
      'Weapon Mod::Testvisier#0',
    ]);
    expect(modLinks).toEqual([
      { hostKey: 'pistol-guid', modKeys: ['Weapon Mod::Testvisier#0'] },
    ]);
  });

  it('takes numbers as key, ref and host reference', () => {
    const { items, modLinks, invalidItems } = build([
      pistol({ key: undefined, ref: 7 }),
      sight({ key: 1234, attachedTo: 7 }),
    ]);

    expect(invalidItems).toEqual([]);
    expect(items.map(keyOf)).toEqual(['Ranged Weapon::Testblaster#0', '1234']);
    expect(modLinks).toEqual([
      { hostKey: 'Ranged Weapon::Testblaster#0', modKeys: ['1234'] },
    ]);
  });

  it.each([
    ['key', { key: { id: 1 } }],
    ['ref', { key: undefined, ref: ['x'] }],
  ])('skips an entry whose %s is neither text nor a number', (field, extra) => {
    const messages = warnings();

    const { items, invalidItems } = build([pistol(extra)]);

    expect(items).toEqual([]);
    expect(invalidItems).toEqual([{ name: 'Testblaster', key: '' }]);
    expect(messages()[0]).toContain(
      `${field} must be a string or number, got object`
    );
  });

  it('labels an invalid mod with the host it is attached to', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    const { invalidItems } = build([
      pistol(),
      sight({ attachedTo: ' pistol-guid ', mount: 'NOPE' }),
    ]);

    expect(invalidItems).toEqual([
      {
        name: 'Testvisier',
        key: 'sight-guid',
        label: 'Testblaster: Testvisier',
      },
    ]);
  });

  it('treats the first of two entries with the same key as the host', () => {
    const messages = warnings();

    const { items, invalidItems } = build([
      broken({ key: 'pistol-guid' }),
      pistol(),
      sight(),
    ]);

    expect(messages()).toHaveLength(1);
    expect(items.map((i) => i.name)).toEqual(['Testblaster']);
    expect(invalidItems.at(-1)).toMatchObject({
      key: 'sight-guid',
      parentSkipped: true,
    });
  });

  it('attaches to the first of two entries with the same key', () => {
    const { items, modLinks } = build([
      pistol({ name: 'Erster Blaster' }),
      pistol({ name: 'Zweiter Blaster' }),
      sight(),
    ]);

    expect(items.map(keyOf)).toEqual([
      'pistol-guid',
      'pistol-guid',
      'sight-guid',
    ]);
    expect(modLinks).toEqual([
      { hostKey: 'pistol-guid', modKeys: ['sight-guid'] },
    ]);
  });

  it('survives mods that attach to each other', () => {
    const { items, invalidItems, modLinks } = build([
      sight({ key: 'a', attachedTo: 'b' }),
      sight({ key: 'b', attachedTo: 'a' }),
    ]);

    expect(items.map(keyOf)).toEqual(['a', 'b']);
    expect(invalidItems).toEqual([]);
    expect(modLinks).toEqual([
      { hostKey: 'b', modKeys: ['a'] },
      { hostKey: 'a', modKeys: ['b'] },
    ]);
  });

  it('skips a mod whose host was skipped with its own host', () => {
    warnings();

    const { invalidItems } = build([
      broken({ key: 'pistol-guid' }),
      sight({ key: 'barrel' }),
      sight({ name: 'Testlauf', key: 'tip', attachedTo: 'barrel' }),
    ]);

    expect(invalidItems.map((i) => [i.key, i.parentSkipped ?? false])).toEqual([
      ['pistol-guid', false],
      ['barrel', true],
      ['tip', true],
    ]);
  });

  it('reserves the occurrence of a skipped implant under its trimmed name', () => {
    warnings();

    const { items } = build([
      implant({ name: ' Testauge ', grade: 'GAMMA' }),
      implant(),
    ]);

    expect(items.map(keyOf)).toEqual(['Implant::Testauge#1']);
  });

  it('takes vision modes only from implants', () => {
    const { vision } = build([pistol({ vision: ['lowLight'] })]);

    expect(vision).toEqual([]);
  });

  it('passes errors other than validation errors on', () => {
    crashingNames.add('Testabsturz');
    try {
      expect(() => build([pistol({ name: 'Testabsturz' })])).toThrow(
        new TypeError('crash')
      );
    } finally {
      crashingNames.clear();
    }
  });

  it('fills the qualities the template leaves out with empty lists', () => {
    const { items } = build([{ itemType: 'metatype', name: 'Testtyp' }], {
      metatypeTemplate: { system: { qualities: {} } },
    });

    expect(items[0].system.qualities).toEqual({ positive: [], negative: [] });
  });

  it('fills no template fields into a critter', () => {
    const { items } = build(
      [{ itemType: 'critter', name: 'Testkritter', actorType: 'npc' }],
      { metatypeTemplate: { system: { powers: ['Test Power'] } } }
    );

    expect(items[0].system.powers).toEqual([]);
  });

  it('merges into the first of two canonical skills with the same name', () => {
    const canonicalSkills = [
      { name: 'Pistols', type: 'Skill', system: { type: 'active', rating: 0 } },
      { name: 'pistols', type: 'Skill', system: { type: 'active', rating: 0 } },
    ];

    const { items } = build(
      [{ itemType: 'skill', name: 'Pistols', rating: 3 }],
      { canonicalSkills }
    );

    expect(items.map((i) => i.system.rating)).toEqual([3, 0]);
  });
});
