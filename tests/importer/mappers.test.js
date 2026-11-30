import { describe, it, expect, vi } from 'vitest';
import {
  toImportArmor,
  toImportArmorMod,
  toImportCritter,
  toImportGear,
  toImportImplant,
  toImportMeleeWeapon,
  toImportMod,
  toImportPower,
  toImportProgram,
  toImportQuality,
  toImportRangedWeapon,
  toImportSkill,
  toImportSpell,
  toImportWeaponMod,
  skillCategory,
  parseMount,
  isAmmunition,
  isCommlink,
  resolveEssenceModifiers,
  XML_CATEGORY_TO_ENUM,
  CATEGORY_TO_DAMAGETYPE,
} from '@importer/mappers/index.js';
import { useFakeSystemApi } from '../helpers/fake-system-api.js';

useFakeSystemApi();

/**
 * @param {Record<string, unknown>} record
 * @returns {object}
 */
const toImportCyberware = (record) =>
  toImportImplant(record, 'CYBERWARE', { strictEssence: true });

/**
 * @param {Record<string, unknown>} record
 * @returns {object}
 */
const toImportBioware = (record) =>
  toImportImplant(record, 'BIOWARE', { strictEssence: true });

describe('simple mappers', () => {
  it.each([
    {
      label: 'power: leveled -> rated with per-level cost',
      map: toImportPower,
      input: {
        name: 'Test Leveled Power',
        points: '1.25',
        levels: 'yes',
        source: 'TST',
        page: '1',
      },
      expected: {
        itemType: 'power',
        cost: 1.25,
        ratingMode: 'rated',
        rating: 1,
        source: { book: 'TST', page: '1' },
      },
    },
    {
      label: 'power: flat -> none with fractional cost',
      map: toImportPower,
      input: { name: 'Test Flat Power', points: '.25', levels: 'no' },
      expected: { itemType: 'power', cost: 0.25, ratingMode: 'none' },
    },
    {
      label: 'cyberware: essence, grade and resolved cost',
      map: toImportCyberware,
      input: {
        name: 'Test Headware',
        category: 'Headware',
        rating: '2',
        ess: '0.4',
        capacity: '0',
        avail: '6',
        cost: 'Rating * 2500',
        source: 'TST',
        page: '2',
      },
      expected: {
        itemType: 'implant',
        essence: 0.4,
        grade: 'STANDARD',
        implantType: 'CYBERWARE',
        rating: 2,
        commerce: { cost: 2500, avail: 6 },
      },
    },
    {
      label: 'bioware: implant type bioware',
      map: toImportBioware,
      input: {
        name: 'Test Bioware',
        category: 'Basic',
        ess: 'Rating * 0.3',
        source: 'TST',
        page: '3',
      },
      expected: { implantType: 'BIOWARE', essence: 0.3 },
    },
    {
      label: 'bioware: essence formula resolved with rating',
      map: toImportBioware,
      input: {
        name: 'Test Bioware',
        category: 'Basic',
        rating: '3',
        ess: 'Rating * 0.3',
        source: 'TST',
        page: '3',
      },
      expected: { implantType: 'BIOWARE', essence: 0.9, rating: 3 },
    },
    {
      label: 'armor: ballistic and impact values',
      map: toImportArmor,
      input: {
        name: 'Test Vest',
        b: '5',
        i: '3',
        armorcapacity: '0',
        avail: '3',
        cost: '550',
        source: 'TST',
        page: '4',
      },
      expected: {
        itemType: 'armor',
        armor: { ballistic: 5, impact: 3 },
        stackingType: 'standard',
        commerce: { cost: 550, avail: 3 },
      },
    },
    {
      label: 'armor: form-fitting maps to formFitting stackingType',
      map: toImportArmor,
      input: {
        name: 'Test Form-Fitting Suit',
        b: '6',
        i: '4',
        cost: '1600',
      },
      expected: { stackingType: 'formFitting' },
    },
    {
      label: 'program: complex form flag',
      map: toImportProgram,
      input: {
        name: 'Test Program',
        category: 'Common Use',
        complexform: 'yes',
        source: 'TST',
        page: '5',
      },
      expected: {
        itemType: 'program',
        category: 'Common Use',
        complexForm: true,
      },
    },
    {
      label: 'program: missing category stays empty',
      map: toImportProgram,
      input: { name: 'Test Program' },
      expected: { category: '', complexForm: false },
    },
    {
      label: 'quality: category, bp and source',
      map: toImportQuality,
      input: {
        name: 'Test Quality',
        bp: '7',
        category: 'Positive',
        source: 'TST',
        page: '9',
      },
      expected: {
        itemType: 'quality',
        category: 'Positive',
        bp: 7,
        source: { book: 'TST', page: '9' },
      },
    },
    {
      label: 'quality: unknown category defaults to Positive',
      map: toImportQuality,
      input: { name: 'Mystery', bp: '0' },
      expected: { category: 'Positive' },
    },
    {
      label: 'quality: keeps Negative category',
      map: toImportQuality,
      input: { name: 'Test Negative Quality', bp: '10', category: 'Negative' },
      expected: { category: 'Negative' },
    },
    {
      label: 'quality: reads Chummer qualitytype field',
      map: toImportQuality,
      input: {
        name: 'Test Unlucky Quality',
        bp: '20',
        qualitytype: 'Negative',
      },
      expected: { category: 'Negative' },
    },
    {
      label: 'skill: active attribute and category',
      map: toImportSkill,
      input: {
        name: 'Pistols',
        attribute: 'AGI',
        category: 'Combat Active',
        skillgroup: 'Firearms',
        source: 'TST',
        page: '6',
      },
      expected: {
        itemType: 'skill',
        attribute: 'AGILITY',
        category: 'COMBAT',
        group: 'Firearms',
        skillType: 'active',
      },
    },
    {
      label: 'skill: knowledge type',
      map: toImportSkill,
      input: { name: 'History', attribute: 'LOG', category: 'Academic' },
      expected: { skillType: 'knowledge', category: 'ACADEMIC' },
    },
    {
      label: 'skill: magical active maps to the magic category',
      map: toImportSkill,
      input: { name: 'Test Casting', category: 'Magical Active' },
      expected: { skillType: 'active', category: 'MAGIC' },
    },
    {
      label: 'skill: interest maps to the hobby category',
      map: toImportSkill,
      input: { name: 'Test Hobby', category: 'Interest' },
      expected: { skillType: 'knowledge', category: 'HOBBY' },
    },
    {
      label: 'skill: professional maps to the academic category',
      map: toImportSkill,
      input: { name: 'Test Trade', category: 'Professional' },
      expected: { skillType: 'knowledge', category: 'ACADEMIC' },
    },
    {
      label: 'skill: unknown category falls back to MISC',
      map: toImportSkill,
      input: { name: 'Test Oddity', category: 'Test Category' },
      expected: { skillType: 'knowledge', category: 'MISC' },
    },
    {
      label: 'skill: missing category falls back to MISC',
      map: toImportSkill,
      input: { name: 'Test Blank' },
      expected: { skillType: 'knowledge', category: 'MISC' },
    },
  ])('$label', ({ map, input, expected }) => {
    expect(map(input)).toMatchObject(expected);
  });
});

describe('skillCategory', () => {
  it.each([
    ['Combat Active', 'COMBAT'],
    ['Physical Active', 'PHYSICAL'],
    ['Social Active', 'SOCIAL'],
    ['Technical Active', 'TECHNICAL'],
    ['Vehicle Active', 'VEHICLE'],
    ['Magical Active', 'MAGIC'],
    ['Resonance Active', 'RESONANCE'],
    ['Academic', 'ACADEMIC'],
    ['Professional', 'ACADEMIC'],
    ['Interest', 'HOBBY'],
    ['Hobby', 'HOBBY'],
    ['Language', 'LANGUAGE'],
    ['Street', 'STREET'],
    ['  Magical Active  ', 'MAGIC'],
    ['MagicalActive', 'MAGIC'],
    ['Active Magical', 'MISC'],
    [undefined, 'MISC'],
    [null, 'MISC'],
  ])('maps %j to %j', (raw, expected) => {
    expect(skillCategory(raw)).toBe(expected);
  });
});

