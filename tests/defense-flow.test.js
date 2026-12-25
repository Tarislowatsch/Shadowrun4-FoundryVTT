import { describe, it, expect, vi, beforeEach } from 'vitest';

const requestReactiveDecisionMock = vi.fn();
const resolveEdgeForRollMock = vi.fn();
const openSoakDialogMock = vi.fn();
const defaultSoakPoolMock = vi.fn();
const openDefenseDialogMock = vi.fn();
const defaultDefensePoolMock = vi.fn();
const openDroneDefenseDialogMock = vi.fn();
const sendDecisionMessageMock = vi.fn();
const sendCombatSummaryMock = vi.fn();
const applyAndSendMock = vi.fn();

const emitSystemSocketMock = vi.fn();
const getValidTargetActorsMock = vi.fn();

vi.mock('@utils/index', () => ({
  getGame: () => globalThis.game,
  getValidTargetActors: (...args) => getValidTargetActorsMock(...args),
  emitSystemSocket: (...args) => emitSystemSocketMock(...args),
}));

vi.mock('@domains/combat/dialogs/defense.js', () => ({
  openDefenseDialog: (...args) => openDefenseDialogMock(...args),
  defaultDefensePool: (...args) => defaultDefensePoolMock(...args),
}));

vi.mock('@domains/combat/dialogs/soak.js', () => ({
  openSoakDialog: (...args) => openSoakDialogMock(...args),
  defaultSoakPool: (...args) => defaultSoakPoolMock(...args),
}));

vi.mock('@domains/rigging/index.js', () => ({
  openDroneDefenseDialog: (...args) => openDroneDefenseDialogMock(...args),
}));

vi.mock('@utils/rolls/decision-provider.js', () => ({
  requestReactiveDecision: (...args) => requestReactiveDecisionMock(...args),
  DecisionCategory: { COMBAT: 'COMBAT' },
  DecisionKind: { DEFENSE: 'DEFENSE', SOAK: 'SOAK' },
  DecisionRouting: { OWNER: 'OWNER' },
}));

vi.mock('@utils/rolls/roll-edge-decision.js', () => ({
  resolveEdgeForRoll: (...args) => resolveEdgeForRollMock(...args),
}));

vi.mock('../src/domains/combat/flow/apply-damage-flow.js', () => ({
  ApplyDamageFlow: {
    sendDecisionMessage: (...args) => sendDecisionMessageMock(...args),
    sendCombatSummary: (...args) => sendCombatSummaryMock(...args),
    applyAndSend: (...args) => applyAndSendMock(...args),
  },
}));

const { DefenseFlow, emitDefenseTrigger } = await import(
  '../src/domains/combat/flow/defense-flow.js'
);

function makeDefender({ impact = 5, ballistic = 3 } = {}) {
  return {
    id: 'Actor.defender1',
    uuid: 'Actor.defender1',
    type: 'character',
    name: 'Defender',
    system: { armor: { impact, ballistic } },
  };
}

function makeWeapon({ damageType, damage = 6, ap = -2, apHalf = false } = {}) {
  return {
    system: { damage, damageType, ap, apHalf, armorType: 'impact' },
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  globalThis.game = {
    settings: {
      get: (_scope, key) =>
        key === 'combatDefenseWorkflow' || key === 'combatSoakWorkflow'
          ? true
          : false,
    },
  };
  globalThis.fromUuid = vi.fn(async () => ({
    id: 'Actor.attacker1',
    uuid: 'Actor.attacker1',
    name: 'Attacker',
  }));
  // successes=3, defenseHits=0 -> netSuccesses=3
  requestReactiveDecisionMock.mockImplementation(async (opts) => {
    if (opts.dialogKind === 'DEFENSE') return { successes: 3 };
    if (opts.dialogKind === 'SOAK') {
      await opts.openDialog();
      return null;
    }
    return null;
  });
  resolveEdgeForRollMock.mockResolvedValue(0);
  getValidTargetActorsMock.mockReturnValue([]);
  emitSystemSocketMock.mockResolvedValue(undefined);
});

// weapon.system.damage=6, netSuccesses=3, burstDamageBonus=0
// baseDamage (no dvBonus) = 6 + (3-1) + 0 = 8
// apEffectiveArmor (impact=5, ap=-2, apHalf=false) = max(5-2, 0) = 3

