import { describe, it, expect } from 'vitest';
import {
  planAmmoLinks,
  planInstalledModLinks,
} from '@domains/import/link-attachments.js';
import { SYSTEM_ID } from '@utils/game/system-id.js';

const flags = (key) => ({ [SYSTEM_ID]: { importedBy: { key } } });
const weapon = (id, key, type = 'Ranged Weapon', installedModIds) => ({
  id,
  name: 'Test Pistol',
  type,
  system: installedModIds ? { installedModIds } : {},
  flags: flags(key),
});
const mod = (id, key) => ({
  id,
  name: 'Test Sight',
  type: 'Weapon Mod',
  flags: flags(key),
});
const ammo = (id, key) => ({
  id,
  name: 'Test Rounds',
  type: 'Ammo',
  flags: flags(key),
});
const modLink = (hostKey, modKeys) => ({ hostKey, modKeys });
const ammoLink = (weaponKey, ammoKey, currentAmmo) => ({
  weaponKey,
  ammoKey,
  currentAmmo,
});

describe('planInstalledModLinks – weapon mods', () => {
  it('links the new same-named weapon to its own mod after re-import', () => {
    const items = [
      weapon('old', 'gA1', 'Ranged Weapon', ['x']),
      mod('x', 'gX'),
      weapon('new', 'gA2'),
      mod('y', 'gY'),
    ];
    const links = [modLink('gA2', ['gY']), modLink('gA1', ['gX'])];

    expect(planInstalledModLinks(items, links, new Set(['new', 'y']))).toEqual([
      { _id: 'new', 'system.installedModIds': ['y'] },
    ]);
  });

  it('installs all linked mods on a fresh import', () => {
    const items = [
      weapon('w1', 'g1'),
      weapon('w2', 'g2', 'Melee Weapon'),
      mod('m1', 'gm1'),
      mod('m2', 'gm2'),
    ];
    const links = [modLink('g1', ['gm1', 'gm2']), modLink('g2', ['gm2'])];

    expect(planInstalledModLinks(items, links)).toEqual([
      { _id: 'w1', 'system.installedModIds': ['m1', 'm2'] },
      { _id: 'w2', 'system.installedModIds': ['m2'] },
    ]);
  });

  it('adds newly created mods to an existing weapon and keeps its mods', () => {
    const items = [
      weapon('w1', 'g1', 'Ranged Weapon', ['manual']),
      mod('m1', 'gm1'),
      mod('m2', 'gm2'),
    ];
    const links = [modLink('g1', ['gm1', 'gm2'])];

    expect(planInstalledModLinks(items, links, new Set(['m2']))).toEqual([
      { _id: 'w1', 'system.installedModIds': ['manual', 'm2'] },
    ]);
  });

  it('does not install a new mod twice', () => {
    const items = [
      weapon('w1', 'g1', 'Ranged Weapon', ['m1']),
      mod('m1', 'gm1'),
    ];

    expect(
      planInstalledModLinks(items, [modLink('g1', ['gm1'])], new Set(['m1']))
    ).toEqual([]);
  });

  it('adds new mods to an existing weapon without installed mods', () => {
    const items = [weapon('w1', 'g1'), mod('m1', 'gm1')];

    expect(
      planInstalledModLinks(items, [modLink('g1', ['gm1'])], new Set(['m1']))
    ).toEqual([{ _id: 'w1', 'system.installedModIds': ['m1'] }]);
  });

  it('skips missing mods, missing weapons and non-weapon items with the key', () => {
    const items = [
      { id: 'g', name: 'Test', type: 'Gear', flags: flags('g1') },
      weapon('w2', 'g2'),
      mod('m1', 'gm1'),
    ];
    const links = [modLink('g1', ['gm1']), modLink('g2', ['gx'])];

    expect(planInstalledModLinks(items, links)).toEqual([]);
  });

  it('ignores non-mod items that share the mod key', () => {
    const items = [
      weapon('w1', 'g1'),
      { id: 'gm', name: 'Test', type: 'Gear', flags: flags('gm1') },
      mod('m1', 'gm1'),
    ];

    expect(planInstalledModLinks(items, [modLink('g1', ['gm1'])])).toEqual([
      { _id: 'w1', 'system.installedModIds': ['m1'] },
    ]);
  });

  it('links mods to the first weapon of a duplicated key', () => {
    const items = [
      weapon('original', 'g1'),
      weapon('copy', 'g1'),
      mod('m1', 'gm1'),
    ];

    expect(planInstalledModLinks(items, [modLink('g1', ['gm1'])])).toEqual([
      { _id: 'original', 'system.installedModIds': ['m1'] },
    ]);
  });
});

const withMods = (installedModIds) =>
  installedModIds ? { installedModIds } : {};