describe('toImportPower levels', () => {
  it('names a nameless power', () => {
    expect(toImportPower({}).name).toBe('Unnamed Power');
  });

  it.each([
    ['yes', 'rated'],
    ['3', 'rated'],
    ['True', 'rated'],
    ['no', 'none'],
    ['False', 'none'],
    ['0', 'none'],
    ['', 'none'],
    [undefined, 'none'],
  ])('maps catalog levels %j to ratingMode %s', (levels, ratingMode) => {
    const item = toImportPower({ name: 'Test Power', points: '.5', levels });
    expect(item).toMatchObject({ cost: 0.5, ratingMode, rating: 1 });
  });

  it('reads cost and level of a leveled power from a character export', () => {
    const item = toImportPower({
      name: 'Test Reflexes',
      pointsperlevel: '0,5',
      rating: '3',
      totalpoints: '1,5',
    });
    expect(item).toMatchObject({
      cost: 0.5,
      ratingMode: 'rated',
      rating: 3,
    });
  });

  it('prefers the per-level cost of a character export over points', () => {
    const item = toImportPower({
      name: 'Test Reflexes',
      points: '1.5',
      pointsperlevel: '.5',
      rating: '3',
    });
    expect(item.cost).toBe(0.5);
  });

  it('reads a flat power from a character export with rating 0', () => {
    const item = toImportPower({
      name: 'Test Sense',
      pointsperlevel: '.25',
      rating: '0',
      totalpoints: '.25',
    });
    expect(item).toMatchObject({
      cost: 0.25,
      ratingMode: 'none',
      rating: 1,
    });
  });
});

describe('toImportSkill fallbacks', () => {
  it('fills defaults for an empty record', () => {
    expect(toImportSkill({})).toEqual({
      itemType: 'skill',
      name: 'Unnamed Skill',
      skillType: 'knowledge',
      attribute: '',
      category: 'MISC',
      group: '',
      source: { book: '', page: '' },
    });
  });

  it('trims the skill group', () => {
    expect(toImportSkill({ skillgroup: '  Test Group  ' }).group).toBe(
      'Test Group'
    );
  });
});

describe('armor stacking type', () => {
  it.each([
    {
      label: 'plus sign in ballistic value',
      input: { name: 'Test Hood', category: 'Test Gear', b: '+1', i: '0' },
      expected: 'accessory',
    },
    {
      label: 'plus sign in impact value only',
      input: { name: 'Test Guards', category: 'Test Gear', b: '0', i: '+1' },
      expected: 'accessory',
    },
    {
      label: 'plus sign on clothing',
      input: { name: 'Test Overcoat', category: 'Clothing', b: '+2', i: '+1' },
      expected: 'accessory',
    },
    {
      label: 'helmets and shields category without plus sign',
      input: {
        name: 'Test Helmet',
        category: 'Helmets and Shields',
        b: '1',
        i: '2',
      },
      expected: 'accessory',
    },
    {
      label: 'form-fitting with plus sign',
      input: {
        name: 'Test Form-Fitting Shirt',
        category: 'Armor',
        b: '+3',
        i: '+0',
      },
      expected: 'formFitting',
    },
    {
      label: 'translated form-fitting with plus sign',
      input: {
        name: 'Test Formangepasstes Hemd',
        name_english: 'Test Form-Fitting Shirt',
        category: 'Panzerung',
        category_english: 'Armor',
        b: '+3',
        i: '+0',
      },
      expected: 'formFitting',
    },
    {
      label: 'plain clothing',
      input: { name: 'Test Jacket', category: 'Clothing', b: '4', i: '2' },
      expected: 'standard',
    },
  ])('$label → $expected', ({ input, expected }) => {
    const result = toImportArmor(input);
    expect(result.stackingType).toBe(expected);
  });

  it('parses plus-signed values as armor ratings', () => {
    const result = toImportArmor({
      name: 'Test Shield',
      category: 'Helmets and Shields',
      b: '+6',
      i: '+4',
    });
    expect(result.armor).toEqual({ ballistic: 6, impact: 4 });
  });
});

