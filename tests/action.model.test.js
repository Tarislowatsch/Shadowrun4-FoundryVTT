import { describe, it, expect } from 'vitest';
import {
  ActionType,
  SR4ActionData,
} from '../src/models/actions/actions.model.js';

describe('SR4ActionData', () => {
  it('defaults the action type to an ActionType key', () => {
    const { initial } = SR4ActionData.defineSchema().actionType;

    expect(initial).toBe('SIMPLE');
    expect(ActionType).toHaveProperty(initial);
  });

  it('turns a legacy lowercase action type into its enum key', () => {
    expect(SR4ActionData.migrateData({ actionType: 'complex' })).toMatchObject({
      actionType: 'COMPLEX',
    });
  });
});
