import { describe, it, expect } from 'vitest';
import { toItemData } from '@domains/import/to-item-data.js';
import { ImportValidationError } from '@domains/import/import-validation-error.js';

/**
 * @param {object} [overrides]
 * @returns {object}
 */
function implantSource(overrides = {}) {
  return {
    itemType: 'implant',
    name: 'Testauge',
    implantType: 'CYBERWARE',
    grade: 'STANDARD',
    adapsin: false,
    essence: 0.5,
    rating: 2,
    capacity: 4,
    commerce: { cost: 1000, avail: 6, availability: '6' },
    source: { book: 'TB', page: '3', sourceId: 'abc' },
    ...overrides,
  };
}

describe('toItemData – implant', () => {
  it('maps the format onto implant item data', () => {
    expect(toItemData(implantSource())).toEqual({
      name: 'Testauge',
      type: 'Implant',
      system: {
        essence: 0.5,
        capacity: 4,
        grade: 'STANDARD',
        type: 'CYBERWARE',
        adapsin: false,
        rating: 2,
        cost: 1000,
        avail: 6,
        availability: '6',
        source: 'TB p. 3',
        sourceId: 'abc',
      },
    });
  });

  it('fills in defaults', () => {
    expect(
      toItemData({ itemType: 'implant', name: 'Testchip' }).system
    ).toMatchObject({
      essence: 0,
      capacity: 0,
      grade: 'STANDARD',
      type: 'CYBERWARE',
      adapsin: false,
      rating: 0,
    });
  });

  it.each([
    ['ALPHA', false, 0.4, 0.5],
    ['DELTA', false, 0.25, 0.5],
    ['SECOND_HAND', false, 0.6, 0.5],
    ['ALPHA_SECOND_HAND', false, 0.48, 0.5],
    ['STANDARD', true, 0.45, 0.5],
    ['ALPHA', true, 0.36, 0.5],
  ])(
    'removes the %s grade (adapsin %s) from the final essence',
    (grade, adapsin, finalEssence, baseEssence) => {
      expect(
        toItemData(implantSource({ grade, adapsin, essence: finalEssence }))
          .system.essence
      ).toBe(baseEssence);
    }
  );

  it('removes the character quality multipliers from the final essence', () => {
    const { system } = toItemData(implantSource({ essence: 0.9 }), {
      essenceModifiers: {
        biocompatibility: 'CYBERWARE',
        sensitiveSystem: true,
      },
    });
    expect(system.essence).toBe(0.5);
  });

  it('ignores quality multipliers for another implant type', () => {
    const { system } = toItemData(
      implantSource({ implantType: 'BIOWARE', essence: 0.5 }),
      {
        essenceModifiers: {
          biocompatibility: 'CYBERWARE',
          sensitiveSystem: true,
        },
      }
    );
    expect(system.essence).toBe(0.5);
  });

  it('applies adapsin only to cyberware', () => {
    const { system } = toItemData(
      implantSource({ implantType: 'BIOWARE', adapsin: true, essence: 0.9 })
    );
    expect(system).toMatchObject({ essence: 0.9, adapsin: false });
  });

  it.each([
    ['null options', null],
    ['null essence modifiers', { essenceModifiers: null }],
  ])('accepts %s', (_label, options) => {
    expect(toItemData(implantSource(), options).system.essence).toBe(0.5);
  });

  it.each([
    ['a lowercase biocompatibility', { biocompatibility: 'cyberware' }],
    ['an unknown biocompatibility', { biocompatibility: 'NANOWARE' }],
    ['a non-boolean sensitive system', { sensitiveSystem: 'yes' }],
  ])('rejects %s', (_label, essenceModifiers) => {
    let error;
    try {
      toItemData(implantSource(), { essenceModifiers });
    } catch (err) {
      error = err;
    }
    expect(error).toBeInstanceOf(ImportValidationError);
    expect(error.itemName).toBe('Testauge');
    expect(error.message).toContain('essenceModifiers');
  });

  it.each([
    ['a string', 'CYBERWARE'],
    ['a number', 5],
    ['a boolean', true],
    ['an array', []],
  ])('rejects essence modifiers given as %s', (_label, essenceModifiers) => {
    let error;
    try {
      toItemData(implantSource(), { essenceModifiers });
    } catch (err) {
      error = err;
    }
    expect(error).toBeInstanceOf(ImportValidationError);
    expect(error.itemName).toBe('Testauge');
    expect(error.message).toContain('essenceModifiers must be an object');
  });

  it('rounds the base essence to three decimals', () => {
    expect(
      toItemData(implantSource({ grade: 'BETA', essence: 0.1 })).system.essence
    ).toBe(0.143);
  });

  it('raises a negative essence to 0', () => {
    expect(toItemData(implantSource({ essence: -0.1 })).system.essence).toBe(0);
  });

  it.each([
    ['grade', { grade: 'GAMMA' }],
    ['implant type', { implantType: 'CHROME' }],
    ['blank grade', { grade: '' }],
    ['blank implant type', { implantType: '' }],
    ['null essence', { essence: null }],
  ])('rejects an invalid %s', (_label, overrides) => {
    expect(() => toItemData(implantSource(overrides))).toThrow(
      ImportValidationError
    );
  });
});