describe('weapon mappers', () => {
  describe('weapon damage types', () => {
    it.each([
      {
        label: 'electric suffix (test glove) -> ELECTRICITY, -half ap ignored',
        map: toImportMeleeWeapon,
        input: {
          name: 'Test Shock Glove',
          category: 'Unarmed',
          type: 'Melee',
          damage: '4S(e)',
          ap: '-half',
        },
        expected: { damage: { value: 4, type: 'ELECTRICITY' }, ap: 0 },
      },
      {
        label: 'Laser Weapons category -> LASER',
        map: toImportRangedWeapon,
        input: {
          name: 'Test Laser',
          category: 'Laser Weapons',
          type: 'Ranged',
          damage: '6P',
          ap: '-half',
          ammo: '2x4(c) or external source',
        },
        expected: {
          damage: { value: 6, type: 'LASER' },
          category: 'LASER_WEAPONS',
        },
      },
      {
        label: 'Flamethrowers category -> FIRE',
        map: toImportRangedWeapon,
        input: {
          name: 'Test Flamer',
          category: 'Flamethrowers',
          type: 'Ranged',
          damage: '7P',
        },
        expected: { damage: { value: 7, type: 'FIRE' } },
      },
      {
        label: 'flechette (f) stays PHYSICAL and keeps AP',
        map: toImportRangedWeapon,
        input: {
          name: 'Test Shotgun',
          category: 'Shotguns',
          type: 'Ranged',
          damage: '8P(f)',
          ap: '+4',
        },
        expected: { damage: { value: 8, type: 'PHYSICAL' }, ap: 4 },
      },
      {
        label: 'flechette with blast falloff parses damage only',
        map: toImportRangedWeapon,
        input: {
          name: 'Grenade: Test Frag',
          category: 'Gear',
          type: 'Ranged',
          damage: '10P(f) (-1/m)',
          ap: '+4',
        },
        expected: { damage: { value: 10, type: 'PHYSICAL' }, ap: 4 },
      },
      {
        label: 'explicit suffix wins over category mapping',
        map: toImportRangedWeapon,
        input: {
          name: 'Odd Laser',
          category: 'Laser Weapons',
          type: 'Ranged',
          damage: '7P(e)',
        },
        expected: { damage: { type: 'ELECTRICITY' } },
      },
      {
        label: '(fire) suffix -> FIRE',
        map: toImportRangedWeapon,
        input: { name: 'X', category: 'Special Weapons', damage: '6P(fire)' },
        expected: { damage: { type: 'FIRE' } },
      },
      {
        label: '(acid) suffix -> ACID',
        map: toImportRangedWeapon,
        input: { name: 'X', category: 'Special Weapons', damage: '6P(acid)' },
        expected: { damage: { type: 'ACID' } },
      },
      {
        label: '(cold) suffix -> ICE',
        map: toImportRangedWeapon,
        input: { name: 'X', category: 'Special Weapons', damage: '6P(cold)' },
        expected: { damage: { type: 'ICE' } },
      },
      {
        label: 'plain S damage -> STUN',
        map: toImportRangedWeapon,
        input: { name: 'Test Taser', category: 'Tasers', damage: '5S' },
        expected: { damage: { value: 5, type: 'STUN' } },
      },
      {
        label: 'launcher damage text without number -> 0',
        map: toImportRangedWeapon,
        input: {
          name: 'Test Launcher',
          category: 'Grenade Launchers',
          damage: 'Grenade',
        },
        expected: { damage: { value: 0, type: 'PHYSICAL' } },
      },
      {
        label: 'strength-based melee damage keeps offset',
        map: toImportMeleeWeapon,
        input: {
          name: 'Test Blade',
          category: 'Blades',
          type: 'Melee',
          damage: '(STR/2+2)P',
          ap: '-2',
        },
        expected: {
          damage: { value: 2, type: 'PHYSICAL', strengthBased: true },
          ap: -2,
        },
      },
    ])('$label', ({ map, input, expected }) => {
      expect(map(input)).toMatchObject(expected);
    });
  });
  it('maps a melee weapon with category and reach', () => {
    const item = toImportMeleeWeapon({
      name: 'Test Axe',
      category: 'Blades',
      type: 'Melee',
      reach: '2',
      damage: '(STR/2+4)P',
      ap: '-3',
      source: 'TST',
      page: '7',
    });
    expect(item).toMatchObject({
      itemType: 'weapon',
      kind: 'melee',
      category: 'BLADES',
      melee: { reach: 2 },
      ap: -3,
      damage: { value: 4, type: 'PHYSICAL', strengthBased: true },
    });
  });

  it('produces the import format for a ranged weapon', () => {
    expect(
      toImportRangedWeapon({
        name: 'Test Pistol',
        category: 'Heavy Pistols',
        type: 'Ranged',
        damage: '6P',
        ap: '-2',
        mode: 'SA',
        rc: '1',
        ammo: '12(c)',
        source: 'TST',
        page: '8',
      })
    ).toEqual({
      itemType: 'weapon',
      kind: 'ranged',
      name: 'Test Pistol',
      category: 'HEAVY_PISTOLS',
      damage: { value: 6, type: 'PHYSICAL', strengthBased: false },
      ap: -2,
      builtInMods: [],
      ranged: {
        mode: 'SEMI_AUTOMATIC',
        rc: 1,
        ammo: { capacity: 12, feed: 'c' },
        ammoCategory: '',
      },
      source: { book: 'TST', page: '8' },
    });
  });

  it('produces the import format for a melee weapon', () => {
    expect(
      toImportMeleeWeapon({
        name: 'Test Blade',
        category: 'Blades',
        type: 'Melee',
        damage: '(STR/2+1)P',
        reach: '1',
      })
    ).toMatchObject({
      itemType: 'weapon',
      kind: 'melee',
      category: 'BLADES',
      damage: { value: 1, type: 'PHYSICAL', strengthBased: true },
      melee: { reach: 1 },
      source: { book: '', page: '' },
    });
  });

  it('leaves sourceId to formats that carry the export-contract key', () => {
    const format = toImportRangedWeapon({ name: 'Test Pistol', sourceid: 'x' });
    expect(format.source).not.toHaveProperty('sourceId');
  });

  it.each([toImportRangedWeapon, toImportMeleeWeapon])(
    'leaves an unknown weapon category empty',
    (toImport) => {
      expect(toImport({ name: 'Test Gun', category: 'Mystery' }).category).toBe(
        ''
      );
    }
  );

  it('leaves the attack skill to the system', () => {
    expect(
      toImportRangedWeapon({ name: 'Test Pistol', category: 'Heavy Pistols' })
    ).not.toHaveProperty('attackSkill');
  });

  it('drops unknown firing modes instead of failing validation', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const format = toImportRangedWeapon({ name: 'Test Gun', mode: 'XY/Z' });
    expect(format.ranged.mode).toBe('');
    expect(warn).toHaveBeenCalledWith(
      'Unknown firing mode "XY/Z" on weapon "Test Gun"'
    );
    warn.mockRestore();
  });

  it.each([undefined, '', '0'])(
    'does not warn about firing mode %s',
    (mode) => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      toImportRangedWeapon({ name: 'Test Bow', mode });
      expect(warn).not.toHaveBeenCalled();
      warn.mockRestore();
    }
  );

  it.each([
    [
      { category: 'Assault Rifles', ammocategory: 'Grenade Launchers' },
      'GRENADE_LAUNCHERS',
    ],
    [{ category: 'Heavy Pistols' }, ''],
    [{ category: 'Shotguns', ammocategory: 'Shotguns' }, ''],
    [{ category: 'Bows' }, ''],
    [{ category: 'Assault Rifles', ammocategory: 'Bows' }, ''],
    [{ category: 'Cyberware Holdouts' }, 'HOLDOUTS'],
    [{ category: 'Mystery' }, ''],
    [{ category: 'Assault Rifles', ammocategory: 'Granatwerfer' }, ''],
    [
      {
        category: 'Sturmgewehre',
        category_english: 'Assault Rifles',
        ammocategory: 'Granatwerfer',
        ammocategory_english: 'Grenade Launchers',
      },
      'GRENADE_LAUNCHERS',
    ],
  ])('maps ammoCategory from %j', (fields, ammoCategory) => {
    const item = toImportRangedWeapon({ name: 'Test Gun', ...fields });
    expect(item.ranged.ammoCategory).toBe(ammoCategory);
  });
});

describe('weapon built-in mods', () => {
  it.each([
    [{}, []],
    [{ mods: { mod: 'Test Sight' } }, [{ name: 'Test Sight', rating: 0 }]],
    [
      { accessories: { accessory: 'Test Stock' } },
      [{ name: 'Test Stock', rating: 0 }],
    ],
    [
      {
        mods: ['Test Sight', { '#text': 'Test Mount', rating: '2' }],
        accessories: ['Test Stock', 'Test Pad'],
      },
      [
        { name: 'Test Sight', rating: 0 },
        { name: 'Test Mount', rating: 2 },
        { name: 'Test Stock', rating: 0 },
        { name: 'Test Pad', rating: 0 },
      ],
    ],
    [
      { mods: { mod: ['Test Sight', 'Test Vent'] } },
      [
        { name: 'Test Sight', rating: 0 },
        { name: 'Test Vent', rating: 0 },
      ],
    ],
    [{ mods: { mod: '  ' } }, []],
    [{ mods: '  ', accessories: '' }, []],
    [{ mods: 'Test Sight' }, [{ name: 'Test Sight', rating: 0 }]],
    [{ accessories: ' Test Stock ' }, [{ name: 'Test Stock', rating: 0 }]],
  ])('maps built-in mods of ranged weapons from %j', (fields, builtInMods) => {
    const item = toImportRangedWeapon({ name: 'Test Gun', ...fields });
    expect(item.builtInMods).toEqual(builtInMods);
  });

  it('maps built-in mods of melee weapons', () => {
    const item = toImportMeleeWeapon({
      name: 'Test Blade',
      type: 'Melee',
      mods: { mod: 'Test Hardening' },
    });
    expect(item.builtInMods).toEqual([{ name: 'Test Hardening', rating: 0 }]);
  });
});

