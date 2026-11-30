import { describe, it, expect } from 'vitest';
import { toItemData } from '@domains/import/to-item-data.js';
import { ImportValidationError } from '@domains/import/import-validation-error.js';

const COMMERCE = { cost: 250, avail: 4, availability: '4R' };
const SOURCE = { book: 'TB', page: '12', sourceId: 'abc' };
const SOURCE_FIELDS = { source: 'TB p. 12', sourceId: 'abc' };
const NO_SOURCE = { source: '', sourceId: '' };
const NO_COMMERCE = { cost: 0, avail: 0, availability: '' };

describe('toItemData – armor', () => {
  it('maps the format onto armor item data', () => {
    expect(
      toItemData({
        itemType: 'armor',
        name: 'Testjacke',
        armor: { ballistic: 8, impact: 6 },
        stackingType: 'accessory',
        capacity: 4,
        commerce: COMMERCE,
        source: SOURCE,
      })
    ).toEqual({
      name: 'Testjacke',
      type: 'Armor',
      system: {
        ballisticarmor: 8,
        impactarmor: 6,
        stackingType: 'accessory',
        capacity: 4,
        ...COMMERCE,
        ...SOURCE_FIELDS,
      },
    });
  });

  it('fills in defaults', () => {
    expect(toItemData({ itemType: 'armor', name: 'Testweste' }).system).toEqual(
      {
        ballisticarmor: 0,
        impactarmor: 0,
        stackingType: 'standard',
        capacity: 0,
        ...NO_COMMERCE,
        ...NO_SOURCE,
      }
    );
  });
});

describe('toItemData – armor mod', () => {
  it('maps the format onto armor mod item data', () => {
    expect(
      toItemData({
        itemType: 'armorMod',
        name: 'Testpolster',
        rating: 2,
        commerce: COMMERCE,
        bonuses: { ballistic: 1, impact: 2 },
        capacityCost: 3,
        source: SOURCE,
      })
    ).toEqual({
      name: 'Testpolster',
      type: 'Armor Mod',
      system: {
        ...COMMERCE,
        rating: 2,
        ballisticBonus: 1,
        impactBonus: 2,
        capacityCost: 3,
        ...SOURCE_FIELDS,
      },
    });
  });
});

describe('toItemData – vehicle mod', () => {
  it('maps the format onto vehicle mod item data', () => {
    expect(
      toItemData({
        itemType: 'vehicleMod',
        name: 'Testturbo',
        rating: 1,
        commerce: COMMERCE,
        bonuses: {
          handling: 1,
          speed: 2,
          accel: 3,
          armor: 4,
          sensor: 5,
          body: 6,
          pilot: 7,
        },
        slotCost: 2,
        source: SOURCE,
      })
    ).toEqual({
      name: 'Testturbo',
      type: 'Vehicle Mod',
      system: {
        ...COMMERCE,
        rating: 1,
        handlingBonus: 1,
        speedBonus: 2,
        accelBonus: 3,
        armorBonus: 4,
        sensorBonus: 5,
        bodyBonus: 6,
        pilotBonus: 7,
        slotCost: 2,
        ...SOURCE_FIELDS,
      },
    });
  });
});

describe('toItemData – gear', () => {
  const base = { rating: 3, quantity: 2, commerce: COMMERCE, source: SOURCE };
  const baseSystem = {
    ...COMMERCE,
    rating: 3,
    quantity: 2,
    ...SOURCE_FIELDS,
  };

  it.each([
    ['gear', 'Item', {}, {}],
    ['fetish', 'Fetish', {}, {}],
    ['focus', 'Focus', { equipped: true }, { equipped: true }],
  ])('maps %s onto the item type %s', (itemType, type, extra, extraSystem) => {
    expect(
      toItemData({ itemType, name: 'Testding', ...base, ...extra })
    ).toEqual({
      name: 'Testding',
      type,
      system: { ...baseSystem, ...extraSystem },
    });
  });

  it('maps commlink matrix attributes, system → os', () => {
    expect(
      toItemData({
        itemType: 'commlink',
        name: 'Testlink',
        ...base,
        matrix: { response: 4, signal: 3, firewall: 2, system: 5 },
      }).system
    ).toEqual({
      ...baseSystem,
      response: 4,
      signal: 3,
      firewall: 2,
      os: 5,
    });
  });
});

