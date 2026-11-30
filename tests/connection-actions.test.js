import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import { onDeleteConnection } from '@sheets/characters/connection-actions.js';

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

describe('onDeleteConnection', () => {
  it('removes the connection with a ForcedDeletion operator', async () => {
    const ctx = sheet();
    const target = { dataset: { connectionKey: 'c1' } };

    await onDeleteConnection.call(ctx, {}, target);

    const [changes] = ctx.actor.update.mock.calls[0];
    expect(Object.keys(changes)).toEqual(['system.connections.c1']);
    expect(changes['system.connections.c1']).toBeInstanceOf(ForcedDeletionStub);
  });

  it('reads the key from the closest connection row', async () => {
    const ctx = sheet();
    const target = {
      dataset: {},
      closest: (selector) =>
        selector === '[data-connection-key]'
          ? { dataset: { connectionKey: 'c2' } }
          : null,
    };

    await onDeleteConnection.call(ctx, {}, target);

    expect(Object.keys(ctx.actor.update.mock.calls[0][0])).toEqual([
      'system.connections.c2',
    ]);
  });

  it('does nothing without a connection key', async () => {
    const ctx = sheet();
    const target = { dataset: {}, closest: () => null };

    await onDeleteConnection.call(ctx, {}, target);

    expect(ctx.actor.update).not.toHaveBeenCalled();
  });
});
