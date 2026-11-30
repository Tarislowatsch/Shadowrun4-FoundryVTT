import { describe, it, expect } from 'vitest';
import { toItemData } from '@domains/import/to-item-data.js';
import { ImportValidationError } from '@domains/import/import-validation-error.js';

/**
 * @param {object} [overrides]
 * @returns {object}
 */
function rangedSource(overrides = {}) {
  return {
    itemType: 'weapon',
    kind: 'ranged',
    name: 'Testblaster',
    category: 'HEAVY_PISTOLS',
    damage: { value: 5, type: 'PHYSICAL', strengthBased: false },
    ap: -1,
    builtInMods: [{ name: 'Testvisier', rating: 2 }],
    ranged: {
      mode: 'SEMI_AUTOMATIC',
      rc: 1,
      ammo: { capacity: 12, feed: 'c' },
      ammoCategory: '',
    },
    source: { book: 'TB', page: '42', sourceId: 'abc-123' },
    ...overrides,
  };
}

/**
 * @param {object} [overrides]
 * @returns {object}
 */
function meleeSource(overrides = {}) {
  return {
    itemType: 'weapon',
    kind: 'melee',
    name: 'Testklinge',
    category: 'BLADES',
    damage: { value: 2, type: 'PHYSICAL', strengthBased: true },
    ap: 0,
    melee: { reach: 1 },
    ...overrides,
  };
}

/**
 * @param {object} [overrides]
 * @returns {object}
 */
function modSource(overrides = {}) {
  return {
    itemType: 'weaponMod',
    name: 'Testschalldämpfer',
    rating: 0,
    commerce: { cost: 500, avail: 6, availability: '6R' },
    bonuses: { damage: 0, ap: 0, rc: 1 },
    grantsSmartlink: false,
    mount: 'barrel',
    slotCost: 1,
    source: { book: 'TB', page: '7', sourceId: '' },
    ...overrides,
  };
}

describe('toItemData – ranged weapon', () => {
  it('maps the format onto ranged weapon item data', () => {
    expect(toItemData(rangedSource())).toEqual({
      name: 'Testblaster',
      type: 'Ranged Weapon',
      system: {
        damage: 5,
        damageType: 'PHYSICAL',
        ap: -1,
        attackSkill: 'PISTOLS',
        category: 'HEAVY_PISTOLS',
        ammoCategory: '',
        mode: 'SEMI_AUTOMATIC',
        rc: 1,
        maxAmmo: 12,
        currentAmmo: 12,
        ammoFeed: 'c',
        smartlink: false,
        builtInMods: [{ name: 'Testvisier', rating: 2 }],
        source: 'TB p. 42',
        sourceId: 'abc-123',
      },
    });
  });

  it('fills optional fields with defaults', () => {
    const data = toItemData({
      itemType: 'weapon',
      kind: 'ranged',
      name: 'Minimal',
    });
    expect(data.system).toMatchObject({
      damage: 0,
      damageType: 'PHYSICAL',
      attackSkill: 'NONE',
      category: '',
      mode: '',
      maxAmmo: 0,
      currentAmmo: 0,
      builtInMods: [],
      source: '',
      sourceId: '',
    });
  });

  it('lets an explicit attack skill win over the category', () => {
    const data = toItemData(rangedSource({ attackSkill: 'EXOTIC_RANGED' }));
    expect(data.system.attackSkill).toBe('EXOTIC_RANGED');
  });

  it('falls back to NONE for categories without an attack skill', () => {
    const data = toItemData(rangedSource({ category: 'GEAR' }));
    expect(data.system.attackSkill).toBe('NONE');
  });

  it('omits the page when it is 0', () => {
    const data = toItemData(
      rangedSource({ source: { book: 'TB', page: '0', sourceId: '' } })
    );
    expect(data.system.source).toBe('TB');
  });
});

describe('toItemData – melee weapon', () => {
  it('maps the format onto melee weapon item data', () => {
    expect(toItemData(meleeSource())).toEqual({
      name: 'Testklinge',
      type: 'Melee Weapon',
      system: {
        damage: 2,
        damageType: 'PHYSICAL',
        ap: 0,
        attackSkill: 'BLADES',
        category: 'BLADES',
        reach: 1,
        noStrengthBonus: false,
        builtInMods: [],
        source: '',
        sourceId: '',
      },
    });
  });

  it('sets noStrengthBonus for fixed damage', () => {
    const data = toItemData(
      meleeSource({ damage: { value: 6, type: 'STUN', strengthBased: false } })
    );
    expect(data.system).toMatchObject({
      damage: 6,
      damageType: 'STUN',
      noStrengthBonus: true,
    });
  });
});

describe('toItemData – weapon mod', () => {
  it('maps the format onto weapon mod item data', () => {
    expect(toItemData(modSource())).toEqual({
      name: 'Testschalldämpfer',
      type: 'Weapon Mod',
      system: {
        cost: 500,
        avail: 6,
        availability: '6R',
        rating: 0,
        damageBonus: 0,
        apBonus: 0,
        rcBonus: 1,
        grantsSmartlink: false,
        modeOverride: '',
        mount: 'barrel',
        slotCost: 1,
        source: 'TB p. 7',
        sourceId: '',
      },
    });
  });

  it('defaults mount and slot cost', () => {
    const data = toItemData({ itemType: 'weaponMod', name: 'Minimal' });
    expect(data.system).toMatchObject({ mount: 'internal', slotCost: 1 });
  });
});

