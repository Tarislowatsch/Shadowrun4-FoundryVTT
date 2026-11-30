import { describe, it, expect } from 'vitest';
import { buildSystemApi } from '@api/system-api.js';

const { actors, items } = buildSystemApi();

/**
 * @param {Record<string, any>} [overrides]
 * @returns {any}
 */
function character(overrides = {}) {
  return {
    type: 'character',
    sheetStats: { BODY: 4, EDGE: 3, CURRENTEDGE: 2 },
    system: {
      realm: 'astral',
      technomancy: { technomancer: true },
      matrix: { jammedBy: 'ic-uuid' },
      armor: { ballistic: 6, impact: 4, encumbrance: 0 },
      conditionMonitor: {
        physical: { value: 2, max: 10, bonus: 0, woundMod: 0 },
        stun: { value: 1, max: 9, bonus: 0, woundMod: 0 },
        matrix: { value: 0, max: 8, bonus: 0, woundMod: 0 },
      },
    },
    ...overrides,
  };
}

/**
 * @param {Record<string, any>} [system]
 * @returns {any}
 */
function vehicle(system = {}) {
  return {
    type: 'vehicle',
    sheetStats: {},
    system: {
      controlMode: 'remote',
      riggerUuid: 'Actor.rigger',
      response: 3,
      armor: 4,
      effectiveBody: 5,
      effectivePilot: 4,
      effectiveArmor: 6,
      effectiveSensor: 3,
      effectiveHandling: 1,
      effectiveSpeed: 4,
      effectiveAccel: 2,
      conditionMonitor: { physical: { value: 3, max: 11 } },
      ...system,
    },
  };
}

describe('actors.status', () => {
  it('reads the status of a character', () => {
    expect(actors.status(character())).toEqual({
      realm: 'astral',
      technomancer: true,
      jammed: true,
      armor: { ballistic: 6, impact: 4 },
      monitors: {
        physical: { value: 2, max: 10 },
        stun: { value: 1, max: 9 },
        matrix: { value: 0, max: 8 },
      },
      edge: { current: 2, max: 3 },
      linkedToOwner: false,
      bond: null,
    });
  });

  it('freezes the status and its parts', () => {
    const status = actors.status(character());
    expect(Object.isFrozen(status)).toBe(true);
    expect(Object.isFrozen(status.armor)).toBe(true);
    expect(Object.isFrozen(status.edge)).toBe(true);
    expect(Object.isFrozen(status.monitors)).toBe(true);
    expect(Object.isFrozen(status.monitors.physical)).toBe(true);
  });

  it('reads an actor without system data', () => {
    const status = actors.status({ type: 'character', sheetStats: {} });
    expect(status.monitors).toEqual({});
    expect(status.realm).toBe('physical');
  });

  it('falls back to defaults for missing fields', () => {
    expect(actors.status(character({ sheetStats: {}, system: {} }))).toEqual({
      realm: 'physical',
      technomancer: false,
      jammed: false,
      armor: null,
      monitors: {},
      edge: { current: 0, max: 0 },
      linkedToOwner: false,
      bond: null,
    });
  });

  it('reads no edge and no body armor for a vehicle', () => {
    const status = actors.status(vehicle());
    expect(status.edge).toBeNull();
    expect(status.armor).toBeNull();
    expect(status.monitors).toEqual({ physical: { value: 3, max: 11 } });
    expect(status.linkedToOwner).toBe(true);
  });

  it.each(['npc', 'spirit', 'sprite'])('reads the edge of a %s', (type) => {
    expect(actors.status(character({ type })).edge).toEqual({
      current: 2,
      max: 3,
    });
  });

  it('reads no edge and only the matrix monitor for a device', () => {
    const status = actors.status(character({ type: 'device' }));
    expect(status.edge).toBeNull();
    expect(status.monitors).toEqual({ matrix: { value: 0, max: 8 } });
  });

  it('counts the services a spirit owes', () => {
    const spirit = character({
      type: 'spirit',
      system: { ownerUuid: 'Actor.mage', bound: true, services: 3 },
    });
    const status = actors.status(spirit);
    expect(status.linkedToOwner).toBe(true);
    expect(status.bond).toEqual({ bound: true, services: 3 });
    expect(Object.isFrozen(status.bond)).toBe(true);
  });

  it('counts the tasks a sprite owes', () => {
    const sprite = character({
      type: 'sprite',
      system: { ownerUuid: '', bound: true, tasks: 2, services: 5 },
    });
    const status = actors.status(sprite);
    expect(status.linkedToOwner).toBe(false);
    expect(status.bond).toEqual({ bound: true, tasks: 2 });
  });

  it('owes nothing without counted services', () => {
    const spirit = character({ type: 'spirit', system: {} });
    expect(actors.status(spirit).bond).toEqual({ bound: false, services: 0 });
  });
});

