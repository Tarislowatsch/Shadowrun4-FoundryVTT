import { describe, it, expect } from 'vitest';
import {
  evaluateForceFormula,
  resolveAttribute,
  isForceFormula,
  isValidForceFormula,
} from '@domains/magic/force-formula.js';

describe('isForceFormula', () => {
  it.each([
    ['F', true],
    ['F+2', true],
    ['F-3', true],
    ['(F*2)+3', true],
    ['(F/2)+1', true],
    ['3', false],
    ['12', false],
    ['', false],
    [undefined, false],
    [42, false],
  ])('%s -> %s', (input, expected) => {
    expect(isForceFormula(input)).toBe(expected);
  });
});

describe('evaluateForceFormula', () => {
  it.each([
    ['F', 5, 5],
    ['F+2', 5, 7],
    ['F-3', 5, 2],
    ['F-3', 1, 0],
    ['(F*2)+3', 5, 13],
    ['(F/2)+1', 5, 3],
    ['F+0', 3, 3],
    ['F*2', 4, 8],
    ['F', 1, 1],
  ])('%s at Force %i = %i', (formula, force, expected) => {
    expect(evaluateForceFormula(formula, force)).toBe(expected);
  });

  it('returns 0 for empty formula', () => {
    expect(evaluateForceFormula('', 5)).toBe(0);
  });

  it('returns 0 for null', () => {
    expect(evaluateForceFormula(null, 5)).toBe(0);
  });

  it('floors fractional results', () => {
    expect(evaluateForceFormula('F/2', 5)).toBe(2);
  });

  it('clamps negative results to 0', () => {
    expect(evaluateForceFormula('F-10', 3)).toBe(0);
  });

  it.each([
    ['floor(F/2)', 5, 2],
    ['floor(F/3)', 7, 2],
    ['FLOOR(F/2)', 4, 2],
    ['floor(F/2)+floor(F/2)', 5, 4],
    ['(floor(F/2)+1)*2', 5, 6],
  ])('evaluates %s at Force %i = %i', (formula, force, expected) => {
    expect(evaluateForceFormula(formula, force)).toBe(expected);
  });

  it('evaluates a negative number', () => {
    expect(evaluateForceFormula('F+-2', 5)).toBe(3);
  });

  it.each(['F^2', 'F+', 'F/0', '(F+1'])('returns 0 for %s', (formula) => {
    expect(evaluateForceFormula(formula, 5)).toBe(0);
  });
});

describe('isValidForceFormula', () => {
  it.each(['F', 'F+2', '(F*2)-1', 'F / 2', 'floor(F/2)', 'floor(F/3)+1'])(
    'accepts %s',
    (formula) => {
      expect(isValidForceFormula(formula)).toBe(true);
    }
  );

  it.each([
    '',
    '3',
    '6+1D6',
    'F+',
    '(F+1',
    'F+1)',
    'floor F',
    'ceil(F/2)',
    'F^2',
    'F/0',
    '1/(F-F)',
    'F2',
    '()',
    undefined,
    5,
  ])('rejects %s', (formula) => {
    expect(isValidForceFormula(formula)).toBe(false);
  });
});

describe('resolveAttribute', () => {
  it('uses formula when present', () => {
    expect(resolveAttribute({ value: 0, formula: 'F+2' }, 5)).toBe(7);
  });

  it('uses value when no formula', () => {
    expect(resolveAttribute({ value: 4, formula: '' }, 5)).toBe(4);
  });

  it('returns 0 for missing value and empty formula', () => {
    expect(resolveAttribute({ value: 0, formula: '' }, 5)).toBe(0);
  });
});
