import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import {
  buildReimportSystemUpdate,
  planConnectionSync,
  planDescriptionSync,
  removedConnections,
  resolveConnections,
} from '@domains/import/reimport-update.js';

class ForcedReplacementStub {
  constructor(value) {
    this.value = value;
  }

  static create(value) {
    return new ForcedReplacementStub(value);
  }
}

const contact = (name, extra = {}) => ({
  name,
  archetype: '',
  connection: 2,
  groupConnection: 0,
  loyalty: 3,
  type: 'Contact',
  notes: '',
  ...extra,
});

const sync = (existing, imported, keepKeys = []) =>
  resolveConnections(planConnectionSync(existing, imported), keepKeys);

let originalOperators;

beforeAll(() => {
  originalOperators = globalThis.foundry.data.operators;
  globalThis.foundry.data.operators = {
    ForcedReplacement: ForcedReplacementStub,
  };
});

afterAll(() => {
  globalThis.foundry.data.operators = originalOperators;
});

describe('planConnectionSync + resolveConnections', () => {
  it('drops contacts removed in Chummer', () => {
    const existing = {
      c0: contact('Test Fixer'),
      c1: contact('Test Doc'),
      c2: contact('Test Fence'),
    };
    const imported = { c0: contact('Test Fixer'), c1: contact('Test Doc') };

    expect(Object.keys(sync(existing, imported))).toEqual(['c0', 'c1']);
  });

  it('keeps Foundry notes of contacts matched by type and name', () => {
    const existing = {
      abc: contact('Test Fixer', { notes: 'owes us one' }),
      def: contact('Test Doc', { notes: 'cheap' }),
    };
    const imported = {
      c0: contact('Test Doc', { loyalty: 5 }),
      c1: contact('Test Fixer'),
    };

    const result = sync(existing, imported);

    expect(result.c0).toEqual(
      contact('Test Doc', { loyalty: 5, notes: 'cheap' })
    );
    expect(result.c1.notes).toBe('owes us one');
  });

  it('matches names ignoring case and surrounding whitespace', () => {
    const existing = { a: contact(' test fixer ', { notes: 'foundry' }) };
    const imported = { c0: contact('Test Fixer') };

    expect(sync(existing, imported).c0.notes).toBe('foundry');
  });

  it('does not match a contact and an enemy with the same name', () => {
    const existing = { a: contact('Test Rival', { notes: 'friend' }) };
    const imported = { c0: contact('Test Rival', { type: 'Enemy' }) };
    const plan = planConnectionSync(existing, imported);

    expect(resolveConnections(plan, []).c0.notes).toBe('');
    expect(removedConnections(plan)).toEqual([
      { key: 'a', name: 'Test Rival', notes: 'friend' },
    ]);
  });

  it('assigns notes of same-named contacts in order', () => {
    const existing = {
      a: contact('Test Twin', { notes: 'first' }),
      b: contact('Test Twin', { notes: 'second' }),
    };
    const imported = {
      c0: contact('Test Twin'),
      c1: contact('Test Twin'),
      c2: contact('Test Twin'),
    };

    expect(Object.values(sync(existing, imported)).map((c) => c.notes)).toEqual(
      ['first', 'second', '']
    );
  });

  it('gives a new contact empty notes when nothing shares its name', () => {
    const existing = { a: contact('Test Fixer', { notes: 'foundry' }) };
    const imported = { c0: contact('Test Newcomer') };

    expect(sync(existing, imported).c0.notes).toBe('');
  });

  it('keeps an imported note over an existing one', () => {
    const existing = { a: contact('Test Fixer', { notes: 'foundry' }) };
    const imported = { c0: contact('Test Fixer', { notes: 'chummer' }) };

    expect(sync(existing, imported).c0.notes).toBe('chummer');
  });

  it('handles actors and imports without connections', () => {
    expect(sync(undefined, undefined)).toEqual({});
    expect(sync({ a: contact('Test Fixer') }, undefined)).toEqual({});
  });

  it('keeps the chosen removed contacts and marks them as kept', () => {
    const fence = contact('Test Fence', { notes: 'shady' });
    const existing = { a: contact('Test Fixer'), b: fence };
    const imported = { c0: contact('Test Fixer') };

    expect(sync(existing, imported, ['b'])).toEqual({
      c0: contact('Test Fixer'),
      b: { ...fence, keepOnReimport: true },
    });
  });

  it('silently keeps contacts kept on an earlier re-import', () => {
    const kept = contact('Test Fence', {
      notes: 'shady',
      keepOnReimport: true,
    });
    const plan = planConnectionSync({ b: kept }, {});

    expect(removedConnections(plan)).toEqual([]);
    expect(resolveConnections(plan, [])).toEqual({ b: kept });
  });

  it('resets the kept mark when the contact is back in Chummer', () => {
    const existing = {
      b: contact('Test Fence', { notes: 'shady', keepOnReimport: true }),
    };
    const imported = { c0: contact('Test Fence') };

    expect(sync(existing, imported)).toEqual({
      c0: contact('Test Fence', { notes: 'shady' }),
    });
  });

  it('moves a kept contact to a free key when the import uses its key', () => {
    const fence = contact('Test Fence', { notes: 'shady' });
    const existing = { c0: fence, 'c0-1': contact('Test X') };
    const imported = { c0: contact('Test Fixer'), 'c0-1': contact('Test X') };

    expect(sync(existing, imported, ['c0'])).toEqual({
      c0: contact('Test Fixer'),
      'c0-1': contact('Test X'),
      'c0-2': { ...fence, keepOnReimport: true },
    });
  });

  it('ignores kept keys that are not on the actor', () => {
    const imported = { c0: contact('Test Fixer') };

    expect(Object.keys(sync({}, imported, ['zz']))).toEqual(['c0']);
  });

  it('does not mutate the imported connections', () => {
    const imported = { c0: contact('Test Fixer') };

    sync({ a: contact('Test Fixer', { notes: 'x' }) }, imported);

    expect(imported.c0.notes).toBe('');
  });
});

