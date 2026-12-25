import { describe, it, expect, vi, beforeEach } from 'vitest';

const resolveEdgeForRollMock = vi.fn();
const sendDecisionMessageMock = vi.fn();
const sendCombatSummaryMock = vi.fn();
const dialogWaitMock = vi.fn();
const buildSkillOptionsMock = vi.fn().mockReturnValue([]);
const defaultSoakPoolMock = vi.fn();
const openSoakDialogMock = vi.fn();
const requestReactiveDecisionMock = vi.fn();
const getSpellEffectDataMock = vi.fn().mockReturnValue([]);
const sendEffectDecisionMessageMock = vi.fn();

vi.mock('@utils/templates', () => ({
  TEMPLATES: { magic: { indirectSpellDefense: 'indirect.hbs' } },
  renderTemplate: vi.fn().mockResolvedValue('<form></form>'),
}));

vi.mock('@utils/dialog', () => ({
  buildSkillOptions: (...args) => buildSkillOptionsMock(...args),
  createRollDialog: vi.fn(),
  localize: (key) => key,
  createDialogParameters: vi.fn().mockReturnValue({}),
  dialogActions: vi.fn(),
  getChecked: vi.fn().mockReturnValue(false),
  getInt: vi.fn().mockReturnValue(0),
  promptDialog: vi.fn(),
  waitDialog: (...args) => dialogWaitMock(...args),
}));

vi.mock('@utils/rolls', () => ({
  resolveEdgeForRoll: (...args) => resolveEdgeForRollMock(...args),
  requestReactiveDecision: (...args) => requestReactiveDecisionMock(...args),
  DecisionCategory: {},
  DecisionKind: {},
  DecisionRouting: {},
}));

vi.mock('@domains/combat/flow/apply-damage-flow.js', () => ({
  ApplyDamageFlow: {
    sendDecisionMessage: (...args) => sendDecisionMessageMock(...args),
    sendCombatSummary: (...args) => sendCombatSummaryMock(...args),
  },
}));

vi.mock('@domains/combat/dialogs/soak.js', () => ({
  openSoakDialog: (...args) => openSoakDialogMock(...args),
  defaultSoakPool: (...args) => defaultSoakPoolMock(...args),
}));

vi.mock('@domains/magic/dialogs/resist-actions.js', () => ({
  resolveAndEmitSpellResist: vi.fn(),
  spellResistPool: vi.fn().mockReturnValue(0),
  directSpellResistAttribute: vi.fn(),
  localizeResistAttribute: vi.fn(),
}));

vi.mock('@domains/magic/flow/apply-effects-flow.js', () => ({
  getSpellEffectData: (...args) => getSpellEffectDataMock(...args),
  sendEffectDecisionMessage: (...args) =>
    sendEffectDecisionMessageMock(...args),
}));

const { openIndirectSpellDefenseDialog } = await import(
  '../src/domains/magic/dialogs/combat-spell.js'
);

function makeDefender(impact = 0, elementResistances = {}) {
  return {
    name: 'Defender',
    getAttribute: (key) => (key === 'REACTION' ? 4 : 3),
    getSkill: () => null,
    system: { armor: { impact }, elementResistances },
  };
}

const attacker = { name: 'Caster' };
const dodgeMiss = {
  successes: 0,
  isGlitch: false,
  rolledDice: 4,
  edgeUsed: false,
  messageId: 'msg1',
};
const spell = {
  name: 'Lightning Bolt',
  system: { element: 'ELECTRICITY', damageType: 'PHYSICAL' },
};

beforeEach(() => {
  vi.clearAllMocks();
  requestReactiveDecisionMock.mockImplementation(async (opts) => {
    await opts.openDialog();
    return null;
  });
  globalThis.ui = { notifications: { info: vi.fn(), warn: vi.fn() } };
  globalThis.foundry.applications = {
    api: { DialogV2: { wait: (...args) => dialogWaitMock(...args) } },
  };
  globalThis.game.settings = {
    get: (_scope, key) => key === 'combatDefenseWorkflow',
  };
});

