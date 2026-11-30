import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  buildExistingItemIndex,
  resolveExistingItemId,
  buildUpdatePayload,
} from '@domains/import/pack-item-match.js';

describe('buildExistingItemIndex', () => {
  let warnSpy;

  beforeEach(() => {
    warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    warnSpy.mockRestore();
  });

  it('indexes entries by lowercased name and by chummerId', () => {
    const index = buildExistingItemIndex([
      { _id: 'id-1', name: 'Clothing', system: { chummerId: 'guid-1' } },
    ]);
    expect(index.byName.get('clothing')).toEqual(['id-1']);
    expect(index.byGuid.get('guid-1')).toBe('id-1');
  });

  it('also indexes the English name of a translated item', () => {
    const index = buildExistingItemIndex([
      {
        _id: 'id-1',
        name: 'Panzerweste',
        system: { nameEn: 'Armor Vest' },
      },
    ]);
    expect(resolveExistingItemId('', 'Armor Vest', index)).toBe('id-1');
    expect(resolveExistingItemId('', 'Panzerweste', index)).toBe('id-1');
  });

  it('does not warn when the English name equals the name', () => {
    buildExistingItemIndex([
      { _id: 'id-1', name: 'Clothing', system: { nameEn: 'clothing' } },
    ]);
    expect(warnSpy).not.toHaveBeenCalled();
  });

  it('prefers a name over an English name of another item', () => {
    const index = buildExistingItemIndex([
      { _id: 'id-1', name: 'Panzerweste', system: { nameEn: 'Clothing' } },
      { _id: 'id-2', name: 'Clothing', system: {} },
    ]);
    expect(resolveExistingItemId('', 'Clothing', index)).toBe('id-2');
  });

  it('skips index entries without a name', () => {
    const index = buildExistingItemIndex([
      { _id: 'id-1', system: { chummerId: 'guid-1' } },
    ]);
    expect(index.byName.size).toBe(0);
    expect(index.byGuid.get('guid-1')).toBe('id-1');
  });

  it('skips entries without a chummerId for the guid index', () => {
    const index = buildExistingItemIndex([
      { _id: 'id-1', name: 'Clothing', system: {} },
    ]);
    expect(index.byGuid.size).toBe(0);
    expect(index.byName.get('clothing')).toEqual(['id-1']);
  });

  it('keeps every item of a duplicate name in pack order and warns once per name', () => {
    const index = buildExistingItemIndex([
      { _id: 'id-1', name: 'Clothing', system: {} },
      { _id: 'id-2', name: 'Clothing', system: {} },
      { _id: 'id-3', name: 'clothing', system: {} },
      { _id: 'id-4', name: 'Kleidung', system: { nameEn: 'Clothing' } },
    ]);
    expect(index.byName.get('clothing')).toEqual([
      'id-1',
      'id-2',
      'id-3',
      'id-4',
    ]);
    expect(warnSpy).toHaveBeenCalledTimes(1);
  });

  it('keeps the first match and warns on a duplicate chummerId', () => {
    const index = buildExistingItemIndex([
      { _id: 'id-1', name: 'A', system: { chummerId: 'guid-1' } },
      { _id: 'id-2', name: 'B', system: { chummerId: 'guid-1' } },
    ]);
    expect(index.byGuid.get('guid-1')).toBe('id-1');
    expect(warnSpy).toHaveBeenCalledTimes(1);
  });
});

