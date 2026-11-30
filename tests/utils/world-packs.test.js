import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  migratableWorldPacks,
  warnAboutLockedWorldPacks,
} from '../../src/utils/game/world-packs.js';

/**
 * @param {string} collection
 * @param {object} [overrides]
 * @returns {object}
 */
function makePack(collection, overrides = {}) {
  return {
    collection,
    locked: false,
    metadata: { packageType: 'world', type: 'Item' },
    ...overrides,
  };
}

let warn;

beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  game.packs = [
    makePack('world.items'),
    makePack('world.npcs', {
      metadata: { packageType: 'world', type: 'Actor' },
    }),
    makePack('world.locked', { locked: true }),
    makePack('world.scenes', {
      metadata: { packageType: 'world', type: 'Scene' },
    }),
    makePack('shadowrun4e.skills', {
      metadata: { packageType: 'system', type: 'Item' },
    }),
  ];
});

afterEach(() => {
  warn.mockRestore();
  delete game.packs;
});

describe('migratableWorldPacks', () => {
  it('returns unlocked world packs of actors and items, without warning', () => {
    expect(migratableWorldPacks().map((pack) => pack.collection)).toEqual([
      'world.items',
      'world.npcs',
    ]);
    expect(warn).not.toHaveBeenCalled();
  });
});

describe('warnAboutLockedWorldPacks', () => {
  it('names each locked world pack once', () => {
    warnAboutLockedWorldPacks();

    expect(warn).toHaveBeenCalledOnce();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('world.locked'));
  });
});
