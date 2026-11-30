import { describe, it, expect } from 'vitest';
import {
  planGenericItemSync,
  planSkillSync,
  withoutInvalidDeletes,
} from '@domains/import/sync-character.js';
import { SYSTEM_ID } from '@utils/game/system-id.js';

const flags = (key) => ({
  [SYSTEM_ID]: {
    importedBy: { module: SYSTEM_ID, formatVersion: 1, key },
  },
});

describe('planGenericItemSync', () => {
  it('updates matched items with Chummer values and keeps runtime state', () => {
    const existing = [
      {
        id: 'i1',
        name: 'Test Pistol',
        type: 'Ranged Weapon',
        system: { currentAmmo: 3 },
        flags: flags('g1'),
      },
    ];
    const imported = [
      {
        name: 'Test Pistol',
        type: 'Ranged Weapon',
        system: {
          damage: 6,
          currentAmmo: 15,
          loadedAmmoId: '',
          installedModIds: [],
          hasCustomName: false,
          equipped: false,
          selectedChoices: {},
        },
        effects: [{ name: 'Test Effect' }],
        flags: flags('g1'),
      },
    ];

    expect(planGenericItemSync(existing, imported)).toEqual({
      toCreate: [],
      toUpdate: [
        {
          _id: 'i1',
          name: 'Test Pistol',
          system: { damage: 6 },
          flags: flags('g1'),
        },
      ],
      toDeleteIds: [],
    });
  });

  it('keeps the custom name of a matched item', () => {
    const existing = [
      {
        id: 'i1',
        name: 'Meine Knarre',
        type: 'Ranged Weapon',
        system: { hasCustomName: true },
        flags: flags('g1'),
      },
    ];
    const imported = [
      {
        name: 'Test Pistol',
        type: 'Ranged Weapon',
        system: { damage: 6 },
        flags: flags('g1'),
      },
    ];

    expect(planGenericItemSync(existing, imported).toUpdate).toEqual([
      { _id: 'i1', system: { damage: 6 }, flags: flags('g1') },
    ]);
  });

  it('creates unmatched imports, deletes flagged leftovers, keeps manual items', () => {
    const existing = [
      { id: 'manual', name: 'Manual', type: 'Gear', system: {} },
      {
        id: 'gone',
        name: 'Gone',
        type: 'Gear',
        system: {},
        flags: flags('g0'),
      },
    ];
    const imported = [
      { name: 'New', type: 'Gear', system: {}, flags: flags('g1') },
    ];

    expect(planGenericItemSync(existing, imported)).toEqual({
      toCreate: imported,
      toUpdate: [],
      toDeleteIds: ['gone'],
    });
  });

  it('adopts unflagged items of earlier imports by type and name', () => {
    const existing = [{ id: 'i1', name: 'Test', type: 'Gear', system: {} }];
    const imported = [
      { name: 'Test', type: 'Gear', system: { rating: 2 }, flags: flags('g1') },
    ];

    expect(planGenericItemSync(existing, imported).toUpdate).toEqual([
      { _id: 'i1', name: 'Test', system: { rating: 2 }, flags: flags('g1') },
    ]);
  });
});