describe.each([
  {
    label: 'armor mods',
    host: (id, key, installedModIds) => ({
      id,
      name: 'Test Coat',
      type: 'Armor',
      system: withMods(installedModIds),
      flags: flags(key),
    }),
    option: (id, key) => ({
      id,
      name: 'Test Lining',
      type: 'Armor Mod',
      flags: flags(key),
    }),
  },
  {
    label: 'implant options',
    host: (id, key, installedModIds) => ({
      id,
      name: 'Test Eyes',
      type: 'Implant',
      system: withMods(installedModIds),
      flags: flags(key),
    }),
    option: (id, key) => ({
      id,
      name: 'Test Zoom',
      type: 'Implant',
      system: {},
      flags: flags(key),
    }),
  },
])('planInstalledModLinks – $label', ({ host, option }) => {
  it('installs them on their host by key and skips weapon mods', () => {
    const items = [
      host('h1', 'g1'),
      option('m1', 'gm1'),
      option('m2', 'gm2'),
      mod('w1', 'gm3'),
    ];
    const links = [modLink('g1', ['gm1', 'gm2', 'gm3'])];

    expect(planInstalledModLinks(items, links)).toEqual([
      { _id: 'h1', 'system.installedModIds': ['m1', 'm2'] },
    ]);
  });

  it('ignores weapons that share the host key', () => {
    const items = [weapon('w1', 'g1'), host('h1', 'g1'), option('m1', 'gm1')];

    expect(planInstalledModLinks(items, [modLink('g1', ['gm1'])])).toEqual([
      { _id: 'h1', 'system.installedModIds': ['m1'] },
    ]);
  });

  it('appends only new ones on re-import', () => {
    const items = [
      host('h1', 'g1', ['m1']),
      option('m1', 'gm1'),
      option('m2', 'gm2'),
    ];

    expect(
      planInstalledModLinks(
        items,
        [modLink('g1', ['gm1', 'gm2'])],
        new Set(['m2'])
      )
    ).toEqual([{ _id: 'h1', 'system.installedModIds': ['m1', 'm2'] }]);
  });
});

describe('planAmmoLinks', () => {
  it('loads each weapon with its own clip by key', () => {
    const items = [weapon('w1', 'g1'), weapon('w2', 'g2'), ammo('a1', 'ga')];
    const links = [ammoLink('g1', 'ga', 5), ammoLink('g2', 'ga', 9)];

    expect(planAmmoLinks(items, links)).toEqual([
      { _id: 'w1', 'system.loadedAmmoId': 'a1', 'system.currentAmmo': 5 },
      { _id: 'w2', 'system.loadedAmmoId': 'a1', 'system.currentAmmo': 9 },
    ]);
  });

  it('keeps the loaded ammo of existing weapons on re-import', () => {
    const loaded = { ...weapon('old', 'g1'), system: { loadedAmmoId: 'a1' } };
    const items = [loaded, weapon('new', 'g2'), ammo('a1', 'ga')];
    const links = [ammoLink('g1', 'ga', 3), ammoLink('g2', 'ga', 7)];

    expect(planAmmoLinks(items, links)).toEqual([
      { _id: 'new', 'system.loadedAmmoId': 'a1', 'system.currentAmmo': 7 },
    ]);
  });

  it('loads existing weapons that are empty or point to missing ammo', () => {
    const stale = {
      ...weapon('stale', 'g2'),
      system: { loadedAmmoId: 'gone' },
    };
    const items = [weapon('empty', 'g1'), stale, ammo('a1', 'ga')];
    const links = [ammoLink('g1', 'ga', 3), ammoLink('g2', 'ga', 7)];

    expect(planAmmoLinks(items, links)).toEqual([
      { _id: 'empty', 'system.loadedAmmoId': 'a1', 'system.currentAmmo': 3 },
      { _id: 'stale', 'system.loadedAmmoId': 'a1', 'system.currentAmmo': 7 },
    ]);
  });

  it('ignores melee weapons, missing weapons and non-ammo items with the key', () => {
    const items = [
      weapon('w1', 'g1', 'Melee Weapon'),
      weapon('w2', 'g2'),
      { id: 'x', name: 'Test', type: 'Gear', flags: flags('gx') },
      ammo('a1', 'ga'),
    ];
    const links = [
      ammoLink('g1', 'ga', 1),
      ammoLink('g2', 'gx', 1),
      ammoLink('g3', 'ga', 1),
    ];

    expect(planAmmoLinks(items, links)).toEqual([]);
  });
});

describe('planInstalledModLinks', () => {
  it('links weapon, armor and implant mods from one list', () => {
    const items = [
      weapon('w', 'gw'),
      mod('wm', 'gwm'),
      {
        id: 'a',
        name: 'Test Jacket',
        type: 'Armor',
        system: {},
        flags: flags('ga'),
      },
      { id: 'am', name: 'Test Lining', type: 'Armor Mod', flags: flags('gam') },
      {
        id: 'i',
        name: 'Test Eye',
        type: 'Implant',
        system: {},
        flags: flags('gi'),
      },
      {
        id: 'im',
        name: 'Test Zoom',
        type: 'Implant',
        system: {},
        flags: flags('gim'),
      },
    ];

    expect(
      planInstalledModLinks(items, [
        modLink('gi', ['gim']),
        modLink('gw', ['gwm']),
        modLink('ga', ['gam']),
      ])
    ).toEqual([
      { _id: 'w', 'system.installedModIds': ['wm'] },
      { _id: 'a', 'system.installedModIds': ['am'] },
      { _id: 'i', 'system.installedModIds': ['im'] },
    ]);
  });

  it('does not link a mod of the wrong kind', () => {
    const items = [weapon('w', 'gw'), ammo('x', 'gx')];

    expect(planInstalledModLinks(items, [modLink('gw', ['gx'])])).toEqual([]);
  });
});