describe('removedConnections', () => {
  it('lists unmatched contacts with and without notes', () => {
    const existing = {
      a: contact('Test Fixer', { notes: 'owes us one' }),
      b: contact('Test Fence', { notes: 'shady' }),
      c: contact('Test Bartender'),
    };
    const plan = planConnectionSync(existing, { c0: contact('Test Fixer') });

    expect(removedConnections(plan)).toEqual([
      { key: 'b', name: 'Test Fence', notes: 'shady' },
      { key: 'c', name: 'Test Bartender', notes: '' },
    ]);
  });

  it('skips contacts kept on an earlier re-import', () => {
    const plan = planConnectionSync(
      { a: contact('Test Fence', { keepOnReimport: true }) },
      {}
    );

    expect(removedConnections(plan)).toEqual([]);
  });

  it('drops unnamed contacts without notes without asking', () => {
    const plan = planConnectionSync(
      {
        a: contact(''),
        b: contact('  '),
        c: contact('', { notes: 'unnamed but noted' }),
      },
      {}
    );

    expect(removedConnections(plan)).toEqual([
      { key: 'c', name: '', notes: 'unnamed but noted' },
    ]);
    expect(resolveConnections(plan, [])).toEqual({});
  });

  it('treats surplus same-named contacts as removed', () => {
    const existing = {
      a: contact('Test Twin', { notes: 'first' }),
      b: contact('Test Twin', { notes: 'second' }),
    };
    const plan = planConnectionSync(existing, { c0: contact('Test Twin') });

    expect(removedConnections(plan)).toEqual([
      { key: 'b', name: 'Test Twin', notes: 'second' },
    ]);
  });
});

