import { describe, it, expect } from 'vitest';
import {
  parseDamage,
  parseAmmo,
  parseNumber,
  parseDecimal,
  formatSource,
  sourceOf,
  commerceFields,
  resolveRatingExpression,
  resolveAvailability,
  upper,
  lower,
  isTrue,
  isYes,
  mappedName,
  normalizeSkillName,
  normalizeSkillKey,
  asList,
  parseQualities,
  parsePowerList,
  pickFixedValue,
} from '@importer/mappers/helpers.js';

describe('pickFixedValue', () => {
  it.each([
    ['FixedValues(1,2,3)', 2, '2'],
    ['FixedValues(1,2,3)', 0, '1'],
    ['FixedValues(1,2,3)', 9, '3'],
    ['fixedvalues(1,2)', 2, '2'],
    ['FixedValues(1,2)*2', 2, '2*2'],
    ['FixedValues((1),(2))R', 2, '(2)R'],
    ['FixedValues(1,2', 2, 'FixedValues(1,2'],
    ['FixedValues(1,2', 1, 'FixedValues(1,2'],
    ['Rating * 2', 2, 'Rating * 2'],
    ['3 * FixedValues(1,2)', 2, '3 * FixedValues(1,2)'],
    ['FixedValues((Rating,2),(3))', 1, '(Rating,2)'],
    ['FixedValues((Rating,2),(3))', 2, '(3)'],
    ['FixedValues(1,(2,(3,4)),5)', 2, '(2,(3,4))'],
    ['FixedValues(1,(2,(3,4)),5)', 3, '5'],
    ['FixedValues(1,2,3)', 2.5, '2'],
    ['FixedValues(1,2,3)', -2, '1'],
    ['FixedValues(1,2,3)', NaN, '1'],
    ['FixedValues(1,2)', Infinity, '2'],
    ['FixedValues(😀,2)*2', 1, '😀*2'],
    ['FixedValues(1,2)😀', 2, '2😀'],
  ])('pickFixedValue(%j, %d) -> %j', (expression, rating, expected) => {
    expect(pickFixedValue(expression, rating)).toBe(expected);
  });
});

describe('parseNumber', () => {
  it.each([
    ['-1', 0, -1],
    ['+2', 0, 2],
    ['4R', 0, 4],
    ['-', 0, 0],
    ['-half', 0, 0],
    ['Variable(20-100000)', 0, 20],
    [undefined, 3, 3],
  ])('parseNumber(%j, %i) -> %i', (input, fallback, expected) => {
    expect(parseNumber(input, fallback)).toBe(expected);
  });
});

describe('parseDecimal', () => {
  it.each([
    ['0.3', 0, 0.3],
    ['Rating * 0.01', 0, 0.01],
    ['.25', 0, 0.25],
    ['0', 0, 0],
    ['-', 1, 1],
  ])('parseDecimal(%j, %i) -> %f', (input, fallback, expected) => {
    expect(parseDecimal(input, fallback)).toBe(expected);
  });
});

describe('parseAmmo', () => {
  it.each([
    ['30(c)', { capacity: 30, feed: 'c' }],
    ['1(m)', { capacity: 1, feed: 'm' }],
    ['6(cy)', { capacity: 6, feed: 'cy' }],
    ['10(c) or external source', { capacity: 10, feed: 'c' }],
    ['2x50(d)', { capacity: 100, feed: 'd' }],
    ['2x50(d) or 2x100(d)', { capacity: 100, feed: 'd' }],
    ['4x10(ml)', { capacity: 40, feed: 'ml' }],
    ['2x12(c)', { capacity: 24, feed: 'c' }],
    ['0', { capacity: 0, feed: '' }],
  ])('parseAmmo(%j) splits capacity and feed', (input, expected) => {
    expect(parseAmmo(input)).toEqual(expected);
  });
});