describe('openIndirectSpellDefenseDialog — combatDefenseWorkflow off', () => {
  it('reports the potential damage instead of opening the dodge dialog', async () => {
    globalThis.game.settings = { get: () => false };

    await openIndirectSpellDefenseDialog(makeDefender(), attacker, spell, 3, 4);

    expect(dialogWaitMock).not.toHaveBeenCalled();
    expect(sendCombatSummaryMock).toHaveBeenCalledWith(
      'Caster',
      'Defender',
      'potential',
      expect.objectContaining({ hits: 3, damage: 7 })
    );
    expect(sendDecisionMessageMock).not.toHaveBeenCalled();
  });
});

describe('openIndirectSpellDefenseDialog — Edge on the dodge roll', () => {
  it('resolves Edge against the caster hits as threshold', async () => {
    const dodgeResult = {
      successes: 1,
      isGlitch: false,
      rolledDice: 4,
      edgeUsed: false,
      messageId: 'msg1',
    };
    dialogWaitMock.mockResolvedValue(dodgeResult);
    resolveEdgeForRollMock.mockResolvedValue(1);

    await openIndirectSpellDefenseDialog(makeDefender(), attacker, spell, 3, 4);

    expect(resolveEdgeForRollMock).toHaveBeenCalledWith(
      expect.anything(),
      dodgeResult,
      3
    );
  });

  it('uses the post-Edge hits, so an Edge reroll can negate the spell', async () => {
    dialogWaitMock.mockResolvedValue({
      successes: 1,
      isGlitch: false,
      rolledDice: 4,
      edgeUsed: false,
      messageId: 'msg1',
    });
    resolveEdgeForRollMock.mockResolvedValue(3);

    await openIndirectSpellDefenseDialog(makeDefender(), attacker, spell, 3, 4);

    expect(sendCombatSummaryMock).toHaveBeenCalledWith(
      attacker.name,
      'Defender',
      'spellNoEffect',
      { spell: spell.name }
    );
    expect(sendDecisionMessageMock).not.toHaveBeenCalled();
  });

  it('applies damage when the post-Edge hits still fall short', async () => {
    dialogWaitMock.mockResolvedValue({
      successes: 0,
      isGlitch: false,
      rolledDice: 4,
      edgeUsed: false,
      messageId: 'msg1',
    });
    resolveEdgeForRollMock.mockResolvedValue(1);

    await openIndirectSpellDefenseDialog(makeDefender(), attacker, spell, 3, 4);

    expect(sendDecisionMessageMock).toHaveBeenCalled();
  });

  it('does not resolve Edge when the dodge dialog is dismissed', async () => {
    dialogWaitMock.mockResolvedValue(null);

    await openIndirectSpellDefenseDialog(makeDefender(), attacker, spell, 3, 4);

    expect(resolveEdgeForRollMock).not.toHaveBeenCalled();
    expect(sendDecisionMessageMock).not.toHaveBeenCalled();
  });
});

describe('openIndirectSpellDefenseDialog — soak damage type', () => {
  const plainSpell = {
    name: 'Clout',
    system: { element: '', damageType: 'PHYSICAL' },
  };

  beforeEach(() => {
    globalThis.game.settings = {
      get: (_scope, key) =>
        key === 'combatDefenseWorkflow' || key === 'combatSoakWorkflow',
    };
    dialogWaitMock.mockResolvedValue(dodgeMiss);
    resolveEdgeForRollMock.mockResolvedValue(0);
  });

  it('soaks physical damage as physical when it exceeds the armor', async () => {
    const defender = makeDefender(12);

    await openIndirectSpellDefenseDialog(defender, attacker, plainSpell, 3, 4);

    expect(defaultSoakPoolMock).toHaveBeenCalledWith(defender, 6, true, 0);
    expect(openSoakDialogMock.mock.calls[0][2]).toBe(true);
  });

  it('soaks physical damage as stun when it equals the armor', async () => {
    const defender = makeDefender(14);

    await openIndirectSpellDefenseDialog(defender, attacker, plainSpell, 3, 4);

    expect(defaultSoakPoolMock).toHaveBeenCalledWith(defender, 7, false, 0);
    expect(openSoakDialogMock.mock.calls[0][2]).toBe(false);
  });
});