describe('gear mapper', () => {
  it('maps plain gear as gear', () => {
    const item = toImportGear({
      name: 'Medkit',
      category: 'Medical',
      rating: '3',
    });
    expect(item.itemType).toBe('gear');
    expect(item.rating).toBe(3);
  });

  it('keeps ammo accessories without weapon stats as gear', () => {
    const item = toImportGear({ name: 'Spare Clip', category: 'Ammunition' });
    expect(item.itemType).toBe('gear');
  });

  it('does not misclassify gear whose name merely contains "round"', () => {
    const item = toImportGear({
      name: 'Surround Sound System',
      category: 'Electronics',
    });
    expect(item.itemType).toBe('gear');
  });

  it('maps piercing ammo (ap bonus) as ammo with correct sign', () => {
    const item = toImportGear({
      name: 'Ammo: Test Piercing',
      category: 'Ammunition',
      extra: 'Heavy Pistols',
      weaponbonus: { ap: '-3' },
    });
    expect(item.itemType).toBe('ammo');
    expect(item).toMatchObject({
      bonuses: { damage: 0, ap: -3 },
      damageOverride: { value: null, type: '' },
      weaponCategory: 'HEAVY_PISTOLS',
    });
  });

  it('maps Gel Rounds (damage/ap/type) as ammo', () => {
    const item = toImportGear({
      name: 'Ammo: Test Gel Rounds',
      category: 'Ammunition',
      weaponbonus: { ap: '2', damage: '-1', damagetype: 'S' },
    });
    expect(item).toMatchObject({
      bonuses: { damage: -1, ap: 2 },
      damageOverride: { type: 'STUN' },
      gelRounds: true,
    });
  });

  it.each([
    ['Ammo: Test Piercing', { ap: '-3' }],
    ['Ammo: Test Regular', {}],
    ['Ammo: Test Shock', { damage: '-1', damagetype: '(e)' }],
    ['Ammo: Test Gelatin Rounds', { damage: '-1', damagetype: 'S' }],
  ])('does not flag %s as gel rounds', (name, weaponbonus) => {
    const item = toImportGear({ name, category: 'Ammunition', weaponbonus });
    expect(item.gelRounds).toBe(false);
  });

  it.each([
    ['Ammo: Test Gel Rounds', true],
    ['Ammo: Test Impact Rounds', false],
  ])('flags %s on the flat weaponbonus path by name only', (name, expected) => {
    const item = toImportGear({
      name,
      category: 'Ammunition',
      extra: 'Heavy Pistols',
      weaponbonusdamage: '-1S',
      weaponbonusap: '+2',
    });
    expect(item.gelRounds).toBe(expected);
  });

  it('does not leak gelRounds into weapon mods', () => {
    expect(
      toImportWeaponMod({ name: 'Test Gel-Filled Grip' })
    ).not.toHaveProperty('gelRounds');
  });

  it('maps flechette (P(f) stays physical) as ammo', () => {
    const item = toImportGear({
      name: 'Ammo: Test Flechette',
      category: 'Ammunition',
      weaponbonus: { ap: '4', damage: '1', damagetype: 'P(f)' },
    });
    expect(item.damageOverride.type).toBe('PHYSICAL');
  });

  it('parses flat weaponbonusdamage/weaponbonusap from character export', () => {
    const item = toImportGear({
      name: 'Ammo: Test Flechette',
      category: 'Ammunition',
      extra: 'Shotguns',
      weaponbonusdamage: '+1P(f)',
      weaponbonusap: '+4',
      qty: '24',
    });
    expect(item.itemType).toBe('ammo');
    expect(item).toMatchObject({
      bonuses: { damage: 1, ap: 4 },
      damageOverride: { value: null, type: 'PHYSICAL' },
      weaponCategory: 'SHOTGUNS',
      quantity: 24,
    });
  });

  it('falls back to zero bonus when flat weaponbonusdamage has no number', () => {
    const item = toImportGear({
      name: 'Test Weird Ammo',
      category: 'Ammunition',
      weaponbonusdamage: 'S',
      weaponbonusap: '+3',
    });
    expect(item.itemType).toBe('ammo');
    expect(item).toMatchObject({
      bonuses: { damage: 0, ap: 3 },
      damageOverride: { type: '' },
    });
  });

  it('maps shock ammo damagereplace as absolute override', () => {
    const item = toImportGear({
      name: 'Ammo: Test Shock',
      category: 'Ammunition',
      weaponbonus: { apreplace: '-half', damagereplace: '5S(e)' },
    });
    expect(item.damageOverride).toEqual({ value: 5, type: 'ELECTRICITY' });
  });

  it('maps plain ammo (category only, no weaponbonus) as ammo', () => {
    const item = toImportGear({
      name: 'Ammo: Test Regular',
      category: 'Ammunition',
      qty: '100',
    });
    expect(item.itemType).toBe('ammo');
    expect(item).toMatchObject({
      bonuses: { damage: 0, ap: 0 },
      damageOverride: { value: null, type: '' },
      quantity: 100,
      weaponCategory: '',
    });
  });

  it.each([
    ['Minigrenade: Test Frag', 'GRENADE_LAUNCHERS'],
    ['Missile: Test Seeker', 'MISSILE_LAUNCHERS'],
    ['Rocket: Test Blast', 'MISSILE_LAUNCHERS'],
    ['Mortar Round: Test Shell', 'MORTAR_LAUNCHERS'],
    ['Ammo: Test Regular', ''],
  ])(
    'derives the launcher category of %s from its name prefix',
    (name, category) => {
      const item = toImportGear({ name, category: 'Ammunition' });
      expect(item.itemType).toBe('ammo');
      expect(item.weaponCategory).toBe(category);
      if (category) {
        expect(game.system.api.import.vocabulary.ammoCategories).toContain(
          category
        );
      }
    }
  );

  it('prefers the chosen extra over the name prefix', () => {
    const item = toImportGear({
      name: 'Minigrenade: Test Frag',
      category: 'Ammunition',
      extra: 'Shotguns',
    });
    expect(item.weaponCategory).toBe('SHOTGUNS');
  });

  it.each([
    'Grenade: Test Flash',
    'Mine: Test Claymore',
    'Vehicle Missile: Test Hammer',
    'Test Battery Pack',
  ])('maps non-loadable %s as gear', (name) => {
    expect(toImportGear({ name, category: 'Ammunition' }).itemType).toBe(
      'gear'
    );
  });

  it('keeps Speed Loader as gear despite Ammunition category', () => {
    expect(
      toImportGear({ name: 'Speed Loader', category: 'Ammunition' }).itemType
    ).toBe('gear');
  });

  it('maps qty field to quantity', () => {
    const item = toImportGear({
      name: 'Ammo: Test Piercing',
      category: 'Ammunition',
      weaponbonus: { ap: '-3' },
      qty: '50',
    });
    expect(item.quantity).toBe(50);
  });

  it('maps Foci category as focus with equipped', () => {
    const item = toImportGear({
      name: 'Test Focus',
      category: 'Foci',
      rating: '2',
      equipped: 'True',
      cost: '10000',
      avail: '8R',
    });
    expect(item).toMatchObject({
      itemType: 'focus',
      name: 'Test Focus',
      rating: 2,
      equipped: true,
      commerce: { cost: 10000, avail: 8, availability: '8R' },
    });
  });

  it('maps unequipped focus', () => {
    const item = toImportGear({
      name: 'Test Other Focus',
      category: 'Foci',
      rating: '3',
      equipped: 'False',
    });
    expect(item.itemType).toBe('focus');
    expect(item.equipped).toBe(false);
  });

  it('maps Fetishes category as fetish', () => {
    const item = toImportGear({
      name: 'Test Fetish',
      category: 'Fetishes',
      rating: '0',
      cost: '200',
    });
    expect(item).toMatchObject({
      itemType: 'fetish',
      name: 'Test Fetish',
      rating: 0,
    });
    expect(item).not.toHaveProperty('equipped');
  });
});