describe('actors.vehicle', () => {
  it('reads the effective values of a vehicle', () => {
    const stats = actors.vehicle(vehicle());
    expect(stats).toEqual({
      controlMode: 'remote',
      body: 5,
      pilot: 4,
      armor: 6,
      sensor: 3,
      handling: 1,
      speed: 4,
      accel: 2,
      response: 3,
    });
    expect(Object.isFrozen(stats)).toBe(true);
  });
});

describe('actors.attribute', () => {
  it('reads an attribute', () => {
    const actor = { getAttribute: (key) => (key === 'BODY' ? 5 : 0) };
    expect(actors.attribute(actor, 'BODY')).toBe(5);
  });

  it('rejects unknown attributes', () => {
    const actor = { getAttribute: () => 1 };
    expect(() => actors.attribute(actor, 'CURRENTEDGE')).toThrow(TypeError);
    expect(() => actors.attribute(actor, 'toString')).toThrow(
      'Unknown attribute: toString'
    );
  });
});

describe('items.weapon', () => {
  it('reads a ranged weapon with its effective values', () => {
    const weapon = items.weapon({
      type: 'Ranged Weapon',
      system: {
        damage: 5,
        ap: 0,
        effectiveDamage: 6,
        effectiveAP: -1,
        effectiveDamageType: 'stun',
        attackSkill: 'PISTOLS',
        equipped: true,
        currentAmmo: 7,
        maxAmmo: 15,
      },
    });
    expect(weapon).toEqual({
      kind: 'ranged',
      damage: 6,
      damageType: 'stun',
      ap: -1,
      attackSkill: 'PISTOLS',
      equipped: true,
      ammo: { current: 7, max: 15 },
      reach: null,
    });
    expect(Object.isFrozen(weapon)).toBe(true);
    expect(Object.isFrozen(weapon.ammo)).toBe(true);
  });

  it('falls back to the base values', () => {
    expect(
      items.weapon({
        type: 'Ranged Weapon',
        system: { damage: 5, ap: -2, damageType: 'physical', maxAmmo: 0 },
      })
    ).toEqual({
      kind: 'ranged',
      damage: 5,
      damageType: 'physical',
      ap: -2,
      attackSkill: 'NONE',
      equipped: false,
      ammo: null,
      reach: null,
    });
  });

  it('reads a melee weapon with its reach', () => {
    const weapon = items.weapon({
      type: 'Melee Weapon',
      system: { effectiveDamage: 4, effectiveAP: 0, reach: 1, maxAmmo: 3 },
    });
    expect(weapon.kind).toBe('melee');
    expect(weapon.damageType).toBe('');
    expect(weapon.reach).toBe(1);
    expect(weapon.ammo).toBeNull();
  });
});

describe('items.skill', () => {
  it('reads a skill', () => {
    const skill = items.skill({
      type: 'Skill',
      system: {
        type: 'active',
        category: 'COMBAT',
        rating: 4,
        attribute: 'AGILITY',
        label: 'sr4.skills.pistols',
        specialization: 'sr4.skills.specs.revolvers',
        group: 'FIREARMS',
      },
    });
    expect(skill).toEqual({
      type: 'active',
      category: 'COMBAT',
      rating: 4,
      attribute: 'AGILITY',
      label: 'sr4.skills.pistols',
      specialization: 'sr4.skills.specs.revolvers',
      group: 'FIREARMS',
    });
    expect(Object.isFrozen(skill)).toBe(true);
  });
});

