import { describe, it, expect, vi, beforeEach } from 'vitest';
import fs from 'fs';

const rollAndShowMock = vi.fn();

vi.mock('@utils/rolls/diceutility.js', () => ({
  DiceUtility: { rollAndShow: (...args) => rollAndShowMock(...args) },
}));

const { dialogActions, createDialogParameters } = await import(
  '../src/utils/dialog/pool-math.js'
);

function makeActor() {
  return {
    getAttribute: () => 0,
    useEdge: vi.fn(),
    system: { modifiers: {}, derivedStats: {} },
  };
}

function makeWeapon(magical) {
  return { type: 'Melee Weapon', system: { magical } };
}

function makeDialog(fields = {}) {
  return {
    querySelector: (selector) => {
      const id = selector.replace('#', '');
      if (!(id in fields)) return null;
      const value = fields[id];
      return typeof value === 'boolean'
        ? { checked: value }
        : { value: String(value) };
    },
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  rollAndShowMock.mockResolvedValue({
    successes: 2,
    isGlitch: false,
    messageId: 'msg1',
  });
});

describe('createDialogParameters — magical attack', () => {
  it('offers the checkbox on attacks, checked from the weapon', () => {
    const params = createDialogParameters(makeActor(), 6, makeWeapon(true), {
      isAttack: true,
    });
    expect(params.magicalAttackAvailable).toBe(true);
    expect(params.magicalAttackChecked).toBe(true);
  });

  it('leaves the checkbox unchecked for a mundane weapon', () => {
    const params = createDialogParameters(makeActor(), 6, makeWeapon(false), {
      isAttack: true,
    });
    expect(params.magicalAttackChecked).toBe(false);
  });

  it('offers the checkbox on a skill roll with a weapon', () => {
    const params = createDialogParameters(makeActor(), 6, makeWeapon(true));
    expect(params.magicalAttackAvailable).toBe(true);
  });

  it('offers no checkbox without a weapon', () => {
    const params = createDialogParameters(makeActor(), 6, undefined, {
      isAttack: true,
    });
    expect(params.magicalAttackAvailable).toBe(false);
  });

  it('shows the checkbox in the generic roll dialog', () => {
    const template = fs.readFileSync(
      'src/templates/ui/dialogs/roll-dialog.hbs',
      'utf8'
    );
    expect(template).toContain('{{> magical-attack-checkbox}}');
  });
});

describe('dialogActions — magical attack', () => {
  it('reads the checkbox when the dialog has one', async () => {
    const result = await dialogActions(
      makeDialog({ magicalAttack: true }),
      makeActor(),
      'Blades',
      6,
      makeWeapon(false)
    );
    expect(result.magicalAttack).toBe(true);
  });

  it('falls back to the weapon without a checkbox', async () => {
    const result = await dialogActions(
      makeDialog(),
      makeActor(),
      'Blades',
      6,
      makeWeapon(true)
    );
    expect(result.magicalAttack).toBe(true);
  });

  it('reports no magical attack without a weapon', async () => {
    const result = await dialogActions(makeDialog(), makeActor(), 'Blades', 6);
    expect(result.magicalAttack).toBe(false);
  });
});