describe('isAmmunition', () => {
  it('returns true for gear with weaponbonus', () => {
    expect(isAmmunition({ weaponbonus: { ap: '-4' } })).toBe(true);
  });

  it.each([
    'Ammo: Test Regular',
    'Minigrenade: Test Frag',
    'Missile: Test Seeker',
    'Rocket: Test Blast',
    'Mortar Round: Test Shell',
  ])('returns true for loadable %s without weaponbonus', (name) => {
    expect(isAmmunition({ name, category: 'Ammunition' })).toBe(true);
  });

  it.each([
    'Test Regular Ammo',
    'Grenade: Test Flash',
    'Throwing: Test Star',
    'Gyrojet Rocket: Test Spike',
    'Vehicle Missile: Test Hammer',
    'Mortar Round Plugin: Test',
    'Ammo Drum/Box',
    'Spare Clip',
  ])('returns false for non-loadable %s', (name) => {
    expect(isAmmunition({ name, category: 'Ammunition' })).toBe(false);
  });

  it('reads the loadable prefix from the English name', () => {
    expect(
      isAmmunition({
        name: 'Munition: Test Regulär',
        name_english: 'Ammo: Test Regular',
        category: 'Munition',
        category_english: 'Ammunition',
      })
    ).toBe(true);
  });

  it.each([
    [
      'a loadable prefix outside the Ammunition category',
      { name: 'Ammo: Test Regular', category: 'Misc' },
    ],
    ['a non-Ammunition category', { name: 'Medkit', category: 'Medical' }],
  ])('returns false for %s', (_label, record) => {
    expect(isAmmunition(record)).toBe(false);
  });
});

describe('commlink mapper', () => {
  it.each([
    {
      label: 'maps commlink with matrix stats',
      input: {
        name: 'Test Link',
        iscommlink: 'True',
        response: '1',
        signal: '2',
        firewall: '0',
        system: '0',
        cost: '100',
      },
      expected: {
        matrix: { response: 1, signal: 2, firewall: 0, system: 0 },
        commerce: { cost: 100 },
      },
    },
    {
      label: 'defaults matrix stats to 1 when fields are missing',
      input: { name: 'Unknown Link', iscommlink: 'True' },
      expected: {
        matrix: { response: 1, signal: 1, firewall: 1, system: 1 },
      },
    },
  ])('$label', ({ input, expected }) => {
    const item = toImportGear(input);
    expect(item.itemType).toBe('commlink');
    expect(item).toMatchObject(expected);
  });

  it('keeps non-commlink gear as gear', () => {
    const item = toImportGear({
      name: 'Medkit',
      iscommlink: 'False',
      category: 'Medical',
    });
    expect(item.itemType).toBe('gear');
  });

  it('treats missing iscommlink as non-commlink', () => {
    expect(toImportGear({ name: 'Medkit', category: 'Medical' }).itemType).toBe(
      'gear'
    );
  });
});

describe('toImportGear resolves records that match more than one gear kind', () => {
  it('ammo weaponbonus fields take precedence over the iscommlink flag', () => {
    const item = toImportGear({
      name: 'Weird Hybrid Record',
      iscommlink: 'True',
      weaponbonus: { damage: '2', ap: '-1' },
    });
    expect(item.itemType).toBe('ammo');
  });

  it('the iscommlink flag takes precedence over the isprogram flag', () => {
    const item = toImportGear({
      name: 'Weird Hybrid Record',
      iscommlink: 'True',
      isprogram: 'True',
    });
    expect(item.itemType).toBe('commlink');
  });

  it('the isprogram flag takes precedence over Foci category', () => {
    const item = toImportGear({
      name: 'Weird Hybrid Record',
      isprogram: 'True',
      category: 'Foci',
    });
    expect(item.itemType).toBe('program');
  });
});

describe('isCommlink', () => {
  it.each([
    {
      label: 'returns true for iscommlink True',
      record: { iscommlink: 'True' },
      expected: true,
    },
    {
      label: 'is case-insensitive (lowercase)',
      record: { iscommlink: 'true' },
      expected: true,
    },
    {
      label: 'is case-insensitive (uppercase)',
      record: { iscommlink: 'TRUE' },
      expected: true,
    },
    {
      label: 'returns false for False',
      record: { iscommlink: 'False' },
      expected: false,
    },
    { label: 'returns false when missing', record: {}, expected: false },
  ])('$label', ({ record, expected }) => {
    expect(isCommlink(record)).toBe(expected);
  });
});

describe('weapon category constants', () => {
  it('CATEGORY_TO_DAMAGETYPE only uses known weapon categories', () => {
    for (const xmlName of Object.keys(CATEGORY_TO_DAMAGETYPE)) {
      expect(XML_CATEGORY_TO_ENUM[xmlName], xmlName).toBeDefined();
    }
  });
});

describe('spell mapper', () => {
  it('maps combat type, range area and drain', () => {
    const item = toImportSpell({
      name: 'Test Lightning Orb',
      descriptor: 'Indirect, Elemental, Area',
      category: 'Combat',
      type: 'P',
      range: 'LOS (A)',
      damage: 'P',
      duration: 'I',
      dv: '(F/2)+4',
      source: 'TST',
      page: '10',
    });
    expect(item).toMatchObject({
      itemType: 'spell',
      category: 'COMBAT',
      spellType: 'PHYSICAL',
      combatType: 'INDIRECT',
      range: 'LOS',
      area: true,
      element: 'ELECTRICITY',
      duration: 'INSTANT',
      drainModifier: 4,
      damageType: 'PHYSICAL',
    });
  });

  it('reads descriptors (plural) from character-import XML', () => {
    const item = toImportSpell({
      name: 'Test Fire Orb',
      descriptors: 'Indirect, Elemental, Area',
      category: 'Combat',
      type: 'P',
      range: 'LOS (A)',
      damage: 'P',
      duration: 'I',
      dv: '(F/2)+3',
    });
    expect(item.combatType).toBe('INDIRECT');
    expect(item.element).toBe('FIRE');
    expect(item.area).toBe(true);
  });

  it('maps mana touch spells without element', () => {
    const item = toImportSpell({
      name: 'Test Mend',
      descriptor: 'Essence',
      category: 'Health',
      type: 'M',
      range: 'T',
      damage: '0',
      duration: 'P',
      dv: '(F/2)-2',
    });
    expect(item).toMatchObject({
      spellType: 'MANA',
      combatType: 'DIRECT',
      range: 'TOUCH',
      area: false,
      element: '',
      duration: 'PERMANENT',
      drainModifier: -2,
    });
  });

  it('detects (Limited) suffix and strips it from the name', () => {
    const item = toImportSpell({
      name: 'Test Truth (Limited)',
      descriptors: 'Active, Directional',
      category: 'Detection',
      type: 'M',
      range: 'T',
      damage: '',
      duration: 'S',
      dv: '(F/2)',
    });
    expect(item.name).toBe('Test Truth');
    expect(item.limited).toBe(true);
  });

  it('sets limited to false for regular spells', () => {
    const item = toImportSpell({
      name: 'Test Bolt',
      descriptor: 'Direct',
      category: 'Combat',
      type: 'M',
      range: 'LOS',
      damage: 'P',
      duration: 'I',
      dv: '(F/2)',
    });
    expect(item.name).toBe('Test Bolt');
    expect(item.limited).toBe(false);
  });

  it.each([
    ['Test Environment Area', 'Environmental, Area', false],
    ['Test Environment', 'Environmental', false],
    ['Test Mind', 'Mental', true],
    ['Test Mind Area', 'Mental, Area', true],
  ])(
    'flags manipulation spell %s (%s) as opposed=%s',
    (name, descriptor, expected) => {
      const item = toImportSpell({
        name,
        descriptor,
        category: 'Manipulation',
        type: 'M',
        range: 'LOS',
        damage: '',
        duration: 'S',
        dv: '(F/2)',
      });
      expect(item.opposed).toBe(expected);
    }
  );

  it.each([
    ['', false],
    ['Realistic', true],
    ['Obvious', false],
    ['Offensichtlich', false],
  ])('flags illusion spell with descriptor %j as opposed=%s', (d, expected) => {
    const item = toImportSpell({
      name: 'Test Mask',
      descriptor: d,
      category: 'Illusion',
    });
    expect(item.opposed).toBe(expected);
  });

  it.each([['Self'], ['SELBST'], ['S'], [' self (a) ']])(
    'maps range %j to SELF',
    (range) => {
      expect(toImportSpell({ name: 'Test Shield', range }).range).toBe('SELF');
    }
  );

  it('defaults category, type, range, duration and damage type', () => {
    expect(toImportSpell({})).toMatchObject({
      category: 'COMBAT',
      spellType: 'PHYSICAL',
      range: 'LOS',
      area: false,
      duration: 'PERMANENT',
      damageType: 'PHYSICAL',
      drainModifier: 0,
    });
  });

  it.each([
    ['S', 'INSTANT'],
    ['A', 'SUSTAINED'],
    ['P', 'PERMANENT'],
    ['I', 'PERMANENT'],
  ])('maps German duration %s to %s', (duration, expected) => {
    const item = toImportSpell({
      name: 'Test Zauber',
      category: 'Kampfzauber',
      duration,
    });
    expect(item.category).toBe('COMBAT');
    expect(item.duration).toBe(expected);
  });

  it('leaves the element empty for an indirect spell without element keyword', () => {
    const item = toImportSpell({ name: 'Test Push', descriptor: 'Indirect' });
    expect(item).toMatchObject({ combatType: 'INDIRECT', element: '' });
  });

  it.each(['Testzauber', 'Testzauberei', 'Enchantment'])(
    'passes the unknown category %s on for the system to reject',
    (category) => {
      const item = toImportSpell({ name: 'Test Zauber', category });
      expect(item.category).toBe(category.toUpperCase());
      expect(game.system.api.import.vocabulary.spellCategories).not.toContain(
        item.category
      );
    }
  );
});

