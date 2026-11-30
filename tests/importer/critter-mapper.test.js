import { describe, it, expect } from 'vitest';
import {
  toImportCritter,
  toImportCritterVariant,
} from '@importer/mappers/index.js';
import { useFakeSystemApi } from '../helpers/fake-system-api.js';

useFakeSystemApi();

describe('toImportCritter', () => {
  it('builds the import format of a spirit', () => {
    const data = toImportCritter({
      name: 'Testgeist',
      category: 'Spirits',
      bodmin: 'F+1',
      edgmin: '2',
      skills: { skill: [{ '#text': 'Testkunde', rating: 'floor(F/2)' }] },
      complexforms: { complexform: 'Testform' },
      source: 'TST',
      page: '7',
    });
    expect(data).toEqual({
      itemType: 'critter',
      name: 'Testgeist',
      category: 'Spirits',
      actorType: 'spirit',
      bp: 0,
      attributes: expect.any(Object),
      movement: '',
      qualities: { positive: [], negative: [] },
      reach: 0,
      armorBallistic: 0,
      armorImpact: 0,
      powers: [],
      optionalPowers: [],
      complexForms: ['Testform'],
      optionalComplexForms: [],
      skills: [
        {
          name: 'Testkunde',
          rating: 0,
          ratingFormula: 'floor(F/2)',
          specialization: '',
        },
      ],
      source: { book: 'TST', page: '7' },
    });
    expect(data.attributes.BODY).toEqual({ value: 0, formula: 'F+1' });
    expect(data.attributes.EDGE).toEqual({ value: 2, formula: '' });
  });

  it('turns a formula of an npc critter into a value', () => {
    const data = toImportCritter({
      name: 'Testdrache',
      category: 'Dracoforms',
      bodmin: '6+1D6',
      skills: { skill: { '#text': 'Testkunde', rating: 'F' } },
    });
    expect(data.actorType).toBe('npc');
    expect(data.attributes.BODY).toEqual({ value: 6, formula: '' });
    expect(data.skills).toEqual([
      { name: 'Testkunde', rating: 0, ratingFormula: '', specialization: '' },
    ]);
  });

  it('lets a variant override qualities, optional complex forms and skills', () => {
    const data = toImportCritterVariant(
      {
        name: 'Testvariante',
        qualities: { positive: { quality: 'Testsinn' } },
        optionalcomplexforms: { complexform: 'Testoption' },
        skills: { skill: { '#text': 'Testflug', rating: 'F+1' } },
      },
      {
        name: 'Testgeist',
        category: 'Spirits',
        qualities: { positive: { quality: 'Testblick' } },
        skills: { skill: 'Testkunde' },
      }
    );
    expect(data.qualities.positive).toEqual(['Testsinn']);
    expect(data.optionalComplexForms).toEqual(['Testoption']);
    expect(data.skills).toEqual([
      { name: 'Testflug', rating: 0, ratingFormula: 'F+1', specialization: '' },
    ]);
  });

  it('names the base template of a variant', () => {
    expect(
      toImportCritterVariant(
        { name: 'Testvariante' },
        { name: 'Testgeist', category: 'Sprites' }
      )
    ).toMatchObject({
      itemType: 'critter',
      name: 'Testvariante',
      baseTemplate: 'Testgeist',
      actorType: 'sprite',
    });
  });
});

