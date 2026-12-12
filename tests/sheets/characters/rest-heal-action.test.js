import { beforeEach, describe, expect, it, vi } from 'vitest';

const restMock = vi.fn();

vi.mock('@domains/healing/flow/natural-healing-flow.js', () => ({
  rest: (...args) => restMock(...args),
}));

vi.mock('@utils/index', () => ({}));
vi.mock('@domains/combat/dialogs/index.js', () => ({}));
vi.mock('@domains/combat/weapons.js', () => ({}));

const { onRestHeal } = await import('@sheets/characters/roll-actions.js');

beforeEach(() => {
  restMock.mockReset();
});

describe('onRestHeal', () => {
  it('rests off damage on the clicked track', async () => {
    const actor = { id: 'a1' };

    await onRestHeal.call({ actor }, {}, { dataset: { type: 'stun' } });

    expect(restMock).toHaveBeenCalledWith(actor, 'stun');
  });

  it('ignores a button without track', async () => {
    await onRestHeal.call({ actor: {} }, {}, { dataset: {} });

    expect(restMock).not.toHaveBeenCalled();
  });
});
