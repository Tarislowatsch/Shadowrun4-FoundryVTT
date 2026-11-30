import { beforeEach, afterEach } from 'vitest';
import { buildSystemApi } from '@api/system-api.js';

/**
 * @returns {void}
 */
export function useSystemApi() {
  let previous;
  beforeEach(() => {
    previous = globalThis.game.system;
    globalThis.game.system = { ...previous, api: buildSystemApi() };
  });
  afterEach(() => {
    globalThis.game.system = previous;
  });
}
