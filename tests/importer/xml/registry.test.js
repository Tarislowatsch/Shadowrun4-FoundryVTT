import { describe, it, expect } from 'vitest';
import { TAG_CONFIGS } from '@importer/xml/registry.js';
import {
  toImportCritter,
  toImportCritterVariant,
  toImportMetatype,
  toImportMetavariant,
} from '@importer/mappers/index.js';
import { useFakeSystemApi } from '../../helpers/fake-system-api.js';

useFakeSystemApi();

/**
 * @param {string} tag
 * @returns {import('@importer/xml/registry.js').TagConfig}
 */
const config = (tag) => TAG_CONFIGS.find((c) => c.xmlTag === tag);

/**
 * @param {string} tag
 * @param {Record<string, unknown>} record
 * @returns {[string, string]}
 */
const labels = (tag, record) => [
  config(tag).typeLabel(record),
  config(tag).subcategory(record),
];

describe('TAG_CONFIGS', () => {
  it('has one config per XML tag', () => {
    const tags = TAG_CONFIGS.map((c) => c.xmlTag);
    expect(new Set(tags).size).toBe(tags.length);
  });

  describe('weapon', () => {
    it.each([
      [{ type: 'Melee' }, ['Melee Weapons', 'Melee Weapons']],
      [{ type: 'Ranged' }, ['Ranged Weapons', 'Ranged Weapons']],
      [{}, ['Ranged Weapons', 'Ranged Weapons']],
      [
        { type: 'melee', category: ' Test Blades ' },
        ['Melee Weapons', 'Test Blades'],
      ],
      [{ category: '  ' }, ['Ranged Weapons', 'Ranged Weapons']],
    ])('labels %j as %j', (record, expected) => {
      expect(labels('weapon', record)).toEqual(expected);
    });
  });

  describe('gear', () => {
    it.each([
      [
        { name: 'Ammo: Test Rounds', category: 'Ammunition' },
        ['Ammunition', 'Ammunition'],
      ],
      [
        { name: 'Test Phone', category: 'Commlinks', iscommlink: 'True' },
        ['Commlinks', 'Commlink'],
      ],
      [
        { name: 'Grenade: Test Bang', category: 'Ammunition' },
        ['Gear', 'Explosives & Ordnance'],
      ],
      [
        { name: 'Test Pouch', category: 'Ammunition' },
        ['Gear', 'Ammo Accessories'],
      ],
      [{ name: 'Test Rope', category: ' Tools ' }, ['Gear', 'Tools']],
      [{ name: 'Test Thing' }, ['Gear', 'Gear']],
    ])('labels %j as %j', (record, expected) => {
      expect(labels('gear', record)).toEqual(expected);
    });
  });

  describe('mod', () => {
    it.each([
      [{ armorcapacity: '2' }, ['Armor Mods', 'Armor Mods']],
      [{ category: 'Weapon Mod' }, ['Weapon Mods', 'Weapon Mod']],
      [{}, ['Vehicle Mods', 'Vehicle Mods']],
      [{ category: ' Test Engine ' }, ['Vehicle Mods', 'Test Engine']],
    ])('labels %j as %j', (record, expected) => {
      expect(labels('mod', record)).toEqual(expected);
    });
  });

  it('labels weapon accessories regardless of the record', () => {
    expect(labels('accessory', { category: 'Test' })).toEqual([
      'Weapon Mods',
      'Weapon Accessories',
    ]);
  });

  describe('mentor', () => {
    it.each([
      [{ category: 'Resonance' }, ['Paragons', 'Resonance']],
      [{ category: 'Test Totem' }, ['Mentor Spirits', 'Test Totem']],
      [{}, ['Mentor Spirits', 'Other']],
    ])('labels %j as %j', (record, expected) => {
      expect(labels('mentor', record)).toEqual(expected);
    });
  });

  describe.each([
    ['armor', 'Armor', 'Armor'],
    ['cyberware', 'Cyberware', 'Cyberware'],
    ['bioware', 'Bioware', 'Bioware'],
    ['spell', 'Spells', 'Spells'],
    ['power', 'Adept Powers', 'Adept Powers'],
    ['program', 'Programs', 'Programs'],
    ['quality', 'Qualities', 'Qualities'],
    ['skill', 'Skills', 'Skills'],
  ])('%s', (tag, typeLabel, fallback) => {
    it('uses the trimmed category as subcategory', () => {
      expect(labels(tag, { category: ' Test Category ' })).toEqual([
        typeLabel,
        'Test Category',
      ]);
    });

    it('falls back when the category is missing or blank', () => {
      expect(labels(tag, {})).toEqual([typeLabel, fallback]);
      expect(labels(tag, { category: ' ' })).toEqual([typeLabel, fallback]);
    });
  });

  describe.each([
    ['metatype', 'Metatypes', 'Metahuman'],
    ['critter', 'Critters', 'Critters'],
  ])('%s', (tag, typeLabel, fallback) => {
    it('uses the category of a base record', () => {
      expect(labels(tag, { category: ' Test Kind ' })).toEqual([
        typeLabel,
        'Test Kind',
      ]);
    });

    it('uses the category of the parent for a variant', () => {
      const record = {
        category: 'Ignored',
        _parentRecord: { category: 'Test Parent Kind' },
      };
      expect(labels(tag, record)).toEqual([typeLabel, 'Test Parent Kind']);
    });

    it('falls back when no category is set', () => {
      expect(labels(tag, {})).toEqual([typeLabel, fallback]);
      expect(labels(tag, { category: 'X', _parentRecord: {} })).toEqual([
        typeLabel,
        fallback,
      ]);
    });
  });

  it.each([
    ['gear', { name: 'Testlampe', category: 'Tools' }, { itemType: 'gear' }],
    [
      'cyberware',
      { name: 'Testauge', ess: '0.2' },
      { itemType: 'implant', implantType: 'CYBERWARE' },
    ],
    [
      'bioware',
      { name: 'Testdrüse', ess: '0.2' },
      { itemType: 'implant', implantType: 'BIOWARE' },
    ],
  ])('%s maps the record into the import format', (tag, record, expected) => {
    expect(config(tag).toImport(record)).toMatchObject({
      name: record.name,
      ...expected,
    });
  });

  describe('metatype and critter mapping', () => {
    const base = { name: 'Test Base', category: 'Test Kind' };
    const variant = { name: 'Test Variant', _parentRecord: base };

    it.each([
      ['metatype', toImportMetatype, toImportMetavariant],
      ['critter', toImportCritter, toImportCritterVariant],
    ])('%s maps bases and variants', (tag, mapBase, mapVariant) => {
      expect(config(tag).toImport(base)).toEqual(mapBase(base));
      expect(config(tag).toImport(variant)).toEqual(mapVariant(variant, base));
    });
  });
});