describe('toImportCritter fields', () => {
  it.each(['F*1.5', 'F+2 (max 6)', 'floor(2)'])(
    'hands the spirit formula %s to the system unchanged',
    (bodmin) => {
      expect(
        toImportCritter({ name: 'Testgeist', category: 'Spirits', bodmin })
          .attributes.BODY
      ).toEqual({ value: 0, formula: bodmin });
    }
  );

  it('hands negative values to the system unchanged', () => {
    const data = toImportCritter({
      name: 'Testkatze',
      category: 'Mundane Critters',
      bodmin: '-1',
      skills: { skill: { '#text': 'Testkunde', rating: '-2' } },
    });
    expect(data.attributes.BODY).toEqual({ value: -1, formula: '' });
    expect(data.skills[0].rating).toBe(-2);
  });

  it('maps a fixed-stat mundane critter', () => {
    const item = toImportCritter({
      name: 'Test Beast',
      category: 'Mundane Critters',
      bp: '0',
      bodmin: '4',
      bodmax: '4',
      bodaug: '4',
      agimin: '5',
      agimax: '5',
      agiaug: '5',
      reamin: '2',
      reamax: '2',
      reaaug: '2',
      strmin: '4',
      strmax: '4',
      straug: '4',
      chamin: '2',
      chamax: '2',
      chaaug: '2',
      intmin: '4',
      intmax: '4',
      intaug: '4',
      logmin: '2',
      logmax: '2',
      logaug: '2',
      wilmin: '2',
      wilmax: '2',
      wilaug: '2',
      inimin: '3',
      inimax: '11',
      iniaug: '17',
      edgmin: '2',
      edgmax: '2',
      edgaug: '5',
      magmin: '0',
      magmax: '6',
      magaug: '6',
      resmin: '0',
      resmax: '6',
      resaug: '6',
      essmin: '0',
      essmax: '6',
      essaug: '6',
      movement: '12/40',
      source: 'TST',
      page: '1',
    });

    expect(item.itemType).toBe('critter');
    expect(item.category).toBe('Mundane Critters');
    expect(item.actorType).toBe('npc');
    expect(item.attributes.BODY).toEqual({ value: 4, formula: '' });
    expect(item.attributes.AGILITY).toEqual({ value: 5, formula: '' });
    expect(item.movement).toBe('12/40');
  });

  it('maps a force-based spirit with formula attributes', () => {
    const item = toImportCritter({
      name: 'Test Spirit',
      category: 'Spirits',
      bp: '0',
      bodmin: 'F+3',
      bodmax: 'F+3',
      bodaug: 'F+3',
      agimin: 'F+1',
      agimax: 'F+1',
      agiaug: 'F+1',
      reamin: 'F+2',
      reamax: 'F+2',
      reaaug: 'F+2',
      strmin: 'F-1',
      strmax: 'F-1',
      straug: 'F-1',
      chamin: 'F',
      chamax: 'F',
      chaaug: 'F',
      intmin: 'F',
      intmax: 'F',
      intaug: 'F',
      logmin: 'F',
      logmax: 'F',
      logaug: 'F',
      wilmin: 'F',
      wilmax: 'F',
      wilaug: 'F',
      inimin: '(F*2)+2',
      inimax: '(F*2)+2',
      iniaug: '(F*2)+2',
      edgmin: 'F',
      edgmax: 'F',
      edgaug: 'F',
      magmin: 'F',
      magmax: 'F',
      magaug: 'F',
      resmin: '0',
      resmax: '6',
      resaug: '6',
      essmin: '0',
      essmax: '6',
      essaug: '6',
      movement: 'Fly 12/30',
      source: 'TST',
      page: '2',
    });

    expect(item.itemType).toBe('critter');
    expect(item.actorType).toBe('spirit');
    expect(item.attributes.BODY).toEqual({ value: 0, formula: 'F+3' });
    expect(item.attributes.STRENGTH).toEqual({ value: 0, formula: 'F-1' });
    expect(item.attributes.INITIATIVE).toEqual({
      value: 0,
      formula: '(F*2)+2',
    });
    expect(item.attributes.RESONANCE).toEqual({ value: 0, formula: '' });
  });

  it('maps a sprite category to sprite actorType', () => {
    const item = toImportCritter({
      name: 'Test Sprite',
      category: 'Sprites',
      bp: '0',
      bodmin: '0',
      agimin: 'F+1',
      reamin: 'F+3',
      strmin: '0',
      chamin: 'F',
      intmin: 'F+1',
      logmin: 'F+2',
      wilmin: '0',
      inimin: '(F*2)',
      edgmin: 'F',
      magmin: '0',
      resmin: 'F',
      essmin: '0',
      source: 'TST',
      page: '3',
    });

    expect(item.actorType).toBe('sprite');
    expect(item.attributes.AGILITY).toEqual({ value: 0, formula: 'F+1' });
  });

  it('parses powers from critter record', () => {
    const item = toImportCritter({
      name: 'Test Paranormal Beast',
      category: 'Paranormal Critters',
      bodmin: '6',
      agimin: '4',
      reamin: '5',
      strmin: '6',
      chamin: '2',
      intmin: '4',
      logmin: '2',
      wilmin: '4',
      inimin: '5',
      edgmin: '3',
      magmin: '3',
      resmin: '0',
      essmin: '0',
      powers: {
        power: ['Test Power A', 'Test Power B', 'Test Power C', 'Test Power D'],
      },
      source: 'TST',
      page: '4',
    });

    expect(item.powers).toEqual([
      'Test Power A',
      'Test Power B',
      'Test Power C',
      'Test Power D',
    ]);
  });
});

