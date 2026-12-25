import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@domains/rigging/pool-resolver.js', async (importOriginal) => ({
  ...(await importOriginal()),
  resolveRigger: vi.fn(async () => null),
  resolveDronePool: vi.fn(() => ({
    pool: 7,
    parts: [{ key: 'pilot', label: 'sr4.vehicle.pilot', value: 7 }],
    warnings: ['sr4.vehicle.missingAutosoft'],
  })),
}));

import { buildSystemApi } from '@api/system-api.js';
import {
  resolveDronePool,
  resolveRigger,
} from '@domains/rigging/pool-resolver.js';

const { rolls, rigging } = buildSystemApi();
const { pools } = rolls;

/**
 * @param {Record<string, any>} [modifiers]
 * @returns {any}
 */
function character(modifiers = {}) {
  return {
    type: 'character',
    getAttribute: (key) => ({ BODY: 4, WILLPOWER: 3 })[key] ?? 0,
    system: { armor: { ballistic: 6, impact: 4 }, modifiers },
  };
}

/**
 * @param {Record<string, any>} [system]
 * @returns {any}
 */
function vehicle(system = {}) {
  return {
    type: 'vehicle',
    items: [],
    system: {
      controlMode: 'autonomous',
      effectiveBody: 5,
      effectiveArmor: 8,
      effectivePilot: 3,
      ...system,
    },
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('rolls.pools.soak', () => {
  it('soaks with body alone by default', () => {
    const pool = pools.soak(character());
    expect(pool).toEqual({
      total: 4,
      parts: [{ key: 'BODY', label: 'sr4.stats.BODY', value: 4 }],
    });
    expect(Object.isFrozen(pool)).toBe(true);
    expect(Object.isFrozen(pool.parts)).toBe(true);
    expect(Object.isFrozen(pool.parts[0])).toBe(true);
  });

  it.each([
    ['ballistic', 'armorBallistic', 'sr4.armor.ballisticarmor', 6],
    ['impact', 'armorImpact', 'sr4.armor.impactarmor', 4],
  ])('adds %s armor', (armor, key, label, value) => {
    expect(pools.soak(character(), { armor }).parts[1]).toEqual({
      key,
      label,
      value,
    });
  });

  it('adds the general and the physical soak bonus', () => {
    const actor = character({
      soakBonus: 1,
      physicalSoakBonus: 2,
      stunSoakBonus: 5,
    });
    expect(pools.soak(actor, { armor: 'ballistic' })).toEqual({
      total: 13,
      parts: [
        { key: 'BODY', label: 'sr4.stats.BODY', value: 4 },
        { key: 'armorBallistic', label: 'sr4.armor.ballisticarmor', value: 6 },
        { key: 'soakBonus', label: 'sr4.bonus.soakBonus', value: 1 },
        {
          key: 'physicalSoakBonus',
          label: 'sr4.bonus.physicalSoakBonus',
          value: 2,
        },
      ],
    });
  });

  it('adds hardened armor and immunity armor next to the worn armor', () => {
    const actor = character({ hardenedArmor: 3, immunityNormalWeapons: 1 });
    actor.getAttribute = (key) => ({ BODY: 4, MAGIC: 2 })[key] ?? 0;
    expect(pools.soak(actor, { armor: 'impact' })).toEqual({
      total: 15,
      parts: [
        { key: 'BODY', label: 'sr4.stats.BODY', value: 4 },
        { key: 'armorImpact', label: 'sr4.armor.impactarmor', value: 4 },
        { key: 'hardenedArmor', label: 'sr4.bonus.hardenedArmor', value: 3 },
        {
          key: 'immunityNormalWeapons',
          label: 'sr4.bonus.immunityNormalWeapons',
          value: 4,
        },
      ],
    });
  });

  it('leaves immunity armor out against magical attacks', () => {
    const actor = character({ immunityNormalWeapons: 1 });
    actor.getAttribute = (key) => ({ BODY: 4, MAGIC: 2 })[key] ?? 0;
    expect(
      pools
        .soak(actor, { armor: 'impact', magical: true })
        .parts.map((part) => part.key)
    ).toEqual(['BODY', 'armorImpact']);
  });

  it('leaves hardened armor out without armor', () => {
    const actor = character({ hardenedArmor: 3 });
    expect(pools.soak(actor).parts.map((part) => part.key)).toEqual(['BODY']);
  });

  it('adds the stun soak bonus for stun damage', () => {
    const actor = character({ physicalSoakBonus: 2, stunSoakBonus: -1 });
    expect(pools.soak(actor, { damageType: 'stun' }).parts).toEqual([
      { key: 'BODY', label: 'sr4.stats.BODY', value: 4 },
      { key: 'stunSoakBonus', label: 'sr4.bonus.stunSoakBonus', value: -1 },
    ]);
  });

  it('never goes below zero', () => {
    expect(pools.soak(character({ soakBonus: -9 })).total).toBe(0);
  });

  it('soaks a vehicle with its body and armor', () => {
    expect(pools.soak(vehicle(), { armor: 'impact' })).toEqual({
      total: 13,
      parts: [
        { key: 'body', label: 'sr4.vehicle.body', value: 5 },
        { key: 'armor', label: 'sr4.vehicle.armor', value: 8 },
      ],
    });
  });

  it('reads missing armor as zero', () => {
    const actor = { ...character(), system: {} };
    expect(pools.soak(actor, { armor: 'impact' }).total).toBe(4);
    expect(pools.soak(actor, { armor: 'ballistic' }).total).toBe(4);
    expect(
      pools.soak(vehicle({ effectiveArmor: undefined }), { armor: 'impact' })
        .total
    ).toBe(5);
  });

  it('rejects unknown armor and damage types', () => {
    expect(() => pools.soak(character(), { armor: 'magic' })).toThrow(
      'Unknown armor type: magic'
    );
    expect(() => pools.soak(character(), { damageType: 'fire' })).toThrow(
      'Unknown damage type: fire'
    );
  });
});

describe('rolls.pools.autosoft', () => {
  it('adds the autosoft rating to the pilot', () => {
    const autosoft = {
      type: 'Autosoft',
      name: 'Clearsight',
      system: { rating: 2 },
    };
    expect(pools.autosoft(vehicle(), autosoft)).toEqual({
      total: 5,
      parts: [
        { key: 'pilot', label: 'sr4.vehicle.pilot', value: 3 },
        { key: 'autosoft', label: 'Clearsight', value: 2 },
      ],
    });
  });

  it('reads a missing rating as zero', () => {
    const autosoft = { type: 'Autosoft', name: 'Old', system: {} };
    expect(pools.autosoft(vehicle(), autosoft).total).toBe(3);
  });

  it('rejects other items and actors', () => {
    expect(() =>
      pools.autosoft(vehicle(), { type: 'Program', system: {} })
    ).toThrow('Not an autosoft: Program');
    expect(() =>
      pools.autosoft(character(), { type: 'Autosoft', system: {} })
    ).toThrow('Not a vehicle: character');
  });
});

describe('rigging.dronePool', () => {
  it('resolves the pool of the control mode', async () => {
    const rigger = { id: 'rigger' };
    vi.mocked(resolveRigger).mockResolvedValueOnce(rigger);
    const drone = vehicle({ controlMode: 'jumped' });
    const pool = await rigging.dronePool(drone, 'perception');
    expect(resolveDronePool).toHaveBeenCalledWith(
      drone,
      rigger,
      'jumped',
      'perception',
      { melee: false }
    );
    expect(pool).toEqual({
      total: 7,
      mode: 'jumped',
      parts: [{ key: 'pilot', label: 'sr4.vehicle.pilot', value: 7 }],
      warnings: ['sr4.vehicle.missingAutosoft'],
    });
    expect(Object.isFrozen(pool)).toBe(true);
    expect(Object.isFrozen(pool.parts[0])).toBe(true);
    expect(Object.isFrozen(pool.warnings)).toBe(true);
  });

  it('defends against melee on request', async () => {
    await rigging.dronePool(vehicle(), 'fullDefense', { melee: true });
    expect(vi.mocked(resolveDronePool).mock.calls[0][4]).toEqual({
      melee: true,
    });
  });

  it('falls back to autonomous without a rigger', async () => {
    const pool = await rigging.dronePool(
      vehicle({ controlMode: 'remote' }),
      'attack'
    );
    expect(pool.mode).toBe('autonomous');
    expect(vi.mocked(resolveDronePool).mock.calls[0][2]).toBe('autonomous');
  });

  it('treats a missing control mode as autonomous', async () => {
    const pool = await rigging.dronePool(
      vehicle({ controlMode: '' }),
      'attack'
    );
    expect(pool.mode).toBe('autonomous');
  });

  it('rejects other actors and unknown actions', async () => {
    await expect(rigging.dronePool(character(), 'attack')).rejects.toThrow(
      'Not a vehicle: character'
    );
    await expect(rigging.dronePool(vehicle(), 'fly')).rejects.toThrow(
      'Unknown drone action: fly'
    );
    expect(resolveDronePool).not.toHaveBeenCalled();
  });

  it('keeps the rigging functions of the action namespaces', () => {
    expect(typeof rigging.openDroneRoll).toBe('function');
  });
});