describe('items.spell', () => {
  it('reads a spell', () => {
    const spell = items.spell({
      type: 'Spell',
      system: {
        category: 'COMBAT',
        type: 'MANA',
        combatType: 'INDIRECT',
        range: 'LOS',
        duration: 'INSTANT',
        dv: 3,
        damageType: 'STUN',
        element: 'FIRE',
        area: true,
        opposed: false,
      },
    });
    expect(spell).toEqual({
      category: 'COMBAT',
      type: 'MANA',
      combatType: 'INDIRECT',
      range: 'LOS',
      duration: 'INSTANT',
      dv: 3,
      damageType: 'STUN',
      element: 'FIRE',
      area: true,
    });
    expect(Object.isFrozen(spell)).toBe(true);
  });
});

describe('items.program', () => {
  it('reads a program', () => {
    const program = items.program({
      type: 'Program',
      system: { category: 'COMMON', rating: 4, complexform: true },
    });
    expect(program).toEqual({
      category: 'COMMON',
      rating: 4,
      complexForm: true,
    });
    expect(Object.isFrozen(program)).toBe(true);
  });
});

describe('items.action', () => {
  it('reads an action with its dice', () => {
    const action = items.action({
      type: 'Action',
      system: {
        category: 'MATRIX',
        actionType: 'COMPLEX',
        rating1: 3,
        rating2: 4,
        linkedItemId: 'spell1',
      },
    });
    expect(action).toEqual({
      category: 'MATRIX',
      actionType: 'COMPLEX',
      dice: 7,
      linkedItemId: 'spell1',
    });
    expect(Object.isFrozen(action)).toBe(true);
  });
});

describe('items.info', () => {
  it('reads the common fields of an item', () => {
    const info = items.info({
      type: 'Commlink',
      system: {
        description: '<p>Fast</p>',
        equipped: true,
        rating: 4,
        category: 'COMMLINK',
      },
    });
    expect(info).toEqual({
      description: '<p>Fast</p>',
      equipped: true,
      rating: 4,
      category: 'COMMLINK',
    });
    expect(Object.isFrozen(info)).toBe(true);
  });

  it('marks items without equip state and rating', () => {
    expect(items.info({ type: 'Spell', system: {} })).toEqual({
      description: '',
      equipped: null,
      rating: null,
      category: '',
    });
  });

  it('keeps an unequipped item and a rating of zero', () => {
    const info = items.info({
      type: 'Autosoft',
      system: { equipped: false, rating: 0 },
    });
    expect(info.equipped).toBe(false);
    expect(info.rating).toBe(0);
  });
});

describe('readers of one actor or item type', () => {
  it.each([
    ['actors.vehicle', actors.vehicle, character()],
    ['items.weapon', items.weapon, { type: 'Skill', system: {} }],
    ['items.skill', items.skill, { type: 'Spell', system: {} }],
    ['items.spell', items.spell, { type: 'Skill', system: {} }],
    ['items.program', items.program, { type: 'Autosoft', system: {} }],
    ['items.action', items.action, { type: 'Skill', system: {} }],
  ])('%s returns null for other types', (_name, read, document) => {
    expect(read(document)).toBeNull();
  });

  it.each([
    [
      'actors.vehicle',
      actors.vehicle,
      { type: 'vehicle', system: { controlMode: '' } },
      {
        controlMode: 'autonomous',
        body: 0,
        pilot: 0,
        armor: 0,
        sensor: 0,
        handling: 0,
        speed: 0,
        accel: 0,
        response: 0,
      },
    ],
    [
      'items.skill',
      items.skill,
      { type: 'Skill', system: {} },
      {
        type: 'active',
        category: 'MISC',
        rating: 0,
        attribute: '',
        label: '',
        specialization: '',
        group: '',
      },
    ],
    [
      'items.spell',
      items.spell,
      { type: 'Spell', system: {} },
      {
        category: '',
        type: '',
        combatType: '',
        range: '',
        duration: '',
        dv: 0,
        damageType: '',
        element: '',
        area: false,
      },
    ],
    [
      'items.program',
      items.program,
      { type: 'Program', system: {} },
      { category: '', rating: 0, complexForm: false },
    ],
    [
      'items.action',
      items.action,
      { type: 'Action', system: {} },
      { category: '', actionType: 'SIMPLE', dice: 0, linkedItemId: null },
    ],
  ])('%s falls back to defaults', (_name, read, document, expected) => {
    expect(read(document)).toEqual(expected);
  });
});
