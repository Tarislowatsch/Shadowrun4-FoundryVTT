import { describe, it, expect } from 'vitest';
import { toImportArmor } from '@importer/mappers/armor.js';
import {
  toImportArmorMod,
  toImportVehicleMod,
  toImportVehicleModFromCharacter,
} from '@importer/mappers/mods.js';
import { toImportAmmo } from '@importer/mappers/ammo.js';
import { toImportGear } from '@importer/mappers/gear.js';
import { toImportProgram } from '@importer/mappers/programs.js';

const SOURCE = { book: 'TB', page: '9' };

describe('toImportArmor', () => {
  it('produces the armor format', () => {
    expect(
      toImportArmor({
        name: 'Testmantel',
        b: '6',
        i: '4',
        armorcapacity: '3',
        cost: '700',
        avail: '5',
        source: 'TB',
        page: '9',
      })
    ).toEqual({
      itemType: 'armor',
      name: 'Testmantel',
      armor: { ballistic: 6, impact: 4 },
      stackingType: 'standard',
      capacity: 3,
      commerce: { cost: 700, avail: 5, availability: '5' },
      source: SOURCE,
    });
  });

  it('marks plus-signed values as accessory', () => {
    expect(toImportArmor({ name: 'Testhelm', b: '+1' }).stackingType).toBe(
      'accessory'
    );
  });
});

describe('toImportArmorMod', () => {
  it('resolves rating expressions into the format', () => {
    expect(
      toImportArmorMod({
        name: 'Testfutter',
        rating: '2',
        b: '1',
        i: '1',
        armorcapacity: '[Rating]',
        cost: 'Rating * 100',
        avail: '4',
      })
    ).toEqual({
      itemType: 'armorMod',
      name: 'Testfutter',
      rating: 2,
      commerce: { cost: 200, avail: 4, availability: '4' },
      bonuses: { ballistic: 1, impact: 1 },
      capacityCost: 2,
      source: { book: '', page: '' },
    });
  });
});

describe('toImportVehicleMod', () => {
  it('puts the stat bonuses into bonuses', () => {
    const format = toImportVehicleMod({
      name: 'Testtuning',
      rating: '2',
      maxrating: '3',
      slots: '2',
      improvesensor: '1',
      bonus: { handling: '+Rating', sensor: '1' },
    });
    expect(format).toMatchObject({
      itemType: 'vehicleMod',
      rating: 2,
      slotCost: 2,
      bonuses: { handling: 2, sensor: 2, speed: 0 },
    });
  });
});

describe('toImportVehicleModFromCharacter', () => {
  it('leaves the bonuses to the format defaults', () => {
    const format = toImportVehicleModFromCharacter({
      name: 'Testreifen',
      rating: '1',
      slots: '3',
    });
    expect(format).not.toHaveProperty('bonuses');
    expect(format).toMatchObject({ rating: 1, slotCost: 3 });
  });
});

describe('toImportAmmo', () => {
  it('splits the weapon bonus into bonuses and damageOverride', () => {
    expect(
      toImportAmmo({
        name: 'Ammo: Testpatronen',
        category: 'Ammunition',
        extra: 'Heavy Pistols',
        qty: '10',
        weaponbonus: { damage: '+1', ap: '-1', damagereplace: '6S(e)' },
      })
    ).toMatchObject({
      itemType: 'ammo',
      quantity: 10,
      weaponCategory: 'HEAVY_PISTOLS',
      bonuses: { damage: 1, ap: -1 },
      damageOverride: { value: 6, type: 'ELECTRICITY' },
      gelRounds: false,
    });
  });

  it('has no damage override without a weapon bonus', () => {
    expect(
      toImportAmmo({ name: 'Ammo: Testpatronen', category: 'Ammunition' })
        .damageOverride
    ).toEqual({ value: null, type: '' });
  });
});

describe('toImportGear', () => {
  it.each([
    ['gear', { name: 'Testseil' }],
    ['fetish', { name: 'Testfeder', category: 'Fetishes' }],
    ['focus', { name: 'Testfokus', category: 'Foci', equipped: 'True' }],
    ['commlink', { name: 'Testlink', iscommlink: 'True' }],
    ['program', { name: 'Testprogramm', isprogram: 'True' }],
    ['ammo', { name: 'Ammo: Testpatronen', category: 'Ammunition' }],
  ])('routes to itemType %s', (itemType, record) => {
    expect(toImportGear(record).itemType).toBe(itemType);
  });

  it('carries commlink matrix attributes', () => {
    expect(
      toImportGear({
        name: 'Testlink',
        iscommlink: 'True',
        response: '3',
        signal: '4',
        firewall: '2',
        system: '3',
      }).matrix
    ).toEqual({ response: 3, signal: 4, firewall: 2, system: 3 });
  });

  it('carries the equipped state of a focus', () => {
    expect(
      toImportGear({ name: 'Testfokus', category: 'Foci', equipped: 'True' })
        .equipped
    ).toBe(true);
  });
});

describe('toImportProgram', () => {
  it('maps a missing maximum rating to null', () => {
    expect(toImportProgram({ name: 'Testprogramm' }).maxRating).toBeNull();
  });

  it('carries category and complex form flag', () => {
    expect(
      toImportProgram({
        name: 'Testform',
        category: 'Hacking',
        complexform: 'yes',
        maxrating: '6',
      })
    ).toMatchObject({
      itemType: 'program',
      category: 'Hacking',
      complexForm: true,
      maxRating: 6,
    });
  });
});

describe('fallback names', () => {
  it.each([
    ['armor', () => toImportArmor({}), 'Unnamed Armor'],
    ['armor mod', () => toImportArmorMod({}), 'Unnamed Armor Mod'],
    ['vehicle mod', () => toImportVehicleMod({}), 'Unnamed Vehicle Mod'],
    [
      'character vehicle mod',
      () => toImportVehicleModFromCharacter({}),
      'Unnamed Vehicle Mod',
    ],
    ['ammo', () => toImportAmmo({ weaponbonus: {} }), 'Unnamed Ammo'],
    ['gear', () => toImportGear({}), 'Unnamed Item'],
    [
      'commlink',
      () => toImportGear({ iscommlink: 'True' }),
      'Unnamed Commlink',
    ],
    ['focus', () => toImportGear({ category: 'Foci' }), 'Unnamed Focus'],
    ['fetish', () => toImportGear({ category: 'Fetishes' }), 'Unnamed Fetish'],
    ['program', () => toImportProgram({}), 'Unnamed Program'],
  ])('names a nameless %s', (_label, build, expected) => {
    expect(build().name).toBe(expected);
  });
});

describe('toImportVehicleMod without bonus', () => {
  it('leaves every bonus at 0', () => {
    expect(toImportVehicleMod({ name: 'Testhalterung' }).bonuses).toEqual({
      handling: 0,
      speed: 0,
      accel: 0,
      armor: 0,
      sensor: 0,
      body: 0,
      pilot: 0,
    });
  });
});
