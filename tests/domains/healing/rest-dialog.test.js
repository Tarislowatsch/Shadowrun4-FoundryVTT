import { beforeEach, describe, expect, it, vi } from 'vitest';

const renderTemplateMock = vi.fn();
const createRollDialogMock = vi.fn();
const dialogActionsMock = vi.fn();
const createDialogParametersMock = vi.fn();

vi.mock('@utils/templates', () => ({
  TEMPLATES: { healing: { restDialog: 'rest.hbs' } },
  renderTemplate: (...args) => renderTemplateMock(...args),
}));

vi.mock('@utils/dialog', () => ({
  createRollDialog: (...args) => createRollDialogMock(...args),
  localize: (key) => key,
  createDialogParameters: (...args) => createDialogParametersMock(...args),
  dialogActions: (...args) => dialogActionsMock(...args),
  getInt: (dialog, id) => Number(dialog.values[id] ?? 0),
}));

const { openRestDialog } = await import(
  '@domains/healing/dialogs/rest-dialog.js'
);

/**
 * @returns {any}
 */
function makeActor() {
  return {
    type: 'character',
    system: {
      conditionMonitor: {
        stun: { value: 4, max: 10 },
        physical: { value: 2, max: 10 },
      },
      magic: { magician: true },
      technomancy: {},
      derivedStats: {},
      modifiers: {},
    },
    getAttribute: (key) => ({ BODY: 4, WILLPOWER: 3 })[key] ?? 0,
  };
}

/**
 * @param {Record<string, string | number>} values
 * @returns {any}
 */
function makeDialog(values) {
  return {
    values,
    querySelector: (selector) =>
      selector === '#healingCondition'
        ? { value: values.healingCondition }
        : null,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  renderTemplateMock.mockResolvedValue('<form></form>');
  createRollDialogMock.mockResolvedValue(null);
  createDialogParametersMock.mockReturnValue({ malus: 0 });
  dialogActionsMock.mockResolvedValue({
    successes: 3,
    isGlitch: false,
    messageId: 'm1',
  });
});

describe('openRestDialog', () => {
  it('shows the pool parts and conditions for stun damage', async () => {
    await openRestDialog(makeActor(), 'stun', { slowerHealing: false });

    expect(renderTemplateMock).toHaveBeenCalledWith(
      'rest.hbs',
      expect.objectContaining({
        parts: [
          { key: 'BODY', label: 'sr4.stats.BODY', value: 4 },
          { key: 'WILLPOWER', label: 'sr4.stats.WILLPOWER', value: 3 },
          {
            key: 'awakened',
            label: 'sr4.healing.patient.awakened',
            value: -2,
          },
        ],
        conditions: expect.arrayContaining([
          { key: 'AVERAGE', label: 'sr4.healing.condition.AVERAGE', value: -1 },
        ]),
        selectedCondition: 'AVERAGE',
        slowerHealing: false,
      })
    );
    expect(createRollDialogMock).toHaveBeenCalledWith(
      expect.objectContaining({ dice: 5 })
    );
  });

  it('leaves out wound modifiers by default', async () => {
    await openRestDialog(makeActor(), 'stun', { slowerHealing: false });

    expect(createDialogParametersMock).toHaveBeenCalledWith(
      expect.anything(),
      5,
      undefined,
      { ignoreModifiers: true }
    );
  });

  it('applies wound modifiers with slower healing', async () => {
    await openRestDialog(makeActor(), 'physical', { slowerHealing: true });

    expect(createDialogParametersMock).toHaveBeenCalledWith(
      expect.anything(),
      2,
      undefined,
      { ignoreModifiers: false }
    );
  });

  it('previews and rolls the pool with the situation modifiers', async () => {
    const actor = makeActor();
    await openRestDialog(actor, 'stun', { slowerHealing: false });
    const config = createRollDialogMock.mock.calls[0][0];
    const dialog = makeDialog({
      healingCondition: 'GOOD',
      medkitRating: 3,
      assistants: 1,
    });

    expect(config.poolModifier(dialog)).toBe(4);
    await config.onRoll(dialog);
    expect(dialogActionsMock).toHaveBeenCalledWith(
      dialog,
      actor,
      'sr4.healing.title',
      9,
      undefined,
      { edgeAvailableOverride: false }
    );
  });

  it('resolves to the roll result', async () => {
    createRollDialogMock.mockImplementation(async (config) =>
      config.onRoll(makeDialog({ healingCondition: 'AVERAGE' }))
    );

    await expect(
      openRestDialog(makeActor(), 'stun', { slowerHealing: false })
    ).resolves.toEqual({ hits: 3, messageId: 'm1' });
  });

  it('resolves to null when the dialog is closed', async () => {
    await expect(
      openRestDialog(makeActor(), 'stun', { slowerHealing: false })
    ).resolves.toBeNull();
  });
});