describe('planDescriptionSync', () => {
  const desc = (bio, notes) => ({ descriptionAndNotes: { bio, notes } });
  const stored = (bio, notes) => ({ bio, notes });

  it.each([
    {
      label: 'takes Chummer silently when Foundry is empty or equal',
      foundry: desc('', 'same'),
      chummer: desc('bio', 'same'),
      last: undefined,
      expected: { keep: [], conflicts: [] },
    },
    {
      label:
        'takes Chummer silently when only Chummer changed since the last import',
      foundry: desc('old bio', 'x'),
      chummer: desc('new bio', 'x'),
      last: stored('old bio', 'x'),
      expected: { keep: [], conflicts: [] },
    },
    {
      label:
        'keeps Foundry silently when only Foundry changed since the last import',
      foundry: desc('own bio', 'x'),
      chummer: desc('bio', 'x'),
      last: stored('bio', 'x'),
      expected: { keep: ['bio'], conflicts: [] },
    },
    {
      label: 'reports a conflict when both sides changed since the last import',
      foundry: desc('own bio', 'x'),
      chummer: desc('new bio', 'x'),
      last: stored('old bio', 'x'),
      expected: { keep: [], conflicts: ['bio'] },
    },
    {
      label:
        'reports a conflict for differing texts without a stored import state',
      foundry: desc('own bio', 'own'),
      chummer: desc('bio', ''),
      last: undefined,
      expected: { keep: [], conflicts: ['bio', 'notes'] },
    },
    {
      label: 'reports a conflict when the stored state lacks the field',
      foundry: desc('own bio', ''),
      chummer: desc('bio', ''),
      last: { notes: '' },
      expected: { keep: [], conflicts: ['bio'] },
    },
    {
      label: 'reports a conflict when the import lacks a text Foundry has',
      foundry: desc('own bio', ''),
      chummer: {},
      last: undefined,
      expected: { keep: [], conflicts: ['bio'] },
    },
    {
      label:
        'treats a missing imported text as empty when comparing with the stored state',
      foundry: desc('own bio', ''),
      chummer: {},
      last: stored('', ''),
      expected: { keep: ['bio'], conflicts: [] },
    },
    {
      label: 'keeps a text cleared in Foundry when Chummer is unchanged',
      foundry: desc('', 'x'),
      chummer: desc('bio', 'x'),
      last: stored('bio', 'x'),
      expected: { keep: ['bio'], conflicts: [] },
    },
    {
      label: 'reports a conflict when Foundry cleared a text Chummer changed',
      foundry: desc('', 'x'),
      chummer: desc('new bio', 'x'),
      last: stored('old bio', 'x'),
      expected: { keep: [], conflicts: ['bio'] },
    },
    {
      label: 'fills a text that was empty on the last import too',
      foundry: desc('', 'x'),
      chummer: desc('new bio', 'x'),
      last: stored('', 'x'),
      expected: { keep: [], conflicts: [] },
    },
    {
      label: 'handles systems without description',
      foundry: {},
      chummer: {},
      last: undefined,
      expected: { keep: [], conflicts: [] },
    },
  ])('$label', ({ foundry, chummer, last, expected }) => {
    expect(planDescriptionSync(foundry, chummer, last)).toEqual(expected);
  });
});

describe('buildReimportSystemUpdate', () => {
  it('replaces connections as a whole', () => {
    const connections = { c0: contact('Test Fixer') };

    const update = buildReimportSystemUpdate(
      { connections: { c9: contact('Old') } },
      { connections, keepDescriptionFields: [] }
    );

    expect(update.connections).toBeInstanceOf(ForcedReplacementStub);
    expect(update.connections.value).toBe(connections);
  });

  it('does not touch the condition monitor so damage taken in play survives', () => {
    const imported = {
      conditionMonitor: { physical: { value: 0 }, stun: { value: 0 } },
    };

    const update = buildReimportSystemUpdate(imported, {
      connections: {},
      keepDescriptionFields: [],
    });

    expect(update).not.toHaveProperty('conditionMonitor');
    expect(imported).toHaveProperty('conditionMonitor');
  });

  it('keeps the current Edge so Edge spent in play survives', () => {
    const imported = { sheetStats: { EDGE: 5, CURRENTEDGE: 5, BODY: 3 } };

    const update = buildReimportSystemUpdate(imported, {
      connections: {},
      keepDescriptionFields: [],
    });

    expect(update.sheetStats).toEqual({ EDGE: 5, BODY: 3 });
    expect(imported.sheetStats.CURRENTEDGE).toBe(5);
  });

  it('leaves the stats out when the import has none', () => {
    const update = buildReimportSystemUpdate(
      {},
      { connections: {}, keepDescriptionFields: [] }
    );

    expect(update).not.toHaveProperty('sheetStats');
  });

  it('leaves the kept description fields out of the update', () => {
    const imported = {
      descriptionAndNotes: { metatype: 'Elf', bio: 'bio', notes: 'notes' },
    };

    const update = buildReimportSystemUpdate(imported, {
      connections: {},
      keepDescriptionFields: ['bio'],
    });

    expect(update.descriptionAndNotes).toEqual({
      metatype: 'Elf',
      notes: 'notes',
    });
    expect(imported.descriptionAndNotes.bio).toBe('bio');
  });

  it('passes all other imported fields through unchanged', () => {
    const imported = {
      metaData: { karma: 7, nuyen: 1500 },
      magic: { tradition: 'HERMETIC' },
      descriptionAndNotes: { bio: 'bio' },
    };

    const update = buildReimportSystemUpdate(imported, {
      connections: {},
      keepDescriptionFields: [],
    });

    expect(update.metaData).toEqual({ karma: 7, nuyen: 1500 });
    expect(update.magic).toEqual({ tradition: 'HERMETIC' });
    expect(update.descriptionAndNotes).toEqual({ bio: 'bio' });
  });
});