describe('parseDamage', () => {
  it.each([
    ['6P', { damage: 6, damageType: 'PHYSICAL', strengthBased: false }],
    ['5S', { damage: 5, damageType: 'STUN', strengthBased: false }],
    ['5S(e)', { damage: 5, damageType: 'ELECTRICITY', strengthBased: false }],
    ['(STR/2+1)P', { damage: 1, damageType: 'PHYSICAL', strengthBased: true }],
    ['(STR/2)P', { damage: 0, damageType: 'PHYSICAL', strengthBased: true }],

    ['6P(fire)', { damage: 6, damageType: 'FIRE', strengthBased: false }],
    ['6P(acid)', { damage: 6, damageType: 'ACID', strengthBased: false }],
    ['6P(cold)', { damage: 6, damageType: 'ICE', strengthBased: false }],

    ['9P(f)', { damage: 9, damageType: 'PHYSICAL', strengthBased: false }],
    [
      '12P(f) (-1/m)',
      { damage: 12, damageType: 'PHYSICAL', strengthBased: false },
    ],

    ['8G', { damage: 8, damageType: 'STUN', strengthBased: false }],

    ['Grenade', { damage: 0, damageType: 'PHYSICAL', strengthBased: false }],
    ['Missile', { damage: 0, damageType: 'PHYSICAL', strengthBased: false }],

    ['', { damage: 0, damageType: 'PHYSICAL', strengthBased: false }],
    [undefined, { damage: 0, damageType: 'PHYSICAL', strengthBased: false }],
  ])('parseDamage(%j) reads value, type and scaling', (input, expected) => {
    expect(parseDamage(input)).toEqual(expected);
  });
});

describe('formatSource', () => {
  it.each([
    ['SR4', '315', 'SR4 p. 315'],
    ['ARG', '0', 'ARG'],
    ['SR4', '', 'SR4'],
  ])('formatSource(%j, %j) -> %j', (source, page, expected) => {
    expect(formatSource(source, page)).toBe(expected);
  });
});

describe('sourceOf', () => {
  it.each([
    [
      'reads the citation from a record',
      { source: 'SR4', page: '90' },
      'SR4 p. 90',
    ],
    [
      'drops the page when it is the "0" placeholder',
      { source: 'ARG', page: '0' },
      'ARG',
    ],
    ['returns an empty string when no source is present', {}, ''],
  ])('%s', (_label, record, expected) => {
    expect(sourceOf(record)).toBe(expected);
  });
});

describe('resolveRatingExpression', () => {
  it.each([
    [5, 3, 5],
    ['1200', 3, 1200],
    ['[3]', 3, 3],
    ['Rating * 200', 3, 600],
    ['Rating*200', 2, 400],
    ['200 * Rating', 2, 400],
    ['[Rating]', 4, 4],
    ['[Rating+1]', 4, 5],
    ['[Rating * 2]', 3, 6],
    ['(Rating * 6)', 2, 12],
    ['Rating * 50 + 100', 2, 200],
    ['Rating * 1.5', 3, 5],
    ['Rating * 1.5', 2, 3],
    ['10 / Rating', 3, 4],
    ['Rating * 0.1 * 10', 3, 3],
    ['Rating - 1', 1, 0],
    ['2 - 3 * 4', 1, -10],
    ['10 - 2 - 3', 1, 5],
    ['+Rating * 2', 2, 4],
    ['-Rating', 2, -2],
    ['10 / Rating', 2, 5],
    ['FixedValues([1],[1],[2])', 1, 1],
    ['FixedValues([1],[1],[2])', 3, 2],
    ['FixedValues(1,2,3)', 2, 2],
    ['FixedValues([1],[2])', 5, 2],
    ['FixedValues([1],[2])', 0, 1],
    ['FixedValues([1], [2])', 2, 2],
    [' FixedValues([1],[2]) ', 2, 2],
    ['FixedValues(100,200,300)*2', 2, 400],
    ['FixedValues((1),(2))', 2, 2],
  ])('resolveRatingExpression(%j, %i) -> %f', (input, rating, expected) => {
    expect(resolveRatingExpression(input, rating)).toBe(expected);
  });

  it.each([
    ['Armor Cost * 0.1', 3],
    ['8R', 3],
    ['Rating *', 3],
    ['(Rating * 2', 3],
    ['Rating * 2)', 3],
    ['Rating / 0', 3],
    ['', 3],
    ['FixedValues()', 3],
    ['3 * FixedValues([1],[5])', 2],
    ['FixedValues(1,2', 2],
  ])('falls back to parseNumber for %j', (input, rating) => {
    expect(resolveRatingExpression(input, rating, 7)).toBe(
      parseNumber(input, 7)
    );
  });

  it('returns the fallback for missing values', () => {
    expect(resolveRatingExpression(undefined, 3)).toBe(0);
    expect(resolveRatingExpression(null, 3, 4)).toBe(4);
  });
});

