import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import { onDeleteElementResistance } from '@sheets/characters/resistance-actions.js';

class ForcedDeletionStub {}

let originalOperators;

beforeAll(() => {
  originalOperators = globalThis.foundry.data.operators;
  globalThis.foundry.data.operators = { ForcedDeletion: ForcedDeletionStub };
});

afterAll(() => {
  globalThis.foundry.data.operators = originalOperators;
});

const sheet = () => ({ actor: { update: vi.fn() } });

describe('onDeleteElementResistance', () => {
  it('removes the resistance with a ForcedDeletion operator', async () => {
    const ctx = sheet();
    const target = { dataset: { resistanceKey: 'c1' } };

    await onDeleteElementResistance.call(ctx, {}, target);

    const [changes] = ctx.actor.update.mock.calls[0];
    expect(Object.keys(changes)).toEqual(['system.elementResistances.c1']);
    expect(changes['system.elementResistances.c1']).toBeInstanceOf(
      ForcedDeletionStub
    );
  });

  it('reads the key from the closest resistance row', async () => {
    const ctx = sheet();
    const target = {
      dataset: {},
      closest: (selector) =>
        selector === '[data-resistance-key]'
          ? { dataset: { resistanceKey: 'c2' } }
          : null,
    };

    await onDeleteElementResistance.call(ctx, {}, target);

    expect(Object.keys(ctx.actor.update.mock.calls[0][0])).toEqual([
      'system.elementResistances.c2',
    ]);
  });

  it('does nothing without a resistance key', async () => {
    const ctx = sheet();
    const target = { dataset: {}, closest: () => null };

    await onDeleteElementResistance.call(ctx, {}, target);

    expect(ctx.actor.update).not.toHaveBeenCalled();
  });
});
