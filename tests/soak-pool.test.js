import { describe, expect, it } from 'vitest';
import { defaultSoakPool } from '@domains/combat/dialogs/soak.js';

/**
 * @param {object} modifiers
 * @returns {any}
 */
function makeDefender(modifiers = {}) {
  return {
    type: 'character',
    system: {
      modifiers: {
        soakBonus: 0,
        physicalSoakBonus: 0,
        stunSoakBonus: 0,
        ...modifiers,
      },
    },
    getAttribute: (key) => (key === 'BODY' ? 4 : 0),
  };
}

describe('defaultSoakPool', () => {
  it('adds body, armor and element resistance', () => {
    expect(defaultSoakPool(makeDefender(), 6, true, 2)).toBe(12);
  });

  it('adds the general soak bonus against both damage types', () => {
    const defender = makeDefender({ soakBonus: 1 });
    expect(defaultSoakPool(defender, 6, true)).toBe(11);
    expect(defaultSoakPool(defender, 6, false)).toBe(11);
  });

  it('adds the physical soak bonus only against physical damage', () => {
    const defender = makeDefender({ physicalSoakBonus: -1 });
    expect(defaultSoakPool(defender, 6, true)).toBe(9);
    expect(defaultSoakPool(defender, 6, false)).toBe(10);
  });

  it('adds the stun soak bonus only against stun damage', () => {
    const defender = makeDefender({ stunSoakBonus: 2 });
    expect(defaultSoakPool(defender, 6, true)).toBe(10);
    expect(defaultSoakPool(defender, 6, false)).toBe(12);
  });

  it('treats missing modifiers as no bonus', () => {
    const defender = { type: 'character', system: {}, getAttribute: () => 4 };
    expect(defaultSoakPool(/** @type {any} */ (defender), 6, true)).toBe(10);
    expect(defaultSoakPool(/** @type {any} */ (defender), 6, false)).toBe(10);
  });

  it('treats a missing typed bonus as zero', () => {
    const defender = makeDefender({ soakBonus: 1 });
    delete defender.system.modifiers.physicalSoakBonus;
    delete defender.system.modifiers.stunSoakBonus;
    expect(defaultSoakPool(defender, 6, true)).toBe(11);
    expect(defaultSoakPool(defender, 6, false)).toBe(11);
  });

  it('never drops below zero', () => {
    const defender = makeDefender({ soakBonus: -8, physicalSoakBonus: -8 });
    expect(defaultSoakPool(defender, 0, true)).toBe(0);
  });

  it('uses the effective body of vehicles', () => {
    const vehicle = {
      type: 'vehicle',
      system: { effectiveBody: 9, modifiers: {} },
    };
    expect(defaultSoakPool(/** @type {any} */ (vehicle), 3, true)).toBe(12);
  });
});
