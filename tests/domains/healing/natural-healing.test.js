import { describe, it, expect } from 'vitest';
import {
  healingPoolParts,
  restBlocker,
  situationModifier,
} from '@domains/healing/natural-healing.js';

/**
 * @param {object} [overrides]
 * @returns {any}
 */
function patient({
  stats = { BODY: 4, WILLPOWER: 3 },
  stun = 0,
  physical = 0,
  physicalMax = 10,
  magic = {},
  technomancer = false,
  essenceLossCyber = 0,
  essenceLossBio = 0,
  healingModifier = 0,
  simpleHp = false,
} = {}) {
  return {
    type: 'character',
    system: {
      simpleHp,
      conditionMonitor: {
        stun: { value: stun, max: 10 },
        physical: { value: physical, max: physicalMax },
      },
      magic: { magician: false, adept: false, ...magic },
      technomancy: { technomancer },
      derivedStats: { essenceLossCyber, essenceLossBio },
      modifiers: { healingModifier },
    },
    getAttribute: (key) => stats[key] ?? 0,
  };
}

describe('restBlocker', () => {
  it('allows resting off stun damage', () => {
    expect(restBlocker(patient({ stun: 3 }), 'stun')).toBeNull();
  });

  it('allows resting off physical damage without stun damage', () => {
    expect(restBlocker(patient({ physical: 2 }), 'physical')).toBeNull();
  });

  it('needs damage on the track', () => {
    expect(restBlocker(patient({ physical: 2 }), 'stun')).toBe('noDamage');
  });

  it('heals stun damage before physical damage', () => {
    expect(restBlocker(patient({ stun: 1, physical: 2 }), 'physical')).toBe(
      'stunFirst'
    );
  });

  it('ignores hidden stun damage with simple HP', () => {
    expect(
      restBlocker(patient({ stun: 2, physical: 3, simpleHp: true }), 'physical')
    ).toBeNull();
  });

  it('needs medical help for physical overflow', () => {
    expect(
      restBlocker(patient({ physical: 11, physicalMax: 10 }), 'physical')
    ).toBe('overflow');
  });
});

describe('healingPoolParts', () => {
  it('rolls Body + Willpower for stun damage', () => {
    expect(healingPoolParts(patient(), 'stun')).toEqual([
      { key: 'BODY', label: 'sr4.stats.BODY', value: 4 },
      { key: 'WILLPOWER', label: 'sr4.stats.WILLPOWER', value: 3 },
    ]);
  });

  it('rolls Body x 2 for physical damage', () => {
    expect(healingPoolParts(patient(), 'physical')).toEqual([
      { key: 'BODY', label: 'sr4.stats.BODY', value: 4 },
      { key: 'BODY', label: 'sr4.stats.BODY', value: 4 },
    ]);
  });

  it('rolls only Body for physical damage with slower healing', () => {
    expect(
      healingPoolParts(patient(), 'physical', { slowerHealing: true })
    ).toEqual([{ key: 'BODY', label: 'sr4.stats.BODY', value: 4 }]);
  });

  it('adds the healing modifier of active effects', () => {
    expect(
      healingPoolParts(patient({ healingModifier: 2 }), 'stun')
    ).toContainEqual({
      key: 'healingModifier',
      label: 'sr4.bonus.healingModifier',
      value: 2,
    });
  });

  it.each([
    [{ magic: { magician: true } }],
    [{ magic: { adept: true } }],
    [{ technomancer: true }],
  ])('penalizes an awakened or emerged patient %j', (overrides) => {
    expect(healingPoolParts(patient(overrides), 'stun')).toContainEqual({
      key: 'awakened',
      label: 'sr4.healing.patient.awakened',
      value: -2,
    });
  });

  it.each([
    [1.9, 0, 0],
    [1.5, 0.5, -1],
    [2.8, 1.5, -2],
  ])(
    'penalizes implants with %d cyber and %d bio essence loss by %d',
    (essenceLossCyber, essenceLossBio, value) => {
      const implants = healingPoolParts(
        patient({ essenceLossCyber, essenceLossBio }),
        'stun'
      ).find((part) => part.key === 'implants');
      expect(implants?.value ?? 0).toBe(value);
    }
  );
});

describe('situationModifier', () => {
  it('defaults to average conditions without supplies', () => {
    expect(situationModifier({})).toBe(-4);
  });

  it.each([
    ['GOOD', 0],
    ['AVERAGE', -1],
    ['POOR', -2],
    ['BAD', -3],
    ['TERRIBLE', -4],
  ])('applies %s conditions', (condition, value) => {
    expect(situationModifier({ condition, medkitRating: 3 })).toBe(value + 3);
  });

  it('adds the medkit rating instead of the missing supplies penalty', () => {
    expect(situationModifier({ condition: 'GOOD', medkitRating: 4 })).toBe(4);
  });

  it('adds one die per assistant up to three', () => {
    expect(situationModifier({ condition: 'GOOD', assistants: 2 })).toBe(-1);
    expect(situationModifier({ condition: 'GOOD', assistants: 5 })).toBe(0);
  });
});