describe('resolveExistingItemId', () => {
  it('matches by key when present', () => {
    const index = {
      byGuid: new Map([['guid-1', 'id-1']]),
      guidById: new Map(),
      byName: new Map([['clothing', ['id-2']]]),
    };
    expect(resolveExistingItemId('guid-1', 'Clothing', index)).toBe('id-1');
  });

  it('prefers the guid match over a conflicting name match', () => {
    const index = {
      byGuid: new Map([['guid-1', 'id-1']]),
      guidById: new Map(),
      byName: new Map([['clothing', ['id-2']]]),
    };
    const result = resolveExistingItemId('guid-1', 'Clothing', index);
    expect(result).toBe('id-1');
    expect(result).not.toBe('id-2');
  });

  it('falls back to the name match when there is no guid match', () => {
    const index = {
      byGuid: new Map(),
      guidById: new Map(),
      byName: new Map([['clothing', ['id-2']]]),
    };
    expect(resolveExistingItemId('guid-9', 'Clothing', index)).toBe('id-2');
  });

  it('ignores surrounding spaces in the name', () => {
    const index = {
      byGuid: new Map(),
      guidById: new Map(),
      byName: new Map([['clothing', ['id-2']]]),
    };
    expect(resolveExistingItemId('', ' Clothing ', index)).toBe('id-2');
  });

  it('returns null when neither the guid nor the name matches', () => {
    const index = { byGuid: new Map(), guidById: new Map(), byName: new Map() };
    expect(resolveExistingItemId('', 'Clothing', index)).toBeNull();
  });

  it('does not match an item by name that belongs to another key', () => {
    const index = buildExistingItemIndex([
      { _id: 'id-1', name: 'Testpistole', system: { chummerId: 'guid-1' } },
    ]);
    expect(resolveExistingItemId('guid-2', 'Testpistole', index)).toBeNull();
    expect(resolveExistingItemId('', 'Testpistole', index)).toBe('id-1');
  });

  it('matches an item without key by name for an entry with key', () => {
    const index = buildExistingItemIndex([
      { _id: 'id-1', name: 'Testpistole', system: {} },
    ]);
    expect(resolveExistingItemId('guid-2', 'Testpistole', index)).toBe('id-1');
  });

  it('leaves reserved items to their key on the name fallback', () => {
    const index = buildExistingItemIndex([
      { _id: 'id-1', name: 'Testpistole', system: { chummerId: 'guid-1' } },
    ]);
    const reserved = new Set(['id-1']);
    expect(
      resolveExistingItemId('', 'Testpistole', index, reserved)
    ).toBeNull();
    expect(
      resolveExistingItemId('guid-1', 'Testpistole', index, reserved)
    ).toBe('id-1');
  });

  it('tries the next item of the same name when the first one does not fit', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const index = buildExistingItemIndex([
      { _id: 'id-1', name: 'Testpistole', system: { chummerId: 'guid-1' } },
      { _id: 'id-2', name: 'Testpistole', system: {} },
    ]);
    expect(resolveExistingItemId('guid-2', 'Testpistole', index)).toBe('id-2');
    expect(
      resolveExistingItemId('', 'Testpistole', index, new Set(['id-1']))
    ).toBe('id-2');
    expect(resolveExistingItemId('', 'Testpistole', index)).toBe('id-1');
    vi.restoreAllMocks();
  });
});

describe('buildUpdatePayload', () => {
  it('only carries _id and the five metadata fields, never name', () => {
    const data = {
      name: 'Kleidung',
      type: 'armor',
      system: {
        nameEn: 'Clothing',
        sourceCode: 'SR4',
        sourceBookEn: 'Shadowrun 4',
        chummerId: 'guid-1',
        label: 'clothing',
        cost: 500,
        avail: 2,
      },
    };
    const payload = buildUpdatePayload('id-1', data);
    expect(payload).toEqual({
      _id: 'id-1',
      system: {
        nameEn: 'Clothing',
        sourceCode: 'SR4',
        sourceBookEn: 'Shadowrun 4',
        chummerId: 'guid-1',
        label: 'clothing',
      },
    });
    expect(payload).not.toHaveProperty('name');
    expect(payload).not.toHaveProperty('type');
    expect(payload.system).not.toHaveProperty('cost');
    expect(payload.system).not.toHaveProperty('avail');
  });

  it('leaves out metadata fields the entry does not supply', () => {
    const payload = buildUpdatePayload('id-1', {
      name: 'Clothing',
      system: { nameEn: '', sourceCode: 'SR4' },
    });
    expect(payload).toEqual({ _id: 'id-1', system: { sourceCode: 'SR4' } });
  });

  it('returns null when the entry supplies no metadata', () => {
    expect(
      buildUpdatePayload('id-1', { name: 'Clothing', system: { label: '' } })
    ).toBeNull();
  });
});