describe('spell mapper rules', () => {
  /**
   * @param {Record<string, string>} record
   * @returns {Record<string, unknown>}
   */
  const system = (record) => toImportSpell({ name: 'Test Spell', ...record });

  it('names a nameless spell', () => {
    expect(toImportSpell({}).name).toBe('Unnamed Spell');
  });

  it.each([
    ['B', 'TOUCH', false],
    ['T', 'TOUCH', false],
    ['LOS(A)', 'LOS', true],
    ['LOS ( a )', 'LOS', true],
    ['S (F)', 'SELF', true],
    ['LOS (X)', 'LOS', false],
    ['LOI', 'LOS', false],
    ['T (A)', 'TOUCH', true],
  ])('parses range %j as %s with area=%s', (range, expected, area) => {
    expect(system({ range })).toMatchObject({ range: expected, area });
  });

  it.each([
    ['(F/2)+3', 3],
    ['(F/2) + 3', 3],
    ['(F/2)+3 ', 3],
    ['(F/2)-12', -12],
    ['F-1+3', 3],
    ['(F/2)', 0],
  ])('reads drain %j as %i', (dv, expected) => {
    expect(system({ dv }).drainModifier).toBe(expected);
  });

  it.each([
    ['Test Truth (Limited)', 'Test Truth', true],
    ['Test Truth(Limited)', 'Test Truth', true],
    ['Test (Limited) Edition', 'Test (Limited) Edition', false],
    ['Test Wahrheit (begrenzt)', 'Test Wahrheit', true],
  ])('reads the limited suffix of %j', (name, expectedName, limited) => {
    const item = toImportSpell({ name });
    expect(item.name).toBe(expectedName);
    expect(item.limited).toBe(limited);
  });

  it.each([
    ['Kampfzauber', 'COMBAT'],
    ['Detektionszauber', 'DETECTION'],
    ['Wahrnehmungszauber', 'DETECTION'],
    ['Gesundheitszauber', 'HEALTH'],
    ['Heilzauber', 'HEALTH'],
    ['Illusionszauber', 'ILLUSION'],
    ['Manipulationszauber', 'MANIPULATION'],
    ['Geomantiezauber', 'GEOMANCY'],
  ])('maps German category %s to %s', (category, expected) => {
    expect(system({ category }).category).toBe(expected);
  });

  it.each([
    ['Combat', 'COMBAT'],
    ['Détection', 'DETECTION'],
    ['Santé', 'HEALTH'],
    ['Illusion', 'ILLUSION'],
    ['Manipulation', 'MANIPULATION'],
    ['戦闘', 'COMBAT'],
    ['探知', 'DETECTION'],
    ['身体', 'HEALTH'],
    ['幻影', 'ILLUSION'],
    ['操作', 'MANIPULATION'],
  ])('maps French or Japanese category %s to %s', (category, expected) => {
    expect(system({ category, duration: 'S' })).toMatchObject({
      category: expected,
      duration: 'SUSTAINED',
    });
  });

  it.each([
    ['Geomancy Ritual', 'S', 'SUSTAINED'],
    ['Geomatisches Ritual', 'S', 'INSTANT'],
    ['Geomantisches Ritual', 'S', 'INSTANT'],
    ['地霊術儀式', 'S', 'SUSTAINED'],
  ])(
    'maps category %s to GEOMANCY with duration %s as %s',
    (category, duration, expected) => {
      expect(system({ category, duration })).toMatchObject({
        category: 'GEOMANCY',
        duration: expected,
      });
    }
  );

  it.each([
    ['Test Acid Stream', 'ACID'],
    ['Test Lightning Bolt', 'ELECTRICITY'],
    ['Test Flamethrower', 'FIRE'],
    ['Test Radiation Wave', 'RADIATION'],
    ['Test Noise Burst', 'SOUND'],
    ['Test Blast', 'BLAST'],
    ['Test Frost Lance', 'ICE'],
    ['Test Light Flash', 'LIGHT'],
    ['Test Metal Storm', 'METAL'],
    ['Test Sand Storm', 'SAND'],
    ['Test Smoke Cloud', 'SMOKE'],
    ['Test Water Jet', 'WATER'],
  ])('infers the element of indirect spell %s as %s', (name, element) => {
    expect(toImportSpell({ name, descriptor: 'Indirect' }).element).toBe(
      element
    );
  });

  it('infers no element for a direct spell', () => {
    expect(
      toImportSpell({ name: 'Test Fire Touch', descriptor: 'Direct' }).element
    ).toBe('');
  });

  it.each([
    ['Combat', 'Area', true],
    ['Combat', '', false],
    ['Detection', 'Area', false],
    ['Detection', 'Fläche', false],
    ['Health', 'Fläche', true],
  ])('flags %s spells with descriptor %j as area=%s', (category, d, area) => {
    expect(system({ category, descriptor: d, range: 'LOS' }).area).toBe(area);
  });

  it.each([
    ['Detection', 'Active', true],
    ['Detection', 'Passive', false],
    ['Health', 'Negativ', true],
    ['Health', 'Essence', false],
    ['Combat', 'Active, Mental, Negativ', false],
  ])('flags %s spell with descriptor %j as opposed=%s', (category, d, opp) => {
    expect(system({ category, descriptor: d }).opposed).toBe(opp);
  });

  it('does not flag an illusion without descriptor as opposed', () => {
    expect(system({ category: 'Illusion' }).opposed).toBe(false);
  });
});

describe('parseMount', () => {
  it.each([
    ['Top', 'top'],
    ['Barrel', 'barrel'],
    ['Under', 'under'],
    ['Top/Under', 'top'],
    ['', 'internal'],
    [undefined, 'internal'],
  ])('%s -> %s', (raw, expected) => {
    expect(parseMount(raw)).toBe(expected);
  });
});