describe('DefenseFlow.start — existing damage types (no behavior change)', () => {
  it.each([
    'PHYSICAL',
    'STUN',
    'ELECTRICITY',
    'FIRE',
    'LASER',
    'BLAST',
    'LIGHT',
    'STUN_HALF',
  ])('%s keeps baseDamage=8 and AP-derived effectiveArmor=3', async (dt) => {
    const defender = makeDefender();
    const weapon = makeWeapon({ damageType: dt });

    await DefenseFlow.start(defender, 'Actor.attacker1', 3, weapon);

    expect(openSoakDialogMock).toHaveBeenCalledTimes(1);
    const [, baseDamage, isPhysical, effectiveArmor] =
      openSoakDialogMock.mock.calls[0];
    expect(baseDamage).toBe(8);
    expect(effectiveArmor).toBe(3);
    expect(defaultSoakPoolMock).toHaveBeenCalledWith(
      defender,
      3,
      isPhysical,
      expect.any(Number)
    );
  });
});

describe('DefenseFlow.start — soak damage type', () => {
  it('soaks physical damage as physical when it exceeds the armor', async () => {
    const defender = makeDefender({ impact: 5 });
    const weapon = makeWeapon({ damageType: 'PHYSICAL', ap: 0 });

    await DefenseFlow.start(defender, 'Actor.attacker1', 3, weapon);

    expect(defaultSoakPoolMock).toHaveBeenCalledWith(defender, 5, true, 0);
    expect(openSoakDialogMock.mock.calls[0][2]).toBe(true);
  });

  it('soaks physical damage as stun when it equals the armor', async () => {
    const defender = makeDefender({ impact: 8 });
    const weapon = makeWeapon({ damageType: 'PHYSICAL', ap: 0 });

    await DefenseFlow.start(defender, 'Actor.attacker1', 3, weapon);

    expect(defaultSoakPoolMock).toHaveBeenCalledWith(defender, 8, false, 0);
    expect(openSoakDialogMock.mock.calls[0][2]).toBe(false);
  });
});

describe('DefenseFlow.start — soak routing', () => {
  it('hands the combat context to the damage decision without the soak workflow', async () => {
    globalThis.game.settings.get = (_scope, key) =>
      key === 'combatDefenseWorkflow';
    const defender = makeDefender();
    const weapon = makeWeapon({ damageType: 'PHYSICAL' });

    await DefenseFlow.start(defender, 'Actor.attacker1', 3, weapon);

    expect(sendDecisionMessageMock).toHaveBeenCalledWith(
      defender,
      8,
      true,
      'combat',
      expect.objectContaining({ attack: { gelRounds: false } })
    );
    expect(openSoakDialogMock).not.toHaveBeenCalled();
  });

  it('offers the soak roll in chat mode', async () => {
    await DefenseFlow.start(
      makeDefender(),
      'Actor.attacker1',
      3,
      makeWeapon({ damageType: 'PHYSICAL' })
    );

    expect(requestReactiveDecisionMock).toHaveBeenCalledWith(
      expect.objectContaining({ dialogKind: 'SOAK', chatModeSupported: true })
    );
  });
});

describe('DefenseFlow.start — element rules plumbing', () => {
  it('METAL adds dvBonus to baseDamage and uses full raw impact armor', async () => {
    const defender = makeDefender();
    const weapon = makeWeapon({ damageType: 'METAL' });

    await DefenseFlow.start(defender, 'Actor.attacker1', 3, weapon);

    const [, baseDamage, , effectiveArmor] = openSoakDialogMock.mock.calls[0];
    expect(baseDamage).toBe(10); // 8 + dvBonus(2)
    expect(effectiveArmor).toBe(5); // raw impact armor, AP ignored
  });

  it('a noArmor element (TOXIN) zeroes out effectiveArmor', async () => {
    const defender = makeDefender();
    const weapon = makeWeapon({ damageType: 'TOXIN' });

    await DefenseFlow.start(defender, 'Actor.attacker1', 3, weapon);

    const [, baseDamage, , effectiveArmor] = openSoakDialogMock.mock.calls[0];
    expect(baseDamage).toBe(8); // dvBonus(0)
    expect(effectiveArmor).toBe(0);
  });

  it.each(['RADIATION', 'SMOKE', 'SOUND'])(
    '%s ignores armor entirely (effectiveArmor=0)',
    async (dt) => {
      const defender = makeDefender();
      const weapon = makeWeapon({ damageType: dt });

      await DefenseFlow.start(defender, 'Actor.attacker1', 3, weapon);

      const [, baseDamage, , effectiveArmor] = openSoakDialogMock.mock.calls[0];
      expect(baseDamage).toBe(8); // dvBonus(0)
      expect(effectiveArmor).toBe(0);
    }
  );
});

