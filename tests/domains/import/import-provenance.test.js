import { describe, it, expect } from 'vitest';
import {
  createImportKeyAssigner,
  importKeyOf,
  matchImported,
} from '@domains/import/import-provenance.js';
import { SYSTEM_ID } from '@utils/game/system-id.js';
import { IMPORT_FORMAT_VERSION } from '@models/import/import-item.model.js';

const flagged = (key) => ({
  [SYSTEM_ID]: {
    importedBy: {
      module: SYSTEM_ID,
      formatVersion: IMPORT_FORMAT_VERSION,
      key,
    },
  },
});
const doc = (id, type, name, key) => ({
  id,
  type,
  name,
  ...(key ? { flags: flagged(key) } : {}),
});
const data = (type, name, key) => ({ type, name, flags: flagged(key) });

describe('createImportKeyAssigner', () => {
  it('flags the document with the Chummer guid as key', () => {
    const assign = createImportKeyAssigner();
    const item = { name: 'Test Pistol', type: 'Ranged Weapon', system: {} };

    expect(assign(item, 'guid-1')).toEqual({
      ...item,
      flags: flagged('guid-1'),
    });
  });

  it('keeps existing flags of other namespaces and keys', () => {
    const assign = createImportKeyAssigner();
    const item = {
      name: 'Test',
      type: 'Gear',
      flags: { core: { a: 1 }, [SYSTEM_ID]: { other: true } },
    };

    expect(assign(item, 'guid-1').flags).toEqual({
      core: { a: 1 },
      [SYSTEM_ID]: { ...flagged('guid-1')[SYSTEM_ID], other: true },
    });
  });

  it('counts occurrences of type and name for records without guid', () => {
    const assign = createImportKeyAssigner();
    const keys = [
      assign({ name: 'Test', type: 'Gear' }),
      assign({ name: 'Test', type: 'Gear' }, '  '),
      assign({ name: 'Test', type: 'Ammo' }),
      assign({ name: 'Test', type: 'Gear' }, 'guid-1'),
    ].map(importKeyOf);

    expect(keys).toEqual([
      'Gear::Test#0',
      'Gear::Test#1',
      'Ammo::Test#0',
      'guid-1',
    ]);
  });

  it('trims the guid', () => {
    const assign = createImportKeyAssigner();
    expect(importKeyOf(assign({ name: 'T', type: 'Gear' }, ' g '))).toBe('g');
  });

  it('flags each effect with its own key and the keys of its changes', () => {
    const assign = createImportKeyAssigner();
    const change = (key) => ({ key, type: 'add', value: '1' });
    const choice = (set, name) => ({
      [SYSTEM_ID]: { mentorChoice: { set, name } },
    });
    const item = assign({
      name: 'Test Mentor',
      type: 'Mentor',
      effects: [
        { name: 'Test Mentor', changes: [change('a'), change('b')] },
        {
          name: 'Test Choice',
          changes: [change('c')],
          flags: choice('1', 'X'),
        },
        { name: 'Test Extra', flags: { core: { x: 1 } } },
      ],
    });

    expect(item.effects.map((e) => e.flags)).toEqual([
      {
        [SYSTEM_ID]: {
          importedEffect: {
            key: 'effect:Test Mentor#0',
            changeKeys: ['a', 'b'],
          },
        },
      },
      {
        [SYSTEM_ID]: {
          mentorChoice: { set: '1', name: 'X' },
          importedEffect: { key: 'choice:1:X#0', changeKeys: ['c'] },
        },
      },
      {
        core: { x: 1 },
        [SYSTEM_ID]: {
          importedEffect: { key: 'effect:Test Extra#0', changeKeys: [] },
        },
      },
    ]);
  });

  it('numbers effects that would share a key', () => {
    const assign = createImportKeyAssigner();
    const choice = { [SYSTEM_ID]: { mentorChoice: { set: '1', name: '' } } };
    const item = assign({
      name: 'Test Mentor',
      type: 'Mentor',
      effects: [
        { name: 'Test Mentor', changes: [] },
        { name: 'Test Mentor', changes: [], flags: choice },
        { name: 'Test Mentor', changes: [], flags: choice },
        { name: 'Test Mentor', changes: [] },
      ],
    });

    expect(
      item.effects.map((e) => e.flags[SYSTEM_ID].importedEffect.key)
    ).toEqual([
      'effect:Test Mentor#0',
      'choice:1:#0',
      'choice:1:#1',
      'effect:Test Mentor#1',
    ]);
  });

  it('leaves documents without effects without an effects list', () => {
    const assign = createImportKeyAssigner();
    expect(assign({ name: 'T', type: 'Gear' })).not.toHaveProperty('effects');
  });
});

