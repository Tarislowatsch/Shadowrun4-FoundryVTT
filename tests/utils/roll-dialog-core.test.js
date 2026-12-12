// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach } from 'vitest';

const promptDialogMock = vi.fn();

vi.mock('@utils/dialog/dialog-v2.js', () => ({
  promptDialog: (...args) => promptDialogMock(...args),
}));

vi.mock('@utils/game/game.js', () => ({
  getGame: () => ({ i18n: { localize: (key) => key } }),
}));

const { createRollDialog } = await import('@utils/dialog/roll-dialog-core.js');

/**
 * @param {string} html
 * @returns {HTMLElement}
 */
function renderDialog(html) {
  const element = document.createElement('dialog');
  element.innerHTML = `${html}<button data-action="ok"></button>`;
  const config = promptDialogMock.mock.calls[0][0];
  config.render({ target: { element } });
  return element;
}

beforeEach(() => {
  promptDialogMock.mockReset();
  promptDialogMock.mockResolvedValue(null);
});

describe('createRollDialog', () => {
  it('adds the pool modifier to the dice on the roll button', async () => {
    await createRollDialog({
      title: 'Test',
      content: '',
      dice: 6,
      onRoll: vi.fn(),
      poolModifier: (html) => Number(html.querySelector('select')?.value ?? 0),
    });

    const element = renderDialog(
      '<input id="bonus" value="1" /><select><option value="-2" selected>x</option><option value="3">y</option></select>'
    );
    const button = element.querySelector('button[data-action="ok"]');
    expect(button?.textContent).toBe('sr4.roll.rollButton (5)');

    const select = /** @type {HTMLSelectElement} */ (
      element.querySelector('select')
    );
    select.value = '3';
    select.dispatchEvent(new Event('change'));
    expect(button?.textContent).toBe('sr4.roll.rollButton (10)');
  });

  it('shows the plain pool without a pool modifier', async () => {
    await createRollDialog({
      title: 'Test',
      content: '',
      dice: 6,
      onRoll: vi.fn(),
    });

    const element = renderDialog('<input id="bonus" value="2" />');
    expect(element.querySelector('button[data-action="ok"]')?.textContent).toBe(
      'sr4.roll.rollButton (8)'
    );
  });
});