describe('DefenseFlow.start — attack fully evaded', () => {
  beforeEach(() => {
    resolveEdgeForRollMock.mockResolvedValue(3);
  });

  it('reports the evasion instead of ending the attack silently', async () => {
    const defender = makeDefender();
    const weapon = makeWeapon({ damageType: 'PHYSICAL' });

    await DefenseFlow.start(defender, 'Actor.attacker1', 3, weapon);

    expect(sendCombatSummaryMock).toHaveBeenCalledWith(
      'Attacker',
      'Defender',
      'evaded',
      { hits: 3, defense: 3 }
    );
  });

  it('does not open the soak dialog or assign damage', async () => {
    const defender = makeDefender();
    const weapon = makeWeapon({ damageType: 'PHYSICAL' });

    await DefenseFlow.start(defender, 'Actor.attacker1', 3, weapon);

    expect(openSoakDialogMock).not.toHaveBeenCalled();
    expect(sendDecisionMessageMock).not.toHaveBeenCalled();
    expect(applyAndSendMock).not.toHaveBeenCalled();
  });

  it('counts the post-Edge defense hits, not the raw roll', async () => {
    resolveEdgeForRollMock.mockResolvedValue(5);
    const defender = makeDefender();
    const weapon = makeWeapon({ damageType: 'PHYSICAL' });

    await DefenseFlow.start(defender, 'Actor.attacker1', 3, weapon);

    expect(sendCombatSummaryMock).toHaveBeenCalledWith(
      'Attacker',
      'Defender',
      'evaded',
      { hits: 3, defense: 5 }
    );
  });
});

describe('DefenseFlow.start — knockdown attack context', () => {
  beforeEach(() => {
    globalThis.game.settings.get = (_scope, key) =>
      key === 'combatDefenseWorkflow';
  });

  it.each([
    ['gel rounds', true, true],
    ['ordinary ammo', false, false],
    ['a weapon without the field', undefined, false],
  ])('forwards %s to the damage decision', async (_label, loaded, expected) => {
    const weapon = makeWeapon({ damageType: 'PHYSICAL' });
    if (loaded !== undefined) weapon.system.gelRounds = loaded;

    await DefenseFlow.start(makeDefender(), 'Actor.attacker1', 3, weapon);

    const [, , , , options] = sendDecisionMessageMock.mock.calls[0];
    expect(options.attack).toEqual({ gelRounds: expected });
  });

  it.each([
    ['gel ammo is loaded', true, true],
    ['ordinary ammo is loaded', false, false],
  ])(
    'flattens effectiveGelRounds onto the socket payload when %s',
    async (_label, effectiveGelRounds, expected) => {
      const target = { uuid: 'Actor.defender1' };
      getValidTargetActorsMock.mockReturnValue([target]);
      const weapon = {
        type: 'Ranged Weapon',
        system: {
          damage: 6,
          ap: 0,
          damageType: 'PHYSICAL',
          effectiveGelRounds,
        },
        toObject: () => ({ type: 'Ranged Weapon', system: {} }),
      };

      await emitDefenseTrigger({ uuid: 'Actor.attacker1' }, weapon, 3);

      expect(emitSystemSocketMock).toHaveBeenCalledTimes(1);
      const { payload } = emitSystemSocketMock.mock.calls[0][0];
      expect(payload.weapon.system.gelRounds).toBe(expected);
    }
  );

  it('also forwards it on the soak-workflow path', async () => {
    globalThis.game.settings.get = () => true;
    requestReactiveDecisionMock.mockImplementation(async (opts) =>
      opts.dialogKind === 'DEFENSE' ? { successes: 3 } : { hits: 1 }
    );
    const weapon = makeWeapon({ damageType: 'PHYSICAL' });
    weapon.system.gelRounds = true;

    await DefenseFlow.start(makeDefender(), 'Actor.attacker1', 3, weapon);

    const [, , , , options] = sendDecisionMessageMock.mock.calls[0];
    expect(options.attack).toEqual({ gelRounds: true });
  });
});