describe('planSkillSync', () => {
  it('updates rating and specialization for matched active skills', () => {
    const existing = [
      {
        id: 's1',
        name: 'Pistols',
        type: 'Skill',
        system: { type: 'active', rating: 2, specialization: '' },
      },
    ];
    const imported = [
      {
        name: 'Pistols',
        type: 'Skill',
        system: { type: 'active', rating: 4, specialization: 'Heavy Pistols' },
      },
    ];
    const plan = planSkillSync(existing, imported);
    expect(plan.toUpdate).toEqual([
      {
        _id: 's1',
        'system.rating': 4,
        'system.specialization': 'Heavy Pistols',
      },
    ]);
    expect(plan.toCreate).toEqual([]);
    expect(plan.toDeleteIds).toEqual([]);
  });

  it('creates skills missing on the actor', () => {
    const existing = [];
    const imported = [
      {
        name: 'Pistols',
        type: 'Skill',
        system: { type: 'active', rating: 1, specialization: '' },
      },
    ];
    const plan = planSkillSync(existing, imported);
    expect(plan.toCreate).toEqual(imported);
  });

  it('never deletes active skills absent from the import', () => {
    const existing = [
      {
        id: 's1',
        name: 'Pistols',
        type: 'Skill',
        system: { type: 'active', rating: 0, specialization: '' },
      },
    ];
    const plan = planSkillSync(existing, []);
    expect(plan.toDeleteIds).toEqual([]);
  });

  it('deletes knowledge skills absent from the import', () => {
    const existing = [
      {
        id: 's1',
        name: 'Chemie',
        type: 'Skill',
        system: { type: 'knowledge', rating: 2, specialization: '' },
      },
    ];
    const plan = planSkillSync(existing, []);
    expect(plan.toDeleteIds).toEqual(['s1']);
  });

  it('keeps knowledge skills that are still imported', () => {
    const existing = [
      {
        id: 's1',
        name: 'Chemie',
        type: 'Skill',
        system: { type: 'knowledge', rating: 2, specialization: '' },
      },
    ];
    const imported = [
      {
        name: 'Chemie',
        type: 'Skill',
        system: { type: 'knowledge', rating: 3 },
      },
    ];
    const plan = planSkillSync(existing, imported);
    expect(plan.toDeleteIds).toEqual([]);
    expect(plan.toUpdate).toEqual([
      { _id: 's1', 'system.rating': 3, 'system.specialization': '' },
    ]);
  });

  it('ignores non-skill items on the actor', () => {
    const existing = [{ id: 'g1', name: 'Pistols', type: 'Gear' }];
    const imported = [
      {
        name: 'Pistols',
        type: 'Skill',
        system: { type: 'active', rating: 1, specialization: '' },
      },
    ];
    const plan = planSkillSync(existing, imported);
    expect(plan.toCreate).toEqual(imported);
  });
});

describe('withoutInvalidDeletes', () => {
  const existing = [
    { id: 'a', name: 'Test Pistol', type: 'Ranged Weapon', flags: flags('g1') },
    {
      id: 'b',
      name: 'Renamed Rifle',
      type: 'Ranged Weapon',
      flags: flags('g2'),
    },
    { id: 'c', name: 'Test Knife', type: 'Melee Weapon', flags: flags('') },
    { id: 'd', name: 'Gone Item', type: 'Item', flags: flags('g4') },
  ];

  it('keeps items whose import key belongs to a rejected record', () => {
    expect(
      withoutInvalidDeletes(['b', 'd'], existing, [
        { name: 'Test Rifle', key: 'g2' },
      ])
    ).toEqual(['d']);
  });

  it('keeps items by name when the rejected record has no key', () => {
    expect(
      withoutInvalidDeletes(['c', 'd'], existing, [
        { name: 'Test Knife', key: '' },
      ])
    ).toEqual(['d']);
  });

  it('matches by the plain name, not the display label', () => {
    expect(
      withoutInvalidDeletes(['c', 'd'], existing, [
        { name: 'Test Knife', key: '', label: 'Test Holster: Test Knife' },
      ])
    ).toEqual(['d']);
  });

  it('keeps items named like the fallback of an unnamed rejected record', () => {
    const unnamed = [
      {
        id: 'u',
        name: 'Unnamed Implant',
        type: 'Implant',
        flags: flags('Implant::Unnamed Implant#0'),
      },
    ];
    expect(
      withoutInvalidDeletes(['u'], unnamed, [
        { name: 'Unnamed Implant', key: '' },
      ])
    ).toEqual([]);
  });

  it('does not match by name when the rejected record has a key', () => {
    const twins = [
      {
        id: 'sold',
        name: 'Test Pistol',
        type: 'Ranged Weapon',
        flags: flags('g1'),
      },
      {
        id: 'kept',
        name: 'Test Pistol',
        type: 'Ranged Weapon',
        flags: flags('g5'),
      },
    ];
    expect(
      withoutInvalidDeletes(['sold', 'kept'], twins, [
        { name: 'Test Pistol', key: 'g5' },
      ])
    ).toEqual(['sold']);
  });

  it('deletes as planned without rejected records', () => {
    expect(withoutInvalidDeletes(['a', 'd'], existing, [])).toEqual(['a', 'd']);
  });
});