describe('weapon mod mapper', () => {
  it.each([
    {
      label: 'accessory with mount and recoil compensation',
      input: {
        name: 'Test Bipod',
        mount: 'Under',
        rc: '(1)',
        avail: '3',
        cost: '150',
        source: 'TST',
        page: '11',
      },
      expected: {
        mount: 'under',
        bonuses: { rc: 1 },
        slotCost: 1,
        commerce: { cost: 150, avail: 3 },
      },
    },
    {
      label: 'weapon mod with slots and category',
      input: {
        name: 'Test Firing Mod',
        category: 'Weapon Mod',
        rating: '0',
        slots: '3',
        rc: '2',
        avail: '8R',
        cost: '900',
      },
      expected: {
        mount: 'internal',
        bonuses: { rc: 2 },
        slotCost: 3,
        commerce: { availability: '8R' },
      },
    },
  ])('maps $label', ({ input, expected }) => {
    const item = toImportWeaponMod(input);
    expect(item.itemType).toBe('weaponMod');
    expect(item).toMatchObject(expected);
  });

  it('flags smartgun accessories as granting smartlink', () => {
    expect(
      toImportWeaponMod({ name: 'Smartgun System, Internal' }).grantsSmartlink
    ).toBe(true);
    expect(toImportWeaponMod({ name: 'Test Bipod' }).grantsSmartlink).toBe(
      false
    );
    expect(toImportWeaponMod({}).grantsSmartlink).toBe(false);
  });

  it('produces the import format', () => {
    expect(
      toImportWeaponMod({
        name: 'Test Bipod',
        mount: 'Under',
        rc: '(1)',
        avail: '3R',
        cost: '150',
        source: 'TST',
        page: '11',
      })
    ).toEqual({
      itemType: 'weaponMod',
      name: 'Test Bipod',
      rating: 0,
      commerce: { cost: 150, avail: 3, availability: '3R' },
      bonuses: { damage: 0, ap: 0, rc: 1 },
      grantsSmartlink: false,
      mount: 'under',
      slotCost: 1,
      source: { book: 'TST', page: '11' },
    });
  });
});

describe('toImportArmorMod', () => {
  it('prefers the bought rating of a character export over the maximum', () => {
    expect(
      toImportArmorMod({ name: 'Test Lining', rating: '2', maxrating: '6' })
        .rating
    ).toBe(2);
  });

  it('resolves cost, capacity and availability with the bought rating', () => {
    expect(
      toImportArmorMod({
        name: 'Test Lining',
        rating: '3',
        maxrating: '6',
        cost: 'Rating * 200',
        avail: '(Rating * 4)R',
        armorcapacity: '[Rating * 2]',
      })
    ).toMatchObject({
      rating: 3,
      commerce: { cost: 600, avail: 12, availability: '12R' },
      capacityCost: 6,
    });
  });

  it('prices compendium entries at rating 1', () => {
    expect(
      toImportArmorMod({
        name: 'Test Lining',
        maxrating: '6',
        cost: 'Rating * 200',
        armorcapacity: 'FixedValues([2],[2],[2],[3],[3],[3])',
      })
    ).toMatchObject({
      rating: 1,
      commerce: { cost: 200 },
      capacityCost: 2,
    });
  });

  it('treats a null rating like a missing one', () => {
    expect(
      toImportArmorMod({ name: 'Test Lining', rating: null, maxrating: '6' })
        .rating
    ).toBe(1);
  });

  it('keeps unrated mods at rating 0', () => {
    expect(
      toImportArmorMod({
        name: 'Test Pocket',
        maxrating: '0',
        armorcapacity: '[1]',
      })
    ).toMatchObject({ rating: 0, capacityCost: 1 });
  });
});

describe('mod dispatch', () => {
  it.each([
    {
      label: 'routes armor mods by armorcapacity',
      input: {
        name: 'Test Armor Mod',
        category: 'General',
        b: '0',
        i: '0',
        maxrating: '1',
        armorcapacity: '[3]',
        avail: '5',
        cost: '1200',
      },
      itemType: 'armorMod',
      expected: {
        capacityCost: 3,
        bonuses: { ballistic: 0, impact: 0 },
        rating: 1,
      },
    },
    {
      label: 'routes "Weapon Mod" category to weapon mods',
      input: {
        name: 'Test Vent Mod',
        category: 'Weapon Mod',
        slots: '2',
        rc: '2',
        avail: '7F',
        cost: '500',
      },
      itemType: 'weaponMod',
      expected: { bonuses: { rc: 2 } },
    },
    {
      label:
        'routes remaining mods to vehicle mods and resolves rating bonuses',
      input: {
        name: 'Test Vehicle Armor',
        category: 'All',
        rating: '15',
        slots: '1',
        avail: '6R',
        cost: 'Rating * 150',
        bonus: { armor: 'Rating' },
      },
      itemType: 'vehicleMod',
      expected: {
        bonuses: { armor: 1 },
        slotCost: 1,
        rating: 1,
        commerce: { cost: 150 },
      },
    },
    {
      label: 'reads a flat vehicle handling bonus from the bonus block',
      input: {
        name: 'Test Suspension',
        category: 'Standard',
        rating: '0',
        slots: '1',
        bonus: { handling: '2' },
      },
      itemType: 'vehicleMod',
      expected: { bonuses: { handling: 2 } },
    },
    {
      label: 'multiplies a "Rating * n" vehicle bonus with the rating',
      input: {
        name: 'Test Sensor Upgrade',
        rating: '3',
        maxrating: '6',
        improvesensor: '1',
        cost: 'Rating * 100',
        bonus: { sensor: 'Rating * 2' },
      },
      itemType: 'vehicleMod',
      expected: {
        bonuses: { sensor: 7, speed: 0 },
        rating: 3,
        commerce: { cost: 300 },
      },
    },
    {
      label: 'treats a null maxrating like a compendium entry',
      input: { name: 'Test Plating', rating: '4', maxrating: null },
      itemType: 'vehicleMod',
      expected: { rating: 1 },
    },
    {
      label: 'treats a non-object bonus as no bonus',
      input: { name: 'Test Plain Mod', rating: '2', bonus: 'Rating' },
      itemType: 'vehicleMod',
      expected: { bonuses: { handling: 0, armor: 0 }, slotCost: 1 },
    },
    {
      label: 'needs both b and i for an armor mod without armorcapacity',
      input: { name: 'Test Half Mod', b: '1' },
      itemType: 'vehicleMod',
      expected: {},
    },
    {
      label: 'routes a mod with b and i to armor mods',
      input: { name: 'Test Plate', b: '1', i: '2' },
      itemType: 'armorMod',
      expected: { bonuses: { ballistic: 1, impact: 2 } },
    },
  ])('$label', ({ input, itemType, expected }) => {
    const item = toImportMod(input);
    expect(item.itemType).toBe(itemType);
    expect(item).toMatchObject(expected);
  });
});

describe('critter skills', () => {
  it('maps a collapsed same-tag skill array with force ratings and specs', () => {
    const critter = toImportCritter({
      name: 'Test Spirit',
      category: 'Spirits',
      skills: [
        { '#text': 'Assensing', rating: 'F' },
        { '#text': 'Unarmed Combat', rating: 'F', spec: 'Grapple' },
        'Dodge',
      ],
    });
    expect(critter.skills).toEqual([
      { name: 'Assensing', rating: 0, ratingFormula: 'F', specialization: '' },
      {
        name: 'Unarmed Combat',
        rating: 0,
        ratingFormula: 'F',
        specialization: 'Grapple',
      },
      { name: 'Dodge', rating: 0, ratingFormula: '', specialization: '' },
    ]);
  });

  it('maps mixed skill/group containers including repeated skills', () => {
    const critter = toImportCritter({
      name: 'Test Beast',
      category: 'Mundane Critters',
      skills: {
        skill: [
          { '#text': 'Infiltration', rating: '2' },
          { '#text': 'Tracking', rating: '5' },
        ],
        group: 'Athletics',
      },
    });
    expect(critter.skills).toEqual([
      {
        name: 'Infiltration',
        rating: 2,
        ratingFormula: '',
        specialization: '',
      },
      { name: 'Tracking', rating: 5, ratingFormula: '', specialization: '' },
      { name: 'Athletics', rating: 0, ratingFormula: '', specialization: '' },
    ]);
  });

  it('ignores force formulas for non-force-based critters', () => {
    const critter = toImportCritter({
      name: 'Test Paranormal Beast',
      category: 'Paranormal Critters',
      skills: [{ '#text': 'Dodge', rating: '3' }],
    });
    expect(critter.skills).toEqual([
      { name: 'Dodge', rating: 3, ratingFormula: '', specialization: '' },
    ]);
  });
});

