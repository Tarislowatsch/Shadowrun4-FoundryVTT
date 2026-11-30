import { describe, it, expect } from 'vitest';
import {
  damageTypeFromCode,
  parseDamage,
  toImportGear,
  toImportSpell,
  toImportWeapon,
} from '@importer/mappers/index.js';
import { useFakeSystemApi } from '../helpers/fake-system-api.js';

useFakeSystemApi();

const DAMAGE_CODES = [
  { lang: 'en', physical: 'P', stun: 'S' },
  { lang: 'de', physical: 'K', stun: 'G' },
  { lang: 'fr', physical: 'P', stun: 'E' },
  { lang: 'jp', physical: 'P', stun: 'S' },
];

describe('damageTypeFromCode', () => {
  it.each(DAMAGE_CODES)(
    'resolves the $lang codes $physical/$stun',
    ({ physical, stun }) => {
      expect(damageTypeFromCode(physical)).toBe('PHYSICAL');
      expect(damageTypeFromCode(stun)).toBe('STUN');
      expect(damageTypeFromCode(stun.toLowerCase())).toBe('STUN');
    }
  );

  it.each(['', undefined, 'X', 'Grenade'])(
    'returns an empty string for the unknown code %j',
    (code) => {
      expect(damageTypeFromCode(code)).toBe('');
    }
  );
});

describe.each(DAMAGE_CODES)(
  'localized damage codes ($lang)',
  ({ physical, stun }) => {
    it.each([
      [`6${physical}`, 'PHYSICAL'],
      [`5${stun}`, 'STUN'],
      [`(STR/2+1)${stun}`, 'STUN'],
      [`(STR/2+4)${physical}`, 'PHYSICAL'],
      [`6${stun}(e)`, 'ELECTRICITY'],
      [`9${physical}(f)`, 'PHYSICAL'],
    ])('parseDamage(%j) → %s', (raw, expected) => {
      expect(parseDamage(raw).damageType).toBe(expected);
    });

    it.each([
      [`5${physical}`, 5, 'PHYSICAL'],
      [`6${stun}`, 6, 'STUN'],
    ])('maps a weapon with damage %j to %i %s', (damage, value, type) => {
      const item = toImportWeapon({
        name: 'Test Heavy Pistol',
        category: 'Heavy Pistols',
        damage,
      });
      expect(item.damage).toMatchObject({ value, type });
    });

    it('reads the stun code of an ammo damagetype without flagging gel', () => {
      const item = toImportGear({
        name: 'Ammo: Test Impact Rounds',
        category: 'Ammunition',
        weaponbonus: { ap: '2', damage: '-1', damagetype: stun },
      });
      expect(item.damageOverride.type).toBe('STUN');
      expect(item.gelRounds).toBe(false);
    });

    it('reads the code behind the value of an ammo damagereplace', () => {
      const item = toImportGear({
        name: 'Ammo: Test Replace Rounds',
        category: 'Ammunition',
        weaponbonus: { damagereplace: `6${stun}` },
      });
      expect(item.damageOverride).toEqual({ value: 6, type: 'STUN' });
    });

    it('reads the stun code of the flat weaponbonus path without flagging gel', () => {
      const item = toImportGear({
        name: 'Ammo: Test Impact Rounds',
        category: 'Ammunition',
        extra: 'Heavy Pistols',
        weaponbonusdamage: `-1${stun}`,
        weaponbonusap: '+2',
      });
      expect(item.damageOverride.type).toBe('STUN');
      expect(item.gelRounds).toBe(false);
    });

    it.each([
      [physical, 'PHYSICAL'],
      [stun, 'STUN'],
    ])('maps the spell damage code %j to %s', (damage, expected) => {
      const item = toImportSpell({
        name: 'Test Bolt',
        category: 'Combat',
        type: 'M',
        range: 'LOS',
        damage,
        duration: 'I',
        dv: '(F/2)',
        descriptor: 'Direct',
        source: 'SR4',
      });
      expect(item.damageType).toBe(expected);
    });
  }
);

describe('ammo damage words', () => {
  it.each(['Special', 'Grenade'])(
    'leaves the weapon damage alone for the damagereplace word %j',
    (damagereplace) => {
      const item = toImportGear({
        name: 'Ammo: Test Odd Rounds',
        category: 'Ammunition',
        weaponbonus: { damagereplace },
      });
      expect(item.damageOverride).toEqual({ value: null, type: '' });
    }
  );
});
