import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  planBuiltInModInstall,
  findWeaponModSources,
} from '@documents/builtin-weapon-mods.js';

const modSource = (name, system = {}) => ({
  _id: `src-${name}`,
  name,
  type: 'Weapon Mod',
  system: {
    cost: 250,
    slotCost: 1,
    rating: 0,
    grantsSmartlink: false,
    ...system,
  },
});

const weapon = (id, builtInMods, installedModIds = []) => ({
  id,
  type: 'Ranged Weapon',
  system: { builtInMods, installedModIds },
});

const actorWith = (items) => ({
  items: {
    get: (id) => items.find((i) => i.id === id),
    filter: (fn) => items.filter(fn),
  },
});

const sequentialIds = () => {
  let n = 0;
  return () => `new${++n}`;
};

describe('planBuiltInModInstall', () => {
  it('creates free, slotless copies of the built-in mods and links them', () => {
    const gun = weapon('w1', [{ name: 'Test Smart', rating: 0 }]);
    const sources = new Map([
      ['Test Smart', modSource('Test Smart', { grantsSmartlink: true })],
    ]);

    const plan = planBuiltInModInstall(actorWith([gun]), [gun], sources, {
      randomId: sequentialIds(),
    });

    expect(plan.creates).toEqual([
      {
        _id: 'new1',
        name: 'Test Smart',
        type: 'Weapon Mod',
        system: {
          cost: 0,
          slotCost: 0,
          rating: 0,
          grantsSmartlink: true,
        },
      },
    ]);
    expect(plan.updates).toEqual([
      { _id: 'w1', 'system.installedModIds': ['new1'] },
    ]);
    expect(plan.missing).toEqual([]);
  });

  it('applies the rating given by the weapon', () => {
    const gun = weapon('w1', [{ name: 'Test Mount', rating: 2 }]);
    const sources = new Map([['Test Mount', modSource('Test Mount')]]);

    const plan = planBuiltInModInstall(actorWith([gun]), [gun], sources, {
      randomId: sequentialIds(),
    });

    expect(plan.creates[0].system.rating).toBe(2);
  });

  it('reports mods without a source and still links the others', () => {
    const gun = weapon('w1', [
      { name: 'Test Sight', rating: 0 },
      { name: 'Test Unknown', rating: 0 },
    ]);
    const sources = new Map([['Test Sight', modSource('Test Sight')]]);

    const plan = planBuiltInModInstall(actorWith([gun]), [gun], sources, {
      randomId: sequentialIds(),
    });

    expect(plan.creates.map((c) => c.name)).toEqual(['Test Sight']);
    expect(plan.updates).toEqual([
      { _id: 'w1', 'system.installedModIds': ['new1'] },
    ]);
    expect(plan.missing).toEqual(['Test Unknown']);
  });

  it('keeps own mods but drops ids that are foreign or claimed by another weapon', () => {
    const ownMod = { id: 'm-own', type: 'Weapon Mod' };
    const otherMod = { id: 'm-other', type: 'Weapon Mod' };
    const original = weapon('w1', [], ['m-other']);
    const copy = weapon(
      'w2',
      [{ name: 'Test Sight', rating: 0 }],
      ['m-own', 'm-other', 'm-foreign']
    );
    const sources = new Map([['Test Sight', modSource('Test Sight')]]);

    const plan = planBuiltInModInstall(
      actorWith([ownMod, otherMod, original, copy]),
      [copy],
      sources,
      { randomId: sequentialIds() }
    );

    expect(plan.updates).toEqual([
      { _id: 'w2', 'system.installedModIds': ['m-own', 'new1'] },
    ]);
  });

  it('drops shared mod ids even when no built-in mod is found', () => {
    const sharedMod = { id: 'm-shared', type: 'Weapon Mod' };
    const original = weapon('w1', [], ['m-shared']);
    const copy = weapon(
      'w2',
      [{ name: 'Test Unknown', rating: 0 }],
      ['m-shared']
    );

    const plan = planBuiltInModInstall(
      actorWith([sharedMod, original, copy]),
      [copy],
      new Map(),
      { randomId: sequentialIds() }
    );

    expect(plan.updates).toEqual([{ _id: 'w2', 'system.installedModIds': [] }]);
    expect(plan.missing).toEqual(['Test Unknown']);
  });

  it('ignores weapons without built-in mods', () => {
    const gun = weapon('w1', []);

    const plan = planBuiltInModInstall(actorWith([gun]), [gun], new Map(), {
      randomId: sequentialIds(),
    });

    expect(plan).toEqual({ creates: [], updates: [], missing: [] });
  });
});

describe('findWeaponModSources', () => {
  const originalGame = globalThis.game;

  const pack = (entries) => ({
    documentName: 'Item',
    getIndex: async () => entries,
    getDocument: async (id) => ({
      toObject: () => modSource(entries.find((e) => e._id === id).name),
    }),
  });

  beforeEach(() => {
    globalThis.game = {
      ...originalGame,
      items: [
        {
          type: 'Weapon Mod',
          name: 'Testvisier',
          system: { nameEn: 'Test Sight' },
          toObject: () => modSource('Testvisier'),
        },
      ],
      packs: [
        pack([
          { _id: 'p1', name: 'Test Sight', type: 'Weapon Mod', system: {} },
          { _id: 'p2', name: 'Test Stock', type: 'Weapon Mod', system: {} },
          { _id: 'p3', name: 'Test Pad', type: 'Gear', system: {} },
        ]),
      ],
    };
  });

  afterEach(() => {
    globalThis.game = originalGame;
  });

  it('prefers world items and matches by canonical English name', async () => {
    const sources = await findWeaponModSources(['Test Sight', 'Test Stock']);

    expect(sources.get('Test Sight').name).toBe('Testvisier');
    expect(sources.get('Test Stock').name).toBe('Test Stock');
  });

  it('only considers weapon mods', async () => {
    const sources = await findWeaponModSources(['Test Pad']);

    expect(sources.has('Test Pad')).toBe(false);
  });
});