describe('toImportCritterVariant fields', () => {
  it('inherits parent attributes and overrides variant-specific data', () => {
    const parent = {
      name: 'Test Hive Spirit',
      category: 'Insect Spirits',
      bp: '0',
      bodmin: 'F+3',
      agimin: 'F+2',
      reamin: 'F+2',
      strmin: 'F',
      chamin: 'F',
      intmin: 'F',
      logmin: 'F',
      wilmin: 'F',
      inimin: '(F*2)+2',
      edgmin: 'F',
      magmin: 'F',
      resmin: '0',
      essmin: '0',
      movement: '12/40',
      source: 'TST',
      page: '5',
      powers: { power: ['Test Power A', 'Test Power B'] },
    };

    const variant = {
      name: 'Test Variant',
      bp: '0',
      powers: { power: ['Test Power C', 'Test Power B'] },
      source: 'TST',
      page: '6',
    };

    const item = toImportCritterVariant(variant, parent);

    expect(item.name).toBe('Test Variant');
    expect(item.baseTemplate).toBe('Test Hive Spirit');
    expect(item.actorType).toBe('spirit');
    expect(item.attributes.BODY).toEqual({ value: 0, formula: 'F+3' });
    expect(item.powers).toEqual(['Test Power C', 'Test Power B']);
  });
});

describe('toImportCritter skills', () => {
  it.each([
    [undefined, []],
    [
      'Test Skill',
      [
        {
          name: 'Test Skill',
          rating: 0,
          ratingFormula: '',
          specialization: '',
        },
      ],
    ],
    [
      { skill: { '#text': 'Test Skill', rating: '3' } },
      [
        {
          name: 'Test Skill',
          rating: 3,
          ratingFormula: '',
          specialization: '',
        },
      ],
    ],
    [
      [
        'Test Skill',
        { '#text': 'Test Craft', rating: '2', spec: 'Test Spec' },
        '',
      ],
      [
        {
          name: 'Test Skill',
          rating: 0,
          ratingFormula: '',
          specialization: '',
        },
        {
          name: 'Test Craft',
          rating: 2,
          ratingFormula: '',
          specialization: 'Test Spec',
        },
      ],
    ],
    [
      {
        skill: ['Test Skill', 'Test Craft'],
        group: { '#text': 'Test Group', rating: '1' },
        other: 'x',
      },
      [
        {
          name: 'Test Skill',
          rating: 0,
          ratingFormula: '',
          specialization: '',
        },
        {
          name: 'Test Craft',
          rating: 0,
          ratingFormula: '',
          specialization: '',
        },
        {
          name: 'Test Group',
          rating: 1,
          ratingFormula: '',
          specialization: '',
        },
      ],
    ],
  ])('normalises skills %j', (skills, expected) => {
    const item = toImportCritter({
      name: 'Test Beast',
      category: 'Mundane Critters',
      skills,
    });
    expect(item.skills).toEqual(expected);
  });
});

describe('toImportCritter complex forms', () => {
  it('keeps a single complex form and optional complex form', () => {
    const item = toImportCritter({
      name: 'Test Sprite',
      category: 'Sprites',
      complexforms: { complexform: { '#text': 'Test Form', rating: 'F' } },
      optionalcomplexforms: { complexform: 'Test Option' },
    });
    expect(item.complexForms).toEqual(['Test Form']);
    expect(item.optionalComplexForms).toEqual(['Test Option']);
  });

  it('lets a variant override a single complex form', () => {
    const item = toImportCritterVariant(
      { name: 'Test Variant', complexforms: { complexform: 'Test Form' } },
      { name: 'Test Sprite', category: 'Sprites' }
    );
    expect(item.complexForms).toEqual(['Test Form']);
  });
});

describe('toImportCritter skill entry shapes', () => {
  it('trims names and specs and skips null or nameless entries', () => {
    const item = toImportCritter({
      name: 'Test Beast',
      category: 'Mundane Critters',
      skills: [
        null,
        ' Test Skill ',
        { rating: '2' },
        { '#text': 'Test Craft', spec: ' Test Spec ' },
      ],
    });
    expect(item.skills).toEqual([
      { name: 'Test Skill', rating: 0, ratingFormula: '', specialization: '' },
      {
        name: 'Test Craft',
        rating: 0,
        ratingFormula: '',
        specialization: 'Test Spec',
      },
    ]);
  });
});