describe('DefenseFlow.start — hardened armor', () => {
  function makeCritter({ hardenedArmor = 0, immunity = 0, magic = 5 } = {}) {
    const critter = makeDefender();
    critter.system.modifiers = {
      hardenedArmor,
      immunityNormalWeapons: immunity,
    };
    critter.getAttribute = (key) => (key === 'MAGIC' ? magic : 0);
    return critter;
  }

  it('adds hardened armor to the worn armor before AP', async () => {
    const defender = makeCritter({ hardenedArmor: 2 });
    const weapon = makeWeapon({ damageType: 'PHYSICAL' });

    await DefenseFlow.start(defender, 'Actor.attacker1', 3, weapon);

    const [, baseDamage, , effectiveArmor, breakdown] =
      openSoakDialogMock.mock.calls[0];
    expect(baseDamage).toBe(8);
    expect(effectiveArmor).toBe(5);
    expect(breakdown).toEqual(
      expect.objectContaining({ rawArmor: 7, ap: -2, hardenedArmor: 2 })
    );
  });

  it('deflects damage that does not exceed the armor without a soak roll', async () => {
    const defender = makeCritter({ hardenedArmor: 5 });
    const weapon = makeWeapon({ damageType: 'PHYSICAL' });

    await DefenseFlow.start(defender, 'Actor.attacker1', 3, weapon);

    expect(sendCombatSummaryMock).toHaveBeenCalledWith(
      'Attacker',
      'Defender',
      'deflected',
      { damage: 8, armor: 8 }
    );
    expect(openSoakDialogMock).not.toHaveBeenCalled();
    expect(sendDecisionMessageMock).not.toHaveBeenCalled();
  });

  it('deflects without the soak workflow too', async () => {
    globalThis.game.settings.get = (_scope, key) =>
      key === 'combatDefenseWorkflow';
    const defender = makeCritter({ hardenedArmor: 5 });

    await DefenseFlow.start(
      defender,
      'Actor.attacker1',
      3,
      makeWeapon({ damageType: 'PHYSICAL' })
    );

    expect(sendDecisionMessageMock).not.toHaveBeenCalled();
  });

  it('deflects normal weapons with immunity', async () => {
    const defender = makeCritter({ immunity: 1, magic: 3 });

    await DefenseFlow.start(
      defender,
      'Actor.attacker1',
      3,
      makeWeapon({ damageType: 'PHYSICAL' })
    );

    expect(sendCombatSummaryMock).toHaveBeenCalledWith(
      'Attacker',
      'Defender',
      'deflected',
      { damage: 8, armor: 9 }
    );
  });

  it('ignores immunity against magical weapons', async () => {
    const defender = makeCritter({ immunity: 1, magic: 3 });
    const weapon = makeWeapon({ damageType: 'PHYSICAL' });
    weapon.system.magical = true;

    await DefenseFlow.start(defender, 'Actor.attacker1', 3, weapon);

    expect(openSoakDialogMock).toHaveBeenCalledTimes(1);
    expect(openSoakDialogMock.mock.calls[0][3]).toBe(3);
  });

  it('marks the snapshot magical from the attack modifiers', async () => {
    getValidTargetActorsMock.mockReturnValue([{ uuid: 'Actor.defender1' }]);
    const weapon = {
      type: 'Melee Weapon',
      system: { damage: 6, ap: 0, damageType: 'PHYSICAL', magical: false },
      toObject: () => ({ type: 'Melee Weapon', system: { magical: false } }),
    };

    await emitDefenseTrigger({ uuid: 'Actor.attacker1' }, weapon, 3, {
      magical: true,
    });

    const { payload } = emitSystemSocketMock.mock.calls[0][0];
    expect(payload.weapon.system.magical).toBe(true);
  });

  it('treats a weapon without the field as mundane', async () => {
    getValidTargetActorsMock.mockReturnValue([{ uuid: 'Actor.defender1' }]);
    const weapon = {
      type: 'Melee Weapon',
      system: { damage: 6, ap: 0, damageType: 'PHYSICAL' },
      toObject: () => ({ type: 'Melee Weapon', system: {} }),
    };

    await emitDefenseTrigger({ uuid: 'Actor.attacker1' }, weapon, 3);

    const { payload } = emitSystemSocketMock.mock.calls[0][0];
    expect(payload.weapon.system.magical).toBe(false);
  });

  it('keeps the weapon setting when the attack does not decide', async () => {
    getValidTargetActorsMock.mockReturnValue([{ uuid: 'Actor.defender1' }]);
    const weapon = {
      type: 'Melee Weapon',
      system: { damage: 6, ap: 0, damageType: 'PHYSICAL', magical: true },
      toObject: () => ({ type: 'Melee Weapon', system: { magical: true } }),
    };

    await emitDefenseTrigger({ uuid: 'Actor.attacker1' }, weapon, 3);

    const { payload } = emitSystemSocketMock.mock.calls[0][0];
    expect(payload.weapon.system.magical).toBe(true);
  });
});