describe('openIndirectSpellDefenseDialog — elemental soak', () => {
  beforeEach(() => {
    dialogWaitMock.mockResolvedValue(dodgeMiss);
    resolveEdgeForRollMock.mockResolvedValue(0);
  });

  it('hands the electricity hint, effect and stun damage to the damage decision without the soak workflow', async () => {
    globalThis.game.settings = {
      get: (_scope, key) => key === 'combatDefenseWorkflow',
    };
    const defender = makeDefender(6);

    await openIndirectSpellDefenseDialog(defender, attacker, spell, 3, 4);

    expect(sendDecisionMessageMock).toHaveBeenCalledWith(
      defender,
      7,
      false,
      'spell',
      { hint: 'sr4.damage.electricityHint', onApply: expect.any(Function) }
    );
  });

  it('offers the soak roll in chat mode with the element armor and resistance', async () => {
    globalThis.game.settings = {
      get: (_scope, key) =>
        key === 'combatDefenseWorkflow' || key === 'combatSoakWorkflow',
    };
    const defender = makeDefender(6, {
      insulation: { element: 'ELECTRICITY', value: 2 },
    });

    await openIndirectSpellDefenseDialog(defender, attacker, spell, 3, 4);

    expect(requestReactiveDecisionMock).toHaveBeenCalledWith(
      expect.objectContaining({ chatModeSupported: true })
    );
    expect(defaultSoakPoolMock).toHaveBeenCalledWith(defender, 3, false, 2);
    expect(openSoakDialogMock).toHaveBeenCalledWith(defender, 7, false, 3, {
      rawArmor: 6,
      hardenedArmor: 0,
      apHalf: true,
      elementResistance: 2,
    });
  });
});

describe('openIndirectSpellDefenseDialog — hardened armor', () => {
  const plainSpell = {
    name: 'Clout',
    system: { element: '', damageType: 'PHYSICAL' },
  };

  function makeCritter(impact, modifiers) {
    const critter = makeDefender(impact);
    critter.system.modifiers = modifiers;
    critter.getAttribute = (key) => (key === 'MAGIC' ? 5 : 3);
    return critter;
  }

  beforeEach(() => {
    globalThis.game.settings = {
      get: (_scope, key) =>
        key === 'combatDefenseWorkflow' || key === 'combatSoakWorkflow',
    };
    dialogWaitMock.mockResolvedValue(dodgeMiss);
    resolveEdgeForRollMock.mockResolvedValue(0);
  });

  it('deflects a spell whose damage does not exceed the armor', async () => {
    const defender = makeCritter(0, { hardenedArmor: 14 });
    getSpellEffectDataMock.mockReturnValueOnce([{ name: 'Burning' }]);

    await openIndirectSpellDefenseDialog(defender, attacker, plainSpell, 3, 4);

    expect(sendCombatSummaryMock).toHaveBeenCalledWith(
      'Caster',
      'Defender',
      'deflected',
      { damage: 7, armor: 7 }
    );
    expect(openSoakDialogMock).not.toHaveBeenCalled();
    expect(sendDecisionMessageMock).not.toHaveBeenCalled();
    expect(sendEffectDecisionMessageMock).not.toHaveBeenCalled();
  });

  it('adds hardened armor to the soak armor', async () => {
    const defender = makeCritter(6, { hardenedArmor: 4 });

    await openIndirectSpellDefenseDialog(defender, attacker, plainSpell, 3, 4);

    expect(openSoakDialogMock).toHaveBeenCalledWith(
      defender,
      7,
      true,
      5,
      expect.objectContaining({ rawArmor: 10, hardenedArmor: 4 })
    );
  });

  it('counts only hardened armor for a defender without worn armor', async () => {
    const defender = makeCritter(0, { hardenedArmor: 4 });
    delete defender.system.armor;

    await openIndirectSpellDefenseDialog(defender, attacker, plainSpell, 3, 4);

    expect(openSoakDialogMock).toHaveBeenCalledWith(
      defender,
      7,
      true,
      2,
      expect.objectContaining({ rawArmor: 4, hardenedArmor: 4 })
    );
  });

  it('ignores immunity to normal weapons against spells', async () => {
    const defender = makeCritter(12, { immunityNormalWeapons: 1 });

    await openIndirectSpellDefenseDialog(defender, attacker, plainSpell, 3, 4);

    expect(defaultSoakPoolMock).toHaveBeenCalledWith(defender, 6, true, 0);
  });
});