describe('toItemData – ammo', () => {
  it('maps the format onto ammo item data', () => {
    expect(
      toItemData({
        itemType: 'ammo',
        name: 'Testmunition',
        rating: 0,
        quantity: 10,
        commerce: COMMERCE,
        weaponCategory: 'HEAVY_PISTOLS',
        bonuses: { damage: 1, ap: -2 },
        damageOverride: { value: 6, type: 'ELECTRICITY' },
        gelRounds: true,
        source: SOURCE,
      })
    ).toEqual({
      name: 'Testmunition',
      type: 'Ammo',
      system: {
        ...COMMERCE,
        rating: 0,
        quantity: 10,
        ...SOURCE_FIELDS,
        damageBonus: 1,
        apBonus: -2,
        damageTypeOverride: 'ELECTRICITY',
        damageOverride: 6,
        gelRounds: true,
        category: 'HEAVY_PISTOLS',
      },
    });
  });

  it.each([
    ['weapon category', { weaponCategory: 'LASERSCHWERT' }],
    ['damage override type', { damageOverride: { type: 'PLASMA' } }],
  ])('rejects an unknown %s', (_label, overrides) => {
    expect(() =>
      toItemData({ itemType: 'ammo', name: 'Testmunition', ...overrides })
    ).toThrow(ImportValidationError);
  });
});

describe('toItemData – program', () => {
  it('maps the format onto program item data', () => {
    expect(
      toItemData({
        itemType: 'program',
        name: 'Testprogramm',
        rating: 4,
        commerce: COMMERCE,
        category: 'Hacking',
        complexForm: true,
        maxRating: 6,
        source: SOURCE,
      })
    ).toEqual({
      name: 'Testprogramm',
      type: 'Program',
      system: {
        ...COMMERCE,
        rating: 4,
        category: 'Hacking',
        complexform: true,
        maxrating: 6,
        ...SOURCE_FIELDS,
      },
    });
  });
});

describe('toItemData – gear defaults and validation', () => {
  it.each([
    ['armorMod', 'one capacity point', {}, { capacityCost: 1 }],
    [
      'vehicleMod',
      'no bonuses and one slot',
      {},
      { handlingBonus: 0, pilotBonus: 0, slotCost: 1 },
    ],
    [
      'commlink',
      'matrix attributes of 1',
      {},
      { response: 1, signal: 1, firewall: 1, os: 1 },
    ],
    [
      'commlink',
      'negative matrix attributes raised to 0',
      { matrix: { response: -1, signal: -2, firewall: -3, system: -4 } },
      { response: 0, signal: 0, firewall: 0, os: 0 },
    ],
    [
      'ammo',
      'no damage override',
      {},
      {
        damageOverride: null,
        damageTypeOverride: '',
        category: '',
        gelRounds: false,
      },
    ],
    [
      'ammo',
      'a rounded damage override',
      { damageOverride: { value: 1.5 } },
      { damageOverride: 2 },
    ],
    [
      'program',
      'no maximum rating and no complex form',
      {},
      { maxrating: null, complexform: false },
    ],
    [
      'program',
      'a maximum rating of 0 as none',
      { maxRating: 0 },
      { maxrating: null },
    ],
    ['focus', 'unequipped', {}, { equipped: false }],
  ])('imports %s: %s', (itemType, _case, overrides, expected) => {
    expect(
      toItemData({ itemType, name: 'Testding', ...overrides }).system
    ).toMatchObject(expected);
  });

  it.each(['x', ''])('rejects the armor stacking type %j', (stackingType) => {
    expect(() =>
      toItemData({ itemType: 'armor', name: 'Testweste', stackingType })
    ).toThrow(ImportValidationError);
  });
});
