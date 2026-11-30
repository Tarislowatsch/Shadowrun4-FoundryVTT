import { describe, it, expect } from 'vitest';
import { toItemData } from '@domains/import/to-item-data.js';
import { ImportValidationError } from '@domains/import/import-validation-error.js';
import { IMPORT_VOCABULARY } from '@domains/import/vocabulary.js';
import { SR4MetatypeData } from '@models/items/metatype.model.js';

const ATTRIBUTE_KEYS = [
  'body',
  'agility',
  'reaction',
  'strength',
  'charisma',
  'intuition',
  'logic',
  'willpower',
  'initiative',
  'edge',
  'magic',
  'resonance',
  'essence',
];

/**
 * @param {() => unknown} fn
 * @returns {ImportValidationError}
 */
function catchError(fn) {
  try {
    fn();
  } catch (err) {
    return /** @type {ImportValidationError} */ (err);
  }
  throw new Error('expected an ImportValidationError');
}

describe('toItemData – metatype', () => {
  it('maps the format onto metatype item data', () => {
    expect(
      toItemData({
        itemType: 'metatype',
        name: 'Testkauz',
        category: 'Testvolk',
        bp: 25,
        baseMetatype: 'Testmensch',
        attributes: {
          BODY: { min: 2, max: 7, aug: 10 },
          INITIATIVE: { min: 3, max: 13, aug: 19 },
        },
        movement: '10/25',
        qualities: { positive: ['Testblick'], negative: ['Testallergie'] },
        reach: 1,
        armorBallistic: 1,
        armorImpact: 2,
        powers: ['Testhaut'],
        optionalPowers: ['Testklaue'],
        source: { book: 'TB', page: '12', sourceId: 'abc' },
      })
    ).toEqual({
      name: 'Testkauz',
      type: 'Metatype',
      system: {
        category: 'Testvolk',
        bp: 25,
        baseMetatype: 'Testmensch',
        attributes: expect.objectContaining({
          body: { min: 2, max: 7, aug: 10 },
          initiative: { min: 3, max: 13, aug: 19 },
        }),
        movement: '10/25',
        qualities: { positive: ['Testblick'], negative: ['Testallergie'] },
        reach: 1,
        armorBallistic: 1,
        armorImpact: 2,
        powers: ['Testhaut'],
        optionalPowers: ['Testklaue'],
        source: 'TB p. 12',
        sourceId: 'abc',
      },
    });
  });

  it('fills in defaults', () => {
    expect(toItemData({ itemType: 'metatype', name: 'Testkauz' })).toEqual({
      name: 'Testkauz',
      type: 'Metatype',
      system: {
        category: 'Metahuman',
        bp: 0,
        baseMetatype: '',
        attributes: expect.any(Object),
        movement: '',
        qualities: { positive: [], negative: [] },
        reach: 0,
        armorBallistic: 0,
        armorImpact: 0,
        powers: [],
        optionalPowers: [],
        source: '',
        sourceId: '',
      },
    });
  });

  it('fills in the attribute limits of the metatype item', () => {
    const { attributes } = toItemData({
      itemType: 'metatype',
      name: 'Testkauz',
    }).system;
    expect(Object.keys(attributes)).toEqual(ATTRIBUTE_KEYS);
    expect(attributes.body).toEqual({ min: 1, max: 6, aug: 9 });
    expect(attributes.initiative).toEqual({ min: 2, max: 12, aug: 18 });
    expect(attributes.edge).toEqual({ min: 2, max: 7, aug: 7 });
    expect(attributes.magic).toEqual({ min: 1, max: 6, aug: 6 });
    expect(attributes.essence).toEqual({ min: 0, max: 6, aug: 6 });
  });

  it('uses the attribute limit defaults of the metatype item model', () => {
    expect(
      toItemData({ itemType: 'metatype', name: 'Testkauz' }).system.attributes
    ).toEqual(SR4MetatypeData.defineSchema().attributes.clean(undefined));
  });

  it('raises negative attribute limits to 0', () => {
    const { attributes } = toItemData({
      itemType: 'metatype',
      name: 'Testkauz',
      attributes: { BODY: { min: -1, max: 6, aug: 9 } },
    }).system;
    expect(attributes.body.min).toBe(0);
  });

  it('ignores attribute keys outside the vocabulary', () => {
    const { attributes } = toItemData({
      itemType: 'metatype',
      name: 'Testkauz',
      attributes: { body: { min: 4, max: 4, aug: 4 } },
    }).system;
    expect(attributes.body).toEqual({ min: 1, max: 6, aug: 9 });
  });

  it.each([
    ['a blank category', { category: '' }],
    ['a blank quality', { qualities: { positive: [''] } }],
    ['a blank power', { powers: [' '] }],
    ['a non-numeric limit', { attributes: { BODY: { min: 'abc' } } }],
  ])('rejects %s', (_label, extra) => {
    expect(() =>
      toItemData({ itemType: 'metatype', name: 'Testkauz', ...extra })
    ).toThrow(ImportValidationError);
  });
});