describe('toItemData – validation', () => {
  it.each([
    ['unknown category', rangedSource({ category: 'NOT_A_CATEGORY' })],
    ['unknown damage type', rangedSource({ damage: { type: 'PLASMA' } })],
    ['unknown kind', rangedSource({ kind: 'thrown' })],
    ['unknown mount', modSource({ mount: 'side' })],
  ])('rejects %s with the item name', (_label, source) => {
    expect(() => toItemData(source)).toThrow(ImportValidationError);
    try {
      toItemData(source);
    } catch (err) {
      expect(err.itemName).toBe(source.name);
      expect(err.message).toContain(source.name);
      expect(err.cause).toBeInstanceOf(Error);
    }
  });

  it('rejects an empty name', () => {
    expect(() => toItemData(rangedSource({ name: '' }))).toThrow(
      ImportValidationError
    );
  });

  it('rejects an unknown item type', () => {
    expect(() =>
      toItemData({ itemType: 'vehicle', name: 'Testzauber' })
    ).toThrow(/Testzauber/);
  });

  it('rounds fractions in integer fields like Foundry does', () => {
    const data = toItemData(rangedSource({ ap: -1.6 }));
    expect(data.system.ap).toBe(-2);
  });

  it('converts numeric strings like Foundry does', () => {
    const data = toItemData(rangedSource({ ap: '-2' }));
    expect(data.system.ap).toBe(-2);
  });

  it.each([
    ['null integer', rangedSource({ ap: null })],
    ['non-numeric integer', rangedSource({ ap: 'abc' })],
  ])('rejects a %s', (_label, source) => {
    expect(() => toItemData(source)).toThrow(ImportValidationError);
  });

  it.each([0, -1, 1.5, 'abc', null])(
    'rejects formatVersion %s',
    (formatVersion) => {
      expect(() => toItemData(rangedSource({ formatVersion }))).toThrow(
        /formatVersion must be a positive integer/
      );
    }
  );

  it.each([1, '1'])(
    'accepts the current format version %s',
    (formatVersion) => {
      expect(() => toItemData(rangedSource({ formatVersion }))).not.toThrow();
    }
  );

  it('reports a newer format version before schema errors', () => {
    expect(() =>
      toItemData(rangedSource({ formatVersion: 2, category: 'FUTURE_GUNS' }))
    ).toThrow(/formatVersion 2.*update the system/);
  });

  it('rejects a newer format version than the system supports', () => {
    expect(() => toItemData(rangedSource({ formatVersion: 2 }))).toThrow(
      /formatVersion 2.*supports.*1/
    );
  });

  it('rejects a missing source object', () => {
    expect(() => toItemData(undefined)).toThrow(ImportValidationError);
  });
});

describe('toItemData – error details', () => {
  /**
   * @param {unknown} source
   * @returns {ImportValidationError}
   */
  function errorOf(source) {
    try {
      toItemData(/** @type {object} */ (source));
    } catch (err) {
      return /** @type {ImportValidationError} */ (err);
    }
    throw new Error('expected toItemData to throw');
  }

  it('names the unknown item type', () => {
    const err = errorOf({ itemType: 'starship', name: 'Testschiff' });
    expect(err).toBeInstanceOf(ImportValidationError);
    expect(err.itemName).toBe('Testschiff');
    expect(err.message).toContain('unknown itemType "starship"');
  });

  it('reports a source that is not an object', () => {
    const err = errorOf('Testblaster');
    expect(err).toBeInstanceOf(ImportValidationError);
    expect(err.itemName).toBe('(unnamed)');
    expect(err.message).toContain('expected an object');
  });

  it.each([
    ['blank', '   '],
    ['non-text', 5],
  ])('uses a placeholder for a %s name', (_label, name) => {
    expect(errorOf({ itemType: 'starship', name }).itemName).toBe('(unnamed)');
  });

  it.each([
    ['weapon kind', rangedSource({ kind: '' })],
    ['damage type', rangedSource({ damage: { value: 5, type: '' } })],
    ['built-in mod name', rangedSource({ builtInMods: [{ name: '' }] })],
    ['mount', modSource({ mount: '' })],
  ])('rejects a blank %s', (_label, source) => {
    expect(() => toItemData(source)).toThrow(ImportValidationError);
  });
});

describe('toItemData – weapon defaults', () => {
  it('treats damage as not strength based by default', () => {
    const { system } = toItemData(
      meleeSource({ damage: { value: 2, type: 'PHYSICAL' } })
    );
    expect(system.noStrengthBonus).toBe(true);
  });

  it('grants no smartlink by default', () => {
    const source = modSource();
    delete source.grantsSmartlink;
    expect(toItemData(source).system.grantsSmartlink).toBe(false);
  });
});

describe('toItemData – createActor fields', () => {
  it('ignores canonicalName of a skill', () => {
    const data = toItemData({
      itemType: 'skill',
      name: 'Pistolen',
      canonicalName: 'Pistols',
    });

    expect(data.name).toBe('Pistolen');
    expect(JSON.stringify(data)).not.toContain('canonicalName');
  });

  it('ignores templateNames of a metatype', () => {
    const data = toItemData({
      itemType: 'metatype',
      name: 'Testtyp',
      templateNames: ['Template'],
    });

    expect(JSON.stringify(data)).not.toContain('Template');
  });

  it('rejects a blank template name', () => {
    expect(() =>
      toItemData({ itemType: 'metatype', name: 'Testtyp', templateNames: [''] })
    ).toThrow(ImportValidationError);
  });
});