describe('importKeyOf', () => {
  it('returns undefined for documents without import flag', () => {
    expect(importKeyOf({ name: 'Test' })).toBeUndefined();
    expect(importKeyOf({ flags: { [SYSTEM_ID]: {} } })).toBeUndefined();
    expect(importKeyOf({ flags: { core: {} } })).toBeUndefined();
  });
});

/**
 * @param {object[]} existing
 * @param {object[]} imported
 * @param {{ matched?: Array<[number, number]>, toCreate?: number[], toDelete?: number[] }} indices
 * @returns {object}
 */
function planOf(
  existing,
  imported,
  { matched = [], toCreate = [], toDelete = [] }
) {
  return {
    matched: matched.map(([e, i]) => [existing[e], imported[i]]),
    toCreate: toCreate.map((i) => imported[i]),
    toDelete: toDelete.map((e) => existing[e]),
  };
}

describe('matchImported', () => {
  it.each([
    [
      'matches flagged documents by key even when renamed',
      [doc('i1', 'Gear', 'Umbenannt', 'g1')],
      [data('Gear', 'Test', 'g1')],
      { matched: [[0, 0]] },
    ],
    [
      'adopts unflagged documents by type and name',
      [doc('i1', 'Gear', 'Test')],
      [data('Gear', 'Test', 'g1')],
      { matched: [[0, 0]] },
    ],
    [
      'adopts flagged documents whose key changed by type and name',
      [doc('i1', 'Gear', 'Test', 'old')],
      [data('Gear', 'Test', 'new')],
      { matched: [[0, 0]] },
    ],
    [
      'prefers the key match over an earlier same-named document',
      [doc('a', 'Gear', 'Test', 'g1'), doc('b', 'Gear', 'Test', 'g2')],
      [data('Gear', 'Test', 'g2'), data('Gear', 'Test', 'g3')],
      {
        matched: [
          [1, 0],
          [0, 1],
        ],
      },
    ],
    [
      'keeps unflagged leftovers and deletes flagged leftovers',
      [doc('manual', 'Gear', 'Manual'), doc('gone', 'Gear', 'Gone', 'g1')],
      [],
      { toDelete: [1] },
    ],
    [
      'creates imported documents without counterpart',
      [doc('i1', 'Gear', 'Test')],
      [data('Gear', 'Test', 'g1'), data('Gear', 'Test', 'g2')],
      { matched: [[0, 0]], toCreate: [1] },
    ],
    [
      'does not adopt a document a second time after its key matched',
      [doc('a', 'Gear', 'Test', 'g1')],
      [data('Gear', 'Test', 'g1'), data('Gear', 'Test', 'g2')],
      { matched: [[0, 0]], toCreate: [1] },
    ],
    [
      'does not match a key whose record now maps to another type',
      [doc('old', 'Item', 'Test Rounds', 'g1')],
      [data('Ammo', 'Test Rounds', 'g1')],
      { toCreate: [0], toDelete: [0] },
    ],
    [
      'does not confuse documents of the same name but different type',
      [doc('i1', 'Weapon Mod', 'Test', 'g1')],
      [data('Gear', 'Test', 'g2')],
      { toCreate: [0], toDelete: [0] },
    ],
    [
      'keeps a duplicated flagged document as Foundry-only',
      [doc('a', 'Gear', 'Test', 'g1'), doc('copy', 'Gear', 'Copy', 'g1')],
      [data('Gear', 'Test', 'g1')],
      { matched: [[0, 0]] },
    ],
  ])('%s', (_title, existing, imported, indices) => {
    expect(matchImported(existing, imported)).toEqual(
      planOf(existing, imported, indices)
    );
  });
});