describe('resolveAvailability', () => {
  it.each([
    ['8R', 3, '8R'],
    ['12', 3, '12'],
    ['(Rating * 6)R', 2, '12R'],
    ['(Rating * 4)F', 3, '12F'],
    [' (Rating * 6)R ', 2, '12R'],
    ['Rating * 3', 2, '6'],
    ['+2', 2, '+2'],
    ['+(Rating)R', 3, '+3R'],
    ['+(Rating - 3)', 4, '+1'],
    ['+Rating', 2, '+2'],
    ['FixedValues([4],[6])R', 2, '6R'],
    ['FixedValues(4R,8R,12R)', 2, '8R'],
    ['FixedValues(2,4)F', 1, '2F'],
    ['+FixedValues(1,2)', 2, '+2'],
    ['+ FixedValues(1,2)', 2, '+2'],
    ['+ FixedValues(4R,8R)', 2, '+8R'],
    ['FixedValues(4R , 8R )', 2, '8R'],
    ['(Rating * Body)R', 2, '(Rating * Body)R'],
    [undefined, 2, ''],
  ])('resolveAvailability(%j, %i) -> %j', (input, rating, expected) => {
    expect(resolveAvailability(input, rating)).toBe(expected);
  });
});

describe('commerceFields', () => {
  it.each([
    {
      label: 'resolves rating expressions when a rating is given',
      record: { cost: 'Rating * 200', avail: '(Rating * 6)R' },
      rating: 2,
      expected: { cost: 400, avail: 12, availability: '12R' },
    },
    {
      label: 'keeps the first number of an expression without a rating',
      record: { cost: 'Rating * 200', avail: '(Rating * 6)R' },
      rating: undefined,
      expected: { cost: 200, avail: 6, availability: '(Rating * 6)R' },
    },
    {
      label:
        'keeps the first fixed value and decimal availability as before without a rating',
      record: { cost: 'FixedValues(1100,3200)', avail: '0.5' },
      rating: undefined,
      expected: { cost: 1100, avail: 0, availability: '0.5' },
    },
    {
      label: 'extracts cost, avail and the raw availability string',
      record: { cost: '600', avail: '4R' },
      rating: undefined,
      expected: { cost: 600, avail: 4, availability: '4R' },
    },
    {
      label: 'falls back to zero and empty string when fields are missing',
      record: {},
      rating: undefined,
      expected: { cost: 0, avail: 0, availability: '' },
    },
  ])('$label', ({ record, rating, expected }) => {
    expect(commerceFields(record, rating)).toEqual(expected);
  });

  it('trims the raw availability string', () => {
    expect(commerceFields({ avail: ' 4R ' }).availability).toBe('4R');
  });
});

describe('normalizeSkillName', () => {
  it.each([
    ['Automatics', 'automatics'],
    ['Pilot-Ground-Craft', 'pilot ground craft'],
    ['  Blades  ', 'blades'],
    [undefined, ''],
  ])('normalizeSkillName(%j) -> %j', (input, expected) => {
    expect(normalizeSkillName(input)).toBe(expected);
  });

  it('normalizes precomposed and decomposed Unicode umlauts to the same key', () => {
    const precomposed = 'Knüppel';
    const decomposed = 'Knüppel';
    expect(normalizeSkillName(precomposed)).toBe(
      normalizeSkillName(decomposed)
    );
  });
});

describe('upper', () => {
  it.each([
    ['yes', 'YES'],
    ['  Combat  ', 'COMBAT'],
    [undefined, ''],
    [null, ''],
  ])('upper(%j) -> %j', (input, expected) => {
    expect(upper(input)).toBe(expected);
  });
});

describe('lower', () => {
  it.each([
    ['YES', 'yes'],
    ['  Combat  ', 'combat'],
    [undefined, ''],
    [null, ''],
  ])('lower(%j) -> %j', (input, expected) => {
    expect(lower(input)).toBe(expected);
  });
});

describe('isTrue', () => {
  it.each([
    ['TRUE', true],
    ['true', true],
    ['  True  ', true],
    ['False', false],
    ['yes', false],
    ['', false],
    [undefined, false],
    [null, false],
  ])('isTrue(%j) -> %j', (input, expected) => {
    expect(isTrue(input)).toBe(expected);
  });
});

