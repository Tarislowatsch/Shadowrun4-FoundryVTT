import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@domains/combat/realm-switch.js', () => ({
  switchRealm: vi.fn(async () => true),
}));

import { buildSystemApi } from '@api/system-api.js';
import { switchRealm } from '@domains/combat/realm-switch.js';

const { actors, items, effects, linkedActors } = buildSystemApi();

/**
 * @param {Record<string, any>} [overrides]
 * @returns {any}
 */
function makeActor(overrides = {}) {
  return {
    type: 'character',
    sheetStats: { EDGE: 4, CURRENTEDGE: 2 },
    system: {
      conditionMonitor: {
        physical: { value: 1, max: 10 },
        stun: { value: 0, max: 10 },
      },
    },
    update: vi.fn(async () => {}),
    dealMonitorDamage: vi.fn(async () => {}),
    resetMonitor: vi.fn(async () => {}),
    toggleEffect: vi.fn(async () => 'toggled'),
    applyEffectTemplate: vi.fn(async () => 'effect'),
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('actors.setControlMode', () => {
  it('sets the control mode of a vehicle', async () => {
    const vehicle = makeActor({ type: 'vehicle' });
    await actors.setControlMode(vehicle, 'jumped');
    expect(vehicle.update).toHaveBeenCalledWith({
      'system.controlMode': 'jumped',
    });
  });

  it('rejects other actors and unknown modes', async () => {
    await expect(actors.setControlMode(makeActor(), 'remote')).rejects.toThrow(
      'Not a vehicle: character'
    );
    await expect(
      actors.setControlMode(makeActor({ type: 'vehicle' }), 'flying')
    ).rejects.toThrow('Unknown control mode: flying');
  });
});

describe('actors.setRealm', () => {
  it('switches the realm like the combat tracker', async () => {
    const actor = makeActor({ type: 'spirit' });
    await expect(actors.setRealm(actor, 'astral')).resolves.toBe(true);
    expect(switchRealm).toHaveBeenCalledWith(actor, 'astral');
  });

  it.each([
    ['character', 'astral'],
    ['spirit', 'matrix'],
    ['vehicle', 'matrix'],
    ['device', 'physical'],
  ])('rejects a realm a %s cannot enter', async (type, realm) => {
    await expect(actors.setRealm(makeActor({ type }), realm)).rejects.toThrow(
      `${type} cannot enter the ${realm} realm`
    );
    expect(switchRealm).not.toHaveBeenCalled();
  });

  it('passes on a blocked switch', async () => {
    vi.mocked(switchRealm).mockResolvedValueOnce(false);
    await expect(actors.setRealm(makeActor(), 'physical')).resolves.toBe(false);
  });

  it('rejects unknown realms', async () => {
    await expect(actors.setRealm(makeActor(), 'dream')).rejects.toThrow(
      'Unknown realm: dream'
    );
    expect(switchRealm).not.toHaveBeenCalled();
  });
});

describe('actors.adjustEdge', () => {
  it.each([
    ['add', 3],
    ['spend', 1],
    ['reset', 4],
  ])('%s edge', async (operation, value) => {
    const actor = makeActor();
    await expect(actors.adjustEdge(actor, operation)).resolves.toEqual({
      value,
      changed: true,
    });
    expect(actor.update).toHaveBeenCalledWith({
      'system.sheetStats.CURRENTEDGE': value,
    });
  });

  it.each([
    ['add', 4, 4],
    ['spend', 0, 0],
    ['reset', 4, 4],
  ])('cannot %s edge at %i', async (operation, current, value) => {
    const actor = makeActor({ sheetStats: { EDGE: 4, CURRENTEDGE: current } });
    const result = await actors.adjustEdge(actor, operation);
    expect(result).toEqual({ value, changed: false });
    expect(Object.isFrozen(result)).toBe(true);
    expect(actor.update).not.toHaveBeenCalled();
  });

  it.each([
    ['add', 5],
    ['spend', -1],
  ])('keeps edge outside its range on %s', async (operation, current) => {
    const actor = makeActor({ sheetStats: { EDGE: 4, CURRENTEDGE: current } });
    await expect(actors.adjustEdge(actor, operation)).resolves.toEqual({
      value: current,
      changed: false,
    });
    expect(actor.update).not.toHaveBeenCalled();
  });

  it('spends edge above the attribute', async () => {
    const actor = makeActor({ sheetStats: { EDGE: 4, CURRENTEDGE: 6 } });
    await expect(actors.adjustEdge(actor, 'spend')).resolves.toEqual({
      value: 5,
      changed: true,
    });
  });

  it('treats missing edge as zero', async () => {
    const actor = makeActor({ sheetStats: {} });
    await expect(actors.adjustEdge(actor, 'add')).resolves.toEqual({
      value: 0,
      changed: false,
    });
  });

  it('rejects unknown operations and actors without edge', async () => {
    await expect(actors.adjustEdge(makeActor(), 'double')).rejects.toThrow(
      'Unknown edge operation: double'
    );
    await expect(
      actors.adjustEdge(makeActor({ type: 'vehicle' }), 'add')
    ).rejects.toThrow('vehicle has no edge');
  });
});

describe('actors.dealDamage and actors.resetMonitor', () => {
  it('deals damage to a monitor', async () => {
    const actor = makeActor();
    await actors.dealDamage(actor, 'stun', 3);
    expect(actor.dealMonitorDamage).toHaveBeenCalledWith('stun', 3);
  });

  it('heals with a negative amount', async () => {
    const actor = makeActor();
    await actors.dealDamage(actor, 'physical', -2);
    expect(actor.dealMonitorDamage).toHaveBeenCalledWith('physical', -2);
  });

  it('resets a monitor', async () => {
    const actor = makeActor();
    await actors.resetMonitor(actor, 'physical');
    expect(actor.resetMonitor).toHaveBeenCalledWith('physical');
  });

  it('rejects monitors the actor does not have', async () => {
    const actor = makeActor();
    await expect(actors.dealDamage(actor, 'matrix', 1)).rejects.toThrow(
      'character has no matrix monitor'
    );
    await expect(actors.resetMonitor(actor, 'toString')).rejects.toThrow(
      TypeError
    );
    const device = makeActor({
      type: 'device',
      system: { conditionMonitor: { physical: {}, matrix: {} } },
    });
    await expect(actors.resetMonitor(device, 'physical')).rejects.toThrow(
      'device has no physical monitor'
    );
    expect(actor.resetMonitor).not.toHaveBeenCalled();
    expect(device.resetMonitor).not.toHaveBeenCalled();
  });

  it('rejects amounts that are no whole number', async () => {
    const actor = makeActor();
    await expect(actors.dealDamage(actor, 'stun', 1.5)).rejects.toThrow(
      'Damage must be a whole number: 1.5'
    );
    await expect(actors.dealDamage(actor, 'stun', '2')).rejects.toThrow(
      TypeError
    );
    expect(actor.dealMonitorDamage).not.toHaveBeenCalled();
  });
});

describe('items.setEquipped', () => {
  it('equips and unequips an item', async () => {
    const item = { system: { equipped: false }, update: vi.fn(async () => {}) };
    await items.setEquipped(item, true);
    expect(item.update).toHaveBeenCalledWith({ 'system.equipped': true });
  });

  it('writes nothing if the state stays the same', async () => {
    const item = { system: { equipped: true }, update: vi.fn(async () => {}) };
    await items.setEquipped(item, true);
    expect(item.update).not.toHaveBeenCalled();
  });

  it('rejects items without equip state and non-boolean values', async () => {
    const skill = { type: 'Skill', system: {}, update: vi.fn() };
    await expect(items.setEquipped(skill, true)).rejects.toThrow(
      'Skill cannot be equipped'
    );
    const armor = { system: { equipped: false }, update: vi.fn() };
    await expect(items.setEquipped(armor, 'yes')).rejects.toThrow(
      'equipped must be true or false'
    );
    expect(armor.update).not.toHaveBeenCalled();
  });
});

describe('effects', () => {
  it('toggles an effect of the actor', async () => {
    const actor = makeActor({ effects: new Map([['e1', {}]]) });
    await expect(effects.toggle(actor, 'e1')).resolves.toBe('toggled');
    expect(actor.toggleEffect).toHaveBeenCalledWith('e1');
  });

  it('rejects an effect the actor does not have', async () => {
    const actor = makeActor({ effects: new Map() });
    await expect(effects.toggle(actor, 'e9')).rejects.toThrow(
      'Unknown effect: e9'
    );
    expect(actor.toggleEffect).not.toHaveBeenCalled();
  });

  it.each(['sustain', 'builtin:sustain'])(
    'applies the effect template %s',
    async (key) => {
      const actor = makeActor();
      await expect(effects.applyTemplate(actor, key)).resolves.toBe('effect');
      expect(actor.applyEffectTemplate).toHaveBeenCalledWith(key);
    }
  );

  it('rejects unknown effect templates', async () => {
    const actor = makeActor();
    await expect(effects.applyTemplate(actor, 'nope')).rejects.toThrow(
      'Unknown effect template: nope'
    );
    await expect(effects.applyTemplate(actor, 3)).rejects.toThrow(
      'Unknown effect template: 3'
    );
    expect(actor.applyEffectTemplate).not.toHaveBeenCalled();
  });

  it('keeps the effect templates from the action namespaces', () => {
    expect(typeof effects.templates).toBe('function');
  });
});

describe('linkedActors.isLinkChange', () => {
  it.each([
    ['spirit', { ownerUuid: '' }],
    ['spirit', { bound: true }],
    ['spirit', { services: 2 }],
    ['sprite', { tasks: 1 }],
    ['sprite', { bound: false }],
    ['vehicle', { riggerUuid: 'Actor.rigger' }],
  ])('spots a link change of a %s', (type, system) => {
    expect(linkedActors.isLinkChange({ type }, { system })).toBe(true);
  });

  it.each([
    ['spirit', { system: { force: 4 } }],
    ['vehicle', { system: { bound: true } }],
    ['character', { system: { ownerUuid: 'x' } }],
    ['spirit', { name: 'Fred' }],
    ['spirit', undefined],
  ])('ignores other changes of a %s', (type, changes) => {
    expect(linkedActors.isLinkChange({ type }, changes)).toBe(false);
  });

  it('keeps the other linked actor functions', () => {
    expect(typeof linkedActors.find).toBe('function');
    expect(typeof linkedActors.ownerLinkField).toBe('function');
  });
});
