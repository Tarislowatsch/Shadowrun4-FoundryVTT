import { describe, it, expect } from 'vitest';
import {
  toImportMetatype,
  toImportMetavariant,
} from '@importer/mappers/index.js';
import { useFakeSystemApi } from '../helpers/fake-system-api.js';

useFakeSystemApi();

const testMetatype = {
  name: 'Test Folk',
  category: 'Test Category',
  bp: '20',
  bodmin: '2',
  bodmax: '7',
  bodaug: '10',
  essmax: '6',
  movement: ' 10/25 ',
  qualities: {
    positive: { quality: 'Test Sight' },
    negative: { quality: ['Test Allergy', 'Test Taint'] },
  },
  bonus: { reach: '1', armor: { b: '1', i: '2' } },
  powers: { power: 'Test Hide' },
  optionalpowers: { power: ['Test Claw', { '#text': 'Test Gaze' }] },
  source: 'TST',
  page: '12',
};

describe('toImportMetatype', () => {
  it('builds the import format', () => {
    const data = toImportMetatype(testMetatype);
    expect(data).toEqual({
      itemType: 'metatype',
      name: 'Test Folk',
      category: 'Test Category',
      bp: 20,
      attributes: expect.any(Object),
      movement: '10/25',
      qualities: {
        positive: ['Test Sight'],
        negative: ['Test Allergy', 'Test Taint'],
      },
      reach: 1,
      armorBallistic: 1,
      armorImpact: 2,
      powers: ['Test Hide'],
      optionalPowers: ['Test Claw', 'Test Gaze'],
      source: { book: 'TST', page: '12' },
    });
    expect(Object.keys(data.attributes)).toHaveLength(13);
    expect(data.attributes.BODY).toEqual({ min: 2, max: 7, aug: 10 });
    expect(data.attributes.ESSENCE).toEqual({ min: 0, max: 6, aug: 0 });
  });

  it('names the base metatype of a variant', () => {
    expect(
      toImportMetavariant({ name: 'Test Variant' }, testMetatype)
    ).toMatchObject({
      itemType: 'metatype',
      name: 'Test Variant',
      baseMetatype: 'Test Folk',
      category: 'Test Category',
      source: { book: '', page: '' },
    });
  });
});

describe('toImportMetatype fields', () => {
  it('maps attributes, qualities, bonus and powers', () => {
    const data = toImportMetatype(testMetatype);
    expect(data).toMatchObject({
      itemType: 'metatype',
      name: 'Test Folk',
      category: 'Test Category',
      bp: 20,
      movement: '10/25',
      qualities: {
        positive: ['Test Sight'],
        negative: ['Test Allergy', 'Test Taint'],
      },
      reach: 1,
      armorBallistic: 1,
      armorImpact: 2,
      powers: ['Test Hide'],
      optionalPowers: ['Test Claw', 'Test Gaze'],
    });
    expect(data).not.toHaveProperty('baseMetatype');
  });

  it.each([[{}], [{ category: '  ' }]])(
    'falls back to the Metahuman category for %j',
    (record) => {
      expect(toImportMetatype(record).category).toBe('Metahuman');
    }
  );

  it('falls back to defaults for an empty record', () => {
    expect(toImportMetatype({ category: '  ' })).toMatchObject({
      name: 'Unnamed Metatype',
      category: 'Metahuman',
      bp: 0,
      movement: '',
      qualities: { positive: [], negative: [] },
      reach: 0,
      armorBallistic: 0,
      armorImpact: 0,
      powers: [],
      optionalPowers: [],
      source: { book: '', page: '' },
    });
  });

  it('ignores a bonus without armor', () => {
    expect(
      toImportMetatype({ name: 'Test Folk', bonus: { reach: '2' } })
    ).toMatchObject({ reach: 2, armorBallistic: 0, armorImpact: 0 });
  });
});

describe('toImportMetavariant fields', () => {
  it('inherits everything the variant does not override', () => {
    const data = toImportMetavariant(
      { name: 'Test Variant', source: 'TST2', page: '3' },
      testMetatype
    );
    expect(data).toMatchObject({
      name: 'Test Variant',
      baseMetatype: 'Test Folk',
      bp: 20,
      qualities: {
        positive: ['Test Sight'],
        negative: ['Test Allergy', 'Test Taint'],
      },
      reach: 1,
      armorBallistic: 1,
      armorImpact: 2,
      powers: ['Test Hide'],
      optionalPowers: ['Test Claw', 'Test Gaze'],
      source: { book: 'TST2', page: '3' },
    });
    expect(data.attributes.BODY).toEqual({ min: 2, max: 7, aug: 10 });
  });

  it('lets the variant override qualities, bonus and powers', () => {
    const data = toImportMetavariant(
      {
        name: 'Test Variant',
        bp: '25',
        qualities: { negative: { quality: 'Test Curse' } },
        bonus: { reach: '0' },
        powers: { power: 'Test Shell' },
        optionalpowers: { power: 'Test Spike' },
      },
      testMetatype
    );
    expect(data).toMatchObject({
      bp: 25,
      qualities: { positive: ['Test Sight'], negative: ['Test Curse'] },
      reach: 0,
      armorBallistic: 0,
      armorImpact: 0,
      powers: ['Test Shell'],
      optionalPowers: ['Test Spike'],
    });
  });

  it.each([[{}], [{ name: '  ' }]])(
    'falls back to a default name for %j',
    (variant) => {
      expect(toImportMetavariant(variant, testMetatype).name).toBe(
        'Unnamed Metavariant'
      );
    }
  );

  it('keeps the base bonus when the variant bonus has no fields', () => {
    expect(
      toImportMetavariant(
        { name: 'Test Variant', bonus: 'Test Text' },
        testMetatype
      )
    ).toMatchObject({ reach: 1, armorBallistic: 1, armorImpact: 2 });
  });
});