describe('isYes', () => {
  it.each([
    ['YES', true],
    ['yes', true],
    ['  Yes  ', true],
    ['No', false],
    ['true', false],
    ['', false],
    [undefined, false],
    [null, false],
  ])('isYes(%j) -> %j', (input, expected) => {
    expect(isYes(input)).toBe(expected);
  });
});

describe('mappedName', () => {
  it('uses the trimmed record name when present', () => {
    expect(mappedName({ name: '  Ares Predator  ' }, 'Unnamed')).toBe(
      'Ares Predator'
    );
  });

  it.each([
    ['empty string', ''],
    ['whitespace only', '   '],
    ['undefined', undefined],
    ['null', null],
  ])('falls back for a %s name', (_label, name) => {
    expect(mappedName({ name }, 'Unnamed Item')).toBe('Unnamed Item');
  });
});

describe('parseQualities', () => {
  it.each([
    [{}, { positive: [], negative: [] }],
    [{ qualities: 'Test Quality' }, { positive: [], negative: [] }],
    [{ qualities: null }, { positive: [], negative: [] }],
    [
      { qualities: { positive: { quality: 'Test Gift' } } },
      { positive: ['Test Gift'], negative: [] },
    ],
    [
      {
        qualities: {
          positive: ['Test Gift', { '#text': 'Test Talent', select: 'x' }],
          negative: { quality: ['Test Curse', '  '] },
        },
      },
      { positive: ['Test Gift', 'Test Talent'], negative: ['Test Curse'] },
    ],
    [
      { qualities: { positive: 'Test Gift', negative: '' } },
      { positive: ['Test Gift'], negative: [] },
    ],
    [
      { qualities: { negative: { quality: { '#text': 'Test Curse' } } } },
      { positive: [], negative: ['Test Curse'] },
    ],
  ])('normalises %j', (record, expected) => {
    expect(parseQualities(record)).toEqual(expected);
  });
});

describe('parsePowerList', () => {
  it.each([
    [{}, []],
    [{ powers: 'Test Power' }, ['Test Power']],
    [{ powers: '  ' }, []],
    [
      { powers: ['Test Power', { '#text': 'Test Gaze' }, ''] },
      ['Test Power', 'Test Gaze'],
    ],
    [{ powers: { power: 'Test Power' } }, ['Test Power']],
    [
      { powers: { power: { '#text': 'Test Gaze', select: 'x' } } },
      ['Test Gaze (x)'],
    ],
    [
      { powers: { power: { '#text': 'Test Shell', rating: '6' } } },
      ['Test Shell (6)'],
    ],
    [
      {
        powers: { power: { '#text': 'Test Shell', select: 'x', rating: '6' } },
      },
      ['Test Shell (x, 6)'],
    ],
    [
      { powers: { power: { '#text': 'Test Gaze', select: ' ' } } },
      ['Test Gaze'],
    ],
    [{ powers: { power: { '#text': ' ', select: 'x', rating: '6' } } }, []],
    [
      { powers: { power: ['Test Power', 'Test Gaze'] } },
      ['Test Power', 'Test Gaze'],
    ],
    [{ powers: { other: 'Test Power' } }, []],
  ])('normalises %j', (record, expected) => {
    expect(parsePowerList(record, 'powers')).toEqual(expected);
  });
});

describe('asList', () => {
  it.each([
    [undefined, ['item'], []],
    [null, ['item'], []],
    ['Test Entry', ['item'], ['Test Entry']],
    [['a', 'b'], ['item'], ['a', 'b']],
    [{ item: 'a' }, ['item'], ['a']],
    [{ item: ['a', 'b'] }, ['item'], ['a', 'b']],
    [{ item: null }, ['item'], []],
    [{ other: 'x' }, ['item'], []],
    [{ skill: ['a', 'b'], group: 'c' }, ['skill', 'group'], ['a', 'b', 'c']],
  ])('normalises %j for tags %j', (container, tags, expected) => {
    expect(asList(container, ...tags)).toEqual(expected);
  });
});

describe('normalizeSkillKey', () => {
  it.each([
    ['Pistols', 'pistols'],
    ['  Unarmed Combat ', 'unarmedcombat'],
    ['Data-Search', 'datasearch'],
    ['Gun 2', 'gun2'],
    [undefined, ''],
    [null, ''],
  ])('normalises %j to %j', (value, expected) => {
    expect(normalizeSkillKey(value)).toBe(expected);
  });
});
