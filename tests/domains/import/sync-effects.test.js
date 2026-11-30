import { describe, it, expect, vi } from 'vitest';
import {
  applyItemEffectSync,
  planEffectSync,
  planItemEffectSync,
} from '@domains/import/sync-effects.js';
import { createImportKeyAssigner } from '@domains/import/import-provenance.js';
import { SYSTEM_ID } from '@utils/game/system-id.js';
import { useSystemApi } from '../../helpers/system-api.js';

useSystemApi();

const change = (key, value = '1') => ({ key, type: 'add', value });
const imported = (key, changes, extra = {}) => ({
  name: `Test ${key}`,
  img: 'icons/svg/aura.svg',
  changes,
  disabled: false,
  transfer: true,
  ...extra,
  flags: {
    ...extra.flags,
    [SYSTEM_ID]: {
      ...extra.flags?.[SYSTEM_ID],
      importedEffect: { key, changeKeys: changes.map((c) => c.key) },
    },
  },
});
const existing = (id, data, overrides = {}) => ({
  ...data,
  id,
  ...overrides,
});
const choiceFlag = (set, name) => ({
  [SYSTEM_ID]: { mentorChoice: { set, name } },
});

describe('planEffectSync', () => {
  it('replaces imported changes and keeps own changes and the disabled state', () => {
    const old = imported('effect#0', [change('a', '1'), change('b', '2')]);
    const current = existing('e1', old, {
      name: 'Renamed',
      disabled: true,
      changes: [change('a', '5'), change('own', '3')],
    });
    const next = imported('effect#0', [change('a', '2'), change('c', '4')]);

    expect(planEffectSync([current], [next], {})).toEqual({
      toCreate: [],
      toUpdate: [
        {
          _id: 'e1',
          name: next.name,
          img: next.img,
          transfer: true,
          changes: [change('own', '3'), change('a', '2'), change('c', '4')],
          flags: next.flags,
        },
      ],
      toDeleteIds: [],
    });
  });

  it('creates new imported effects and deletes dropped ones', () => {
    const dropped = existing('e1', imported('effect#1', [change('a')]));
    const manual = { id: 'e2', name: 'Own', changes: [change('x')] };
    const next = imported('effect#0', [change('b')]);

    expect(planEffectSync([dropped, manual], [next], {})).toEqual({
      toCreate: [next],
      toUpdate: [],
      toDeleteIds: ['e1'],
    });
  });

  it('adopts effects of earlier imports by name and replaces all their changes', () => {
    const legacy = {
      id: 'e1',
      name: 'Test effect#0',
      disabled: true,
      changes: [change('a')],
    };
    const next = imported('effect#0', [change('b')]);

    expect(planEffectSync([legacy], [next], {}).toUpdate).toEqual([
      expect.objectContaining({ _id: 'e1', changes: [change('b')] }),
    ]);
  });

  it('adopts earlier mentor choice effects by set and name', () => {
    const legacy = {
      id: 'e1',
      name: 'Test Mentor',
      changes: [change('a')],
      flags: choiceFlag('1', 'X'),
    };
    const base = {
      id: 'e2',
      name: 'Test Mentor',
      changes: [change('b')],
    };
    const nextBase = imported('effect#0', [change('b')], {
      name: 'Test Mentor',
    });
    const nextChoice = imported('choice:1:X', [change('c')], {
      name: 'Test Mentor',
      flags: choiceFlag('1', 'X'),
    });

    const plan = planEffectSync([legacy, base], [nextBase, nextChoice], {});

    expect(plan.toUpdate.map((u) => [u._id, u.changes])).toEqual([
      ['e2', [change('b')]],
      ['e1', [change('c')]],
    ]);
    expect(plan.toCreate).toEqual([]);
  });

  it('leaves manual effects without a matching name alone', () => {
    const manual = {
      id: 'e1',
      name: 'Own',
      changes: [change('x')],
      flags: { core: { x: 1 } },
    };
    const next = imported('effect#0', [change('b')]);

    const plan = planEffectSync([manual], [next], {});

    expect(plan.toUpdate).toEqual([]);
    expect(plan.toDeleteIds).toEqual([]);
    expect(plan.toCreate).toEqual([next]);
  });

  it('enables a new mentor choice effect that is already selected', () => {
    const picked = imported('choice:1:X', [change('a')], {
      disabled: true,
      flags: choiceFlag('1', 'X'),
    });
    const other = imported('choice:1:Y', [change('b')], {
      disabled: true,
      flags: choiceFlag('1', 'Y'),
    });

    const plan = planEffectSync([], [picked, other], { 1: 'X' });

    expect(plan.toCreate.map((e) => e.disabled)).toEqual([false, true]);
  });

  it('keeps effects of earlier imports that no longer appear', () => {
    const legacy = {
      id: 'e1',
      name: 'Gone',
      changes: [],
      flags: { core: { x: 1 } },
    };

    expect(planEffectSync([legacy], [], {}).toDeleteIds).toEqual([]);
  });

  it('adopts no earlier mentor choice of another set or name', () => {
    const legacy = (id, set, name) => ({
      id,
      name: 'Test Mentor',
      changes: [change('a')],
      flags: choiceFlag(set, name),
    });
    const next = (set, name) =>
      imported(`choice:${set}:${name}`, [change('b')], {
        name: 'Test Mentor',
        flags: choiceFlag(set, name),
      });

    const plan = planEffectSync(
      [legacy('e1', '1', 'X'), legacy('e2', '2', 'Y')],
      [next('2', 'X'), next('1', 'Y')],
      {}
    );

    expect(plan.toUpdate).toEqual([]);
    expect(plan.toCreate).toHaveLength(2);
  });

  it('never adopts an imported effect a second time by name', () => {
    const old = existing('e1', imported('effect#1', [change('a')]), {
      name: 'Test Same',
    });
    const next = imported('effect#0', [change('b')], { name: 'Test Same' });

    expect(planEffectSync([old], [next], {})).toEqual({
      toCreate: [next],
      toUpdate: [],
      toDeleteIds: ['e1'],
    });
  });
});