describe('implant grade and essence', () => {
  it('keeps the exported essence for the system to reverse', () => {
    const item = toImportCyberware({
      name: 'Test Eye Ware',
      ess: '0.144',
      grade: 'Alphaware',
    });
    expect(item).toMatchObject({ grade: 'ALPHA', essence: 0.144 });
  });

  it.each([
    ['Standard', 'STANDARD'],
    ['Standard (Second-Hand)', 'SECOND_HAND'],
    ['Standard (Gebraucht)', 'SECOND_HAND'],
    ['Standard (Adapsin)', 'STANDARD'],
    ['Standard (Second-Hand) (Adapsin)', 'SECOND_HAND'],
    ['Standard (Gebraucht) (Adapsin)', 'SECOND_HAND'],
    ['Alphaware', 'ALPHA'],
    ['Alphaware (Adapsin)', 'ALPHA'],
    ['Alphaware (Second-Hand)', 'ALPHA_SECOND_HAND'],
    ['Alphaware (Gebraucht)', 'ALPHA_SECOND_HAND'],
    ['Alphaware (Second-Hand) (Adapsin)', 'ALPHA_SECOND_HAND'],
    ['Betaware', 'BETA'],
    ['Betaware (Adapsin)', 'BETA'],
    ['Betaware (Second-Hand)', 'BETA'],
    ['Deltaware', 'DELTA'],
    ['Deltaware (Adapsin)', 'DELTA'],
    ['Second-Hand', 'SECOND_HAND'],
    ['used', 'SECOND_HAND'],
    ['secondhand', 'SECOND_HAND'],
    ['', 'STANDARD'],
    ['Test Grade', 'STANDARD'],
  ])('maps the grade "%s" to %s', (grade, expected) => {
    const item = toImportCyberware({ name: 'Test Ware', ess: '1', grade });
    expect(item.grade).toBe(expected);
  });

  it('prefers the English grade over the translated one', () => {
    const item = toImportCyberware({
      name: 'Test Ware',
      ess: '1',
      grade: 'Test Grade',
      grade_english: 'Alphaware (Second-Hand)',
    });
    expect(item.grade).toBe('ALPHA_SECOND_HAND');
  });

  it.each([
    ['Standard (Adapsin)', true],
    ['Alphaware (Gebraucht) (Adapsin)', true],
    ['Alphaware', false],
  ])('flags adapsin for the cyberware grade "%s"', (grade, expected) => {
    const item = toImportCyberware({ name: 'Test Ware', ess: '1', grade });
    expect(item.adapsin).toBe(expected);
  });

  it('never flags adapsin on bioware', () => {
    const item = toImportBioware({
      name: 'Test Gland',
      ess: '1',
      grade: 'Standard (Adapsin)',
    });
    expect(item.adapsin).toBe(false);
  });
});

describe('resolveEssenceModifiers', () => {
  it('detects English and German biocompatibility with the type from parens', () => {
    expect(
      resolveEssenceModifiers([{ name: 'Biocompatability (Cyberware)' }])
    ).toEqual({ biocompatibility: 'CYBERWARE', sensitiveSystem: false });
    expect(
      resolveEssenceModifiers([{ name: 'Biokompatibilität (Cyberware)' }])
    ).toEqual({ biocompatibility: 'CYBERWARE', sensitiveSystem: false });
    expect(
      resolveEssenceModifiers([{ name: 'Biocompatibility (Bioware)' }])
    ).toEqual({ biocompatibility: 'BIOWARE', sensitiveSystem: false });
  });

  it('detects sensitive system in both languages', () => {
    expect(resolveEssenceModifiers([{ name: 'Sensitive System' }])).toEqual({
      biocompatibility: '',
      sensitiveSystem: true,
    });
    expect(resolveEssenceModifiers([{ name: 'Empfindliches System' }])).toEqual(
      { biocompatibility: '', sensitiveSystem: true }
    );
  });

  it('does not false-positive on unrelated qualities', () => {
    expect(
      resolveEssenceModifiers([
        { name: 'Weak Immune System' },
        { name: 'Schwaches Immunsystem' },
        { name: 'Restlichtverstärkung' },
      ])
    ).toEqual({ biocompatibility: '', sensitiveSystem: false });
    expect(resolveEssenceModifiers()).toEqual({
      biocompatibility: '',
      sensitiveSystem: false,
    });
  });
});

describe('toImportQuality Exceptional Attribute', () => {
  it('adds an attribute maximum modifier for an English abbreviation', () => {
    const item = toImportQuality({ name: 'Exceptional Attribute (BOD)' });
    expect(item.modifiers).toEqual([
      { target: 'attributeMaximum', key: 'BODY', value: 1 },
    ]);
  });

  it('resolves the German name and abbreviation', () => {
    const item = toImportQuality({ name: 'Außergewöhnliches Attribut (KON)' });
    expect(item.modifiers).toEqual([
      { target: 'attributeMaximum', key: 'BODY', value: 1 },
    ]);
  });

  it('accepts a full attribute key in parentheses', () => {
    const item = toImportQuality({ name: 'Exceptional Attribute (WILLPOWER)' });
    expect(item.modifiers[0].key).toBe('WILLPOWER');
  });

  it.each([
    ['Exceptional Attribute', 'AGI', 'AGILITY'],
    ['Außergewöhnliches Attribut', 'GES', 'AGILITY'],
    ['Exceptional Attribute', 'STRENGTH', 'STRENGTH'],
  ])(
    'reads the attribute of %j from the export extra %j',
    (name, extra, key) => {
      const item = toImportQuality({ name, extra });
      expect(item.name).toBe(name);
      expect(item.modifiers[0].key).toBe(key);
    }
  );

  it('falls back to the English name of a translated export', () => {
    const item = toImportQuality({
      name: 'Attribut außergewöhnlich',
      name_english: 'Exceptional Attribute',
      extra: 'AGI',
    });
    expect(item.name).toBe('Attribut außergewöhnlich');
    expect(item.modifiers[0].key).toBe('AGILITY');
  });

  it('reads the localized name before an unrelated English name', () => {
    const item = toImportQuality({
      name: ' Außergewöhnliches Attribut (GES)',
      name_english: 'Test Quality',
    });
    expect(item.modifiers[0].key).toBe('AGILITY');
  });

  it('names a nameless quality', () => {
    expect(toImportQuality({}).name).toBe('Unnamed Quality');
  });

  it('ignores the extra of other qualities', () => {
    expect(
      toImportQuality({ name: 'Test Quality', extra: 'AGI' }).modifiers
    ).toEqual([]);
  });

  it.each([
    { label: 'no name', name: undefined, extra: 'AGI' },
    { label: 'unknown token', name: 'Exceptional Attribute (XYZ)' },
    {
      label: 'unknown extra',
      name: 'Exceptional Attribute',
      extra: 'XYZ',
    },
    { label: 'catalog form without parens', name: 'Exceptional Attribute' },
    {
      label: 'unparenthesized suffix',
      name: 'Exceptional Attribute Something',
      extra: 'AGI',
    },
    {
      label: 'prefixed name',
      name: 'Test Exceptional Attribute',
      extra: 'AGI',
    },
    {
      label: 'text after the parentheses',
      name: 'Exceptional Attribute (AGI)x',
    },
  ])('imports the quality without modifiers for $label', ({ name, extra }) => {
    const item = toImportQuality({ name, extra });
    expect(item.modifiers).toEqual([]);
    expect(item.itemType).toBe('quality');
  });
});