describe('toItemData – critter', () => {
  it('maps the format onto critter template item data', () => {
    expect(
      toItemData({
        itemType: 'critter',
        name: 'Testgeist',
        category: 'Testgeister',
        actorType: 'spirit',
        bp: 0,
        baseTemplate: 'Urgeist',
        attributes: {
          BODY: { formula: 'F+1' },
          ESSENCE: { formula: 'F' },
          EDGE: { value: 2 },
        },
        movement: '10/25',
        qualities: { positive: ['Testsinn'], negative: [] },
        reach: 1,
        armorBallistic: 2,
        armorImpact: 3,
        powers: ['Testgestalt'],
        optionalPowers: ['Testschrei'],
        complexForms: ['Testform'],
        optionalComplexForms: ['Testform 2'],
        skills: [
          { name: 'Testkunde', ratingFormula: 'floor(F/2)' },
          { name: 'Testsprung', rating: 3, specialization: 'Weit' },
        ],
        source: { book: 'TB', page: '3' },
      })
    ).toEqual({
      name: 'Testgeist',
      type: 'CritterTemplate',
      system: {
        category: 'Testgeister',
        forceBased: true,
        actorType: 'spirit',
        bp: 0,
        baseTemplate: 'Urgeist',
        attributes: expect.objectContaining({
          body: { value: 0, formula: 'F+1' },
          essence: { value: 0, formula: 'F' },
          edge: { value: 2, formula: '' },
          magic: { value: 0, formula: '' },
        }),
        movement: '10/25',
        qualities: { positive: ['Testsinn'], negative: [] },
        reach: 1,
        armorBallistic: 2,
        armorImpact: 3,
        powers: ['Testgestalt'],
        optionalPowers: ['Testschrei'],
        complexForms: ['Testform'],
        optionalComplexForms: ['Testform 2'],
        skills: [
          {
            name: 'Testkunde',
            rating: 0,
            ratingFormula: 'floor(F/2)',
            spec: '',
          },
          { name: 'Testsprung', rating: 3, ratingFormula: '', spec: 'Weit' },
        ],
        source: 'TB p. 3',
        sourceId: '',
      },
    });
  });

  it('fills in defaults', () => {
    const data = toItemData({ itemType: 'critter', name: 'Testkatze' });
    expect(data).toEqual({
      name: 'Testkatze',
      type: 'CritterTemplate',
      system: {
        category: '',
        forceBased: false,
        actorType: 'npc',
        bp: 0,
        baseTemplate: '',
        attributes: expect.any(Object),
        movement: '',
        qualities: { positive: [], negative: [] },
        reach: 0,
        armorBallistic: 0,
        armorImpact: 0,
        powers: [],
        optionalPowers: [],
        complexForms: [],
        optionalComplexForms: [],
        skills: [],
        source: '',
        sourceId: '',
      },
    });
    expect(Object.keys(data.system.attributes)).toEqual(ATTRIBUTE_KEYS);
    expect(data.system.attributes.body).toEqual({ value: 0, formula: '' });
  });

  it.each([
    ['spirit', true],
    ['sprite', true],
    ['npc', false],
  ])('derives forceBased from actorType %s', (actorType, forceBased) => {
    expect(
      toItemData({ itemType: 'critter', name: 'Testwesen', actorType }).system
        .forceBased
    ).toBe(forceBased);
  });

  it('lists the critter actor types in the vocabulary', () => {
    expect(IMPORT_VOCABULARY.critterActorTypes).toEqual([
      'npc',
      'spirit',
      'sprite',
    ]);
  });

  it('lists the template attributes in the vocabulary', () => {
    expect(IMPORT_VOCABULARY.templateAttributes).toEqual(
      ATTRIBUTE_KEYS.map((key) => key.toUpperCase())
    );
  });

  it('rejects an unknown actor type', () => {
    expect(() =>
      toItemData({ itemType: 'critter', name: 'Testwesen', actorType: 'ghost' })
    ).toThrow(ImportValidationError);
  });

  it('rejects a skill without a name', () => {
    expect(() =>
      toItemData({
        itemType: 'critter',
        name: 'Testwesen',
        skills: [{ name: '', rating: 2 }],
      })
    ).toThrow(ImportValidationError);
  });

  it('raises negative attribute values and skill ratings to 0', () => {
    const { system } = toItemData({
      itemType: 'critter',
      name: 'Testkatze',
      attributes: { BODY: { value: -1, formula: '' } },
      skills: [{ name: 'Testkunde', rating: -2 }],
    });
    expect(system.attributes.body).toEqual({ value: 0, formula: '' });
    expect(system.skills[0].rating).toBe(0);
  });

  it.each([
    '6+1D6',
    'F+',
    'ceil(F/2)',
    '3',
    'F*1.5',
    'F+2 (max 6)',
    'floor(2)',
  ])('rejects the invalid attribute formula %s', (formula) => {
    const err = catchError(() =>
      toItemData({
        itemType: 'critter',
        name: 'Testgeist',
        actorType: 'spirit',
        attributes: { BODY: { formula } },
      })
    );
    expect(err).toBeInstanceOf(ImportValidationError);
    expect(err.message).toContain('BODY');
    expect(err.message).toContain(formula);
  });

  it('rejects an invalid skill formula', () => {
    const err = catchError(() =>
      toItemData({
        itemType: 'critter',
        name: 'Testgeist',
        actorType: 'sprite',
        skills: [{ name: 'Testkunde', ratingFormula: 'F*' }],
      })
    );
    expect(err).toBeInstanceOf(ImportValidationError);
    expect(err.message).toContain('Testkunde');
  });

  it('rejects an attribute formula on an npc template', () => {
    const err = catchError(() =>
      toItemData({
        itemType: 'critter',
        name: 'Testdrache',
        attributes: { MAGIC: { formula: 'F' } },
      })
    );
    expect(err).toBeInstanceOf(ImportValidationError);
    expect(err.message).toContain('MAGIC');
    expect(err.message).toContain('npc');
  });

  it('rejects a skill formula on an npc template', () => {
    const err = catchError(() =>
      toItemData({
        itemType: 'critter',
        name: 'Testdrache',
        skills: [{ name: 'Testkunde', ratingFormula: 'F' }],
      })
    );
    expect(err).toBeInstanceOf(ImportValidationError);
    expect(err.message).toContain('Testkunde');
    expect(err.message).toContain('npc');
  });
});