describe('planItemEffectSync', () => {
  const flags = (key) => ({ [SYSTEM_ID]: { importedBy: { key } } });

  it('plans effect changes for matched items only', () => {
    const item = {
      id: 'i1',
      name: 'Test Quality',
      type: 'Quality',
      system: {},
      flags: flags('g1'),
      effects: { contents: [] },
    };
    const unchanged = {
      id: 'i2',
      name: 'Test Pistol',
      type: 'Ranged Weapon',
      system: {},
      flags: flags('g2'),
      effects: { contents: [] },
    };
    const next = imported('effect#0', [change('a')]);

    expect(
      planItemEffectSync(
        [item, unchanged],
        [
          { ...item, effects: [next] },
          { ...unchanged, effects: undefined },
          { name: 'New', type: 'Gear', system: {}, flags: flags('g3') },
        ]
      )
    ).toEqual([
      { itemId: 'i1', toCreate: [next], toUpdate: [], toDeleteIds: [] },
    ]);
  });

  it('reads the existing effects of a document collection and the mentor selection', () => {
    const current = existing('e1', imported('choice:1:X', [change('a')]), {
      flags: {
        [SYSTEM_ID]: {
          mentorChoice: { set: '1', name: 'X' },
          importedEffect: { key: 'choice:1:X', changeKeys: ['a'] },
        },
      },
    });
    const mentor = {
      id: 'm1',
      name: 'Test Mentor',
      type: 'Mentor',
      system: { selectedChoices: { 1: 'Y' } },
      flags: flags('g1'),
      effects: { contents: [current] },
    };
    const added = imported('choice:1:Y', [change('b')], {
      disabled: true,
      flags: choiceFlag('1', 'Y'),
    });

    const [plan] = planItemEffectSync(
      [mentor],
      [{ ...mentor, effects: [added] }]
    );

    expect(plan.toCreate.map((e) => e.disabled)).toEqual([false]);
    expect(plan.toDeleteIds).toEqual(['e1']);
  });
});

describe('re-importing effects with identical choices', () => {
  const mentorData = () =>
    createImportKeyAssigner()(
      {
        name: 'Test Mentor',
        type: 'Mentor',
        system: { selectedChoices: {} },
        effects: [1, 2].map(() => ({
          name: 'Test Mentor',
          changes: [change('a')],
          disabled: true,
          flags: choiceFlag('1', ''),
        })),
      },
      'g-mentor'
    );
  const asDocument = (data, ids) => ({
    ...data,
    id: 'm1',
    effects: { contents: data.effects.map((e, i) => ({ ...e, id: ids[i] })) },
  });

  it('keeps one effect per choice over repeated re-imports', () => {
    let mentor = asDocument(mentorData(), ['e1', 'e2']);

    for (let round = 0; round < 2; round++) {
      const [plan] = planItemEffectSync([mentor], [mentorData()]);

      expect(plan.toCreate).toEqual([]);
      expect(plan.toDeleteIds).toEqual([]);
      expect(plan.toUpdate.map((u) => u._id)).toEqual(['e1', 'e2']);
      mentor = asDocument(mentorData(), ['e1', 'e2']);
    }
  });
});

describe('applyItemEffectSync', () => {
  it('deletes, updates and creates the effects of each planned item', async () => {
    const calls = [];
    const record = (op) =>
      vi.fn(async (_type, data) => {
        calls.push([op, data]);
        return [];
      });
    const item = {
      deleteEmbeddedDocuments: record('delete'),
      updateEmbeddedDocuments: record('update'),
      createEmbeddedDocuments: record('create'),
    };
    const actor = {
      items: { get: vi.fn((id) => (id === 'i1' ? item : undefined)) },
    };

    await applyItemEffectSync(actor, [
      {
        itemId: 'i1',
        toCreate: [{ name: 'New' }],
        toUpdate: [{ _id: 'e2' }],
        toDeleteIds: ['e1'],
      },
      {
        itemId: 'gone',
        toCreate: [{ name: 'X' }],
        toUpdate: [],
        toDeleteIds: [],
      },
    ]);

    expect(calls).toEqual([
      ['delete', ['e1']],
      ['update', [{ _id: 'e2' }]],
      ['create', [{ name: 'New' }]],
    ]);
    expect(item.deleteEmbeddedDocuments).toHaveBeenCalledWith('ActiveEffect', [
      'e1',
    ]);
    expect(item.updateEmbeddedDocuments).toHaveBeenCalledWith('ActiveEffect', [
      { _id: 'e2' },
    ]);
    expect(item.createEmbeddedDocuments).toHaveBeenCalledWith('ActiveEffect', [
      { name: 'New' },
    ]);
  });

  it('skips empty operations', async () => {
    const item = {
      deleteEmbeddedDocuments: vi.fn(),
      updateEmbeddedDocuments: vi.fn(),
      createEmbeddedDocuments: vi.fn(),
    };
    const actor = { items: { get: () => item } };

    await applyItemEffectSync(actor, [
      { itemId: 'i1', toCreate: [], toUpdate: [], toDeleteIds: [] },
    ]);

    expect(item.deleteEmbeddedDocuments).not.toHaveBeenCalled();
    expect(item.updateEmbeddedDocuments).not.toHaveBeenCalled();
    expect(item.createEmbeddedDocuments).not.toHaveBeenCalled();
  });
});
