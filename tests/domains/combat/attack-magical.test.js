import { describe, it, expect, vi, beforeEach } from 'vitest';

const emitDefenseTriggerMock = vi.fn();
const emitDefenseTriggerForTargetMock = vi.fn();
const createRollDialogMock = vi.fn();
const rollSkillDialogMock = vi.fn();
const splitDiceAcrossTargetsMock = vi.fn();
const getValidTargetActorsMock = vi.fn();

vi.mock('@domains/combat/flow/defense-flow.js', () => ({
  emitDefenseTrigger: (...args) => emitDefenseTriggerMock(...args),
  emitDefenseTriggerForTarget: (...args) =>
    emitDefenseTriggerForTargetMock(...args),
}));

vi.mock('@utils/templates', () => ({
  TEMPLATES: {
    combat: { attackRollDialog: 'attack.hbs', meleeAttackDialog: 'melee.hbs' },
    ui: { dialogs: { roll: 'roll.hbs' } },
  },
  renderTemplate: vi.fn(async () => '<form></form>'),
}));

vi.mock('@utils/dialog', () => ({
  createRollDialog: (...args) => createRollDialogMock(...args),
  rollSkillDialog: (...args) => rollSkillDialogMock(...args),
  localize: (key) => key,
  createDialogParameters: () => ({}),
  dialogActions: vi.fn(),
  getInt: () => 0,
  getSkillDicePool: () => 6,
  splitDiceAcrossTargets: (...args) => splitDiceAcrossTargetsMock(...args),
  promptDialog: vi.fn(),
}));

vi.mock('@utils/rolls/roll-edge-decision.js', () => ({
  resolveFinalSuccessesAndEmit: async (_actor, result, onSuccess) => {
    if (result) await onSuccess(3);
  },
}));

vi.mock('@utils/game/game.js', () => ({
  getGame: () => globalThis.game,
  getValidTargetActors: (...args) => getValidTargetActorsMock(...args),
}));

vi.mock('@domains/combat/dialogs/fire-modes.js', () => ({
  getFireModeParams: () => ({ showFireModeUI: false }),
  selectFireModeForSplit: async () => ({
    recoil: 0,
    shots: 1,
    wideDefenseMalus: 0,
    burstDamageBonus: 0,
  }),
  wireFireModeControls: vi.fn(),
}));

const { handleAttackRoll } = await import(
  '../../../src/domains/combat/dialogs/attack.js'
);
const { handleSkillRoll } = await import(
  '../../../src/domains/combat/dialogs/skills.js'
);

const actor = {
  getSkill: () => ({ system: { label: 'Blades', specialization: '' } }),
};
const melee = { type: 'Melee Weapon', system: { reach: 0 } };
const ranged = { type: 'Ranged Weapon', system: { maxAmmo: 0 } };
const targets = [
  { name: 'A', uuid: 'Actor.a' },
  { name: 'B', uuid: 'Actor.b' },
];

beforeEach(() => {
  vi.clearAllMocks();
  globalThis.game.settings = { get: () => false };
  globalThis.game.user = { targets: new Set() };
  getValidTargetActorsMock.mockReturnValue([]);
  createRollDialogMock.mockResolvedValue({
    successes: 3,
    magicalAttack: true,
  });
  rollSkillDialogMock.mockResolvedValue({
    successes: 3,
    magicalAttack: true,
  });
  splitDiceAcrossTargetsMock.mockResolvedValue(
    targets.map((target) => ({
      target,
      targetUuid: target.uuid,
      allocatedDice: 3,
      edgePayment: null,
    }))
  );
});

describe('magical attacks', () => {
  it('hands the magical checkbox of a melee attack to the defense', async () => {
    await handleAttackRoll(actor, 'Blades', melee);

    expect(emitDefenseTriggerMock).toHaveBeenCalledWith(actor, melee, 3, {
      magical: true,
    });
  });

  it('hands it on for every target of a split melee attack', async () => {
    getValidTargetActorsMock.mockReturnValue(targets);

    await handleAttackRoll(actor, 'Blades', melee);

    expect(emitDefenseTriggerForTargetMock.mock.calls).toEqual([
      [actor, melee, 3, 'Actor.a', { magical: true }],
      [actor, melee, 3, 'Actor.b', { magical: true }],
    ]);
  });

  it('hands it on with the fire mode modifiers of a ranged attack', async () => {
    createRollDialogMock.mockImplementation(async ({ onRoll }) => onRoll({}));
    const { dialogActions } = await import('@utils/dialog');
    dialogActions.mockResolvedValue({ successes: 3, magicalAttack: true });

    await handleAttackRoll(actor, 'Pistols', ranged);

    expect(emitDefenseTriggerMock).toHaveBeenCalledWith(actor, ranged, 3, {
      wideDefenseMalus: 0,
      burstDamageBonus: 0,
      magical: true,
    });
  });

  it('hands it on for every target of a split ranged attack', async () => {
    getValidTargetActorsMock.mockReturnValue(targets);

    await handleAttackRoll(actor, 'Pistols', ranged);

    expect(emitDefenseTriggerForTargetMock).toHaveBeenCalledWith(
      actor,
      ranged,
      3,
      'Actor.a',
      { wideDefenseMalus: 0, burstDamageBonus: 0, magical: true }
    );
  });

  it('attacks nobody when a split ranged dialog is closed', async () => {
    getValidTargetActorsMock.mockReturnValue(targets);
    createRollDialogMock.mockResolvedValue(null);

    await handleAttackRoll(actor, 'Pistols', ranged);

    expect(emitDefenseTriggerForTargetMock).not.toHaveBeenCalled();
  });
});

describe('magical skill attacks', () => {
  it('hands the magical checkbox of a skill attack to the defense', async () => {
    await handleSkillRoll(actor, 'Throwing Weapons', ranged);

    expect(emitDefenseTriggerMock).toHaveBeenCalledWith(actor, ranged, 3, {
      magical: true,
    });
  });

  it('emits no defense for a skill roll without a weapon', async () => {
    await handleSkillRoll(actor, 'Throwing Weapons');

    expect(emitDefenseTriggerMock).not.toHaveBeenCalled();
  });

  it('hands it on for every target of a split skill attack', async () => {
    getValidTargetActorsMock.mockReturnValue(targets);

    await handleSkillRoll(actor, 'Throwing Weapons', ranged);

    expect(emitDefenseTriggerForTargetMock.mock.calls).toEqual([
      [actor, ranged, 3, 'Actor.a', { magical: true }],
      [actor, ranged, 3, 'Actor.b', { magical: true }],
    ]);
  });
});
