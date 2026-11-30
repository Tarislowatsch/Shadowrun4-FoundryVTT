import { beforeEach, describe, expect, it, vi } from 'vitest';

const renderTemplateMock = vi.fn();
const createRollDialogMock = vi.fn();
const dialogActionsMock = vi.fn();
const getCheckedMock = vi.fn();
const createDialogParametersMock = vi.fn();

vi.mock('@utils/templates', () => ({
  TEMPLATES: { combat: { soakDialog: 'soak.hbs' } },
  renderTemplate: (...args) => renderTemplateMock(...args),
}));

vi.mock('@utils/dialog', () => ({
  createRollDialog: (...args) => createRollDialogMock(...args),
  localize: (key) => key,
  createDialogParameters: (...args) => createDialogParametersMock(...args),
  dialogActions: (...args) => dialogActionsMock(...args),
  getChecked: (...args) => getCheckedMock(...args),
}));

const { openSoakDialog } = await import('@domains/combat/dialogs/soak.js');

/**
 * @returns {any}
 */
function makeDefender() {
  return {
    type: 'character',
    system: {
      modifiers: { soakBonus: 1, physicalSoakBonus: -2, stunSoakBonus: 3 },
    },
    getAttribute: (key) => (key === 'BODY' ? 4 : 0),
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  renderTemplateMock.mockResolvedValue('<form></form>');
  createRollDialogMock.mockResolvedValue(null);
  getCheckedMock.mockReturnValue(false);
  createDialogParametersMock.mockReturnValue({});
});

describe('openSoakDialog', () => {
  it('shows and rolls the soak bonus for physical damage', async () => {
    await openSoakDialog(makeDefender(), 8, true, 6);

    expect(renderTemplateMock).toHaveBeenCalledWith(
      'soak.hbs',
      expect.objectContaining({
        body: 4,
        soakBonus: -1,
        damageType: 'sr4.damage.physical',
      })
    );
    expect(createRollDialogMock).toHaveBeenCalledWith(
      expect.objectContaining({ dice: 9 })
    );
  });

  it('shows and rolls the soak bonus for stun damage', async () => {
    await openSoakDialog(makeDefender(), 8, false, 6, { elementResistance: 2 });

    expect(renderTemplateMock).toHaveBeenCalledWith(
      'soak.hbs',
      expect.objectContaining({
        soakBonus: 4,
        elementResistance: 2,
        damageType: 'sr4.damage.stun',
      })
    );
    expect(createRollDialogMock).toHaveBeenCalledWith(
      expect.objectContaining({ dice: 16 })
    );
  });

  it('shows and rolls the effective body of vehicles', async () => {
    const vehicle = {
      type: 'vehicle',
      system: { effectiveBody: 9, modifiers: {} },
      getAttribute: () => 2,
    };

    await openSoakDialog(/** @type {any} */ (vehicle), 8, true, 3);

    expect(renderTemplateMock).toHaveBeenCalledWith(
      'soak.hbs',
      expect.objectContaining({ body: 9 })
    );
    expect(createRollDialogMock).toHaveBeenCalledWith(
      expect.objectContaining({ dice: 12 })
    );
  });

  it('ignores wound modifiers on the soak pool', async () => {
    const defender = makeDefender();

    await openSoakDialog(defender, 8, true, 6);

    expect(createDialogParametersMock).toHaveBeenCalledWith(
      defender,
      9,
      undefined,
      { ignoreModifiers: true }
    );
  });

  it('returns null when the dialog is dismissed', async () => {
    expect(await openSoakDialog(makeDefender(), 8, true, 6)).toBeNull();
  });

  it('returns the soak roll with the Edge choice from the dialog', async () => {
    createRollDialogMock.mockImplementation(async ({ onRoll }) => {
      await onRoll('dialog');
      return { successes: 3, isGlitch: true, messageId: 'msg1' };
    });
    getCheckedMock.mockReturnValue(true);

    const result = await openSoakDialog(makeDefender(), 8, true, 6);

    expect(dialogActionsMock).toHaveBeenCalledWith(
      'dialog',
      expect.anything(),
      'sr4.soak.title',
      9
    );
    expect(getCheckedMock).toHaveBeenCalledWith('dialog', 'edge');
    expect(result).toEqual({
      hits: 3,
      isGlitch: true,
      rolledDice: 9,
      edgeUsed: true,
      messageId: 'msg1',
    });
  });
});
