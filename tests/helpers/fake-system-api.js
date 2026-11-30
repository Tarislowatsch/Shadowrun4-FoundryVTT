import { beforeEach, afterEach } from 'vitest';
import { createSystemApiMock } from '../../docs/system-api-mock.js';

/**
 * @param {() => Record<string, any>} [stubs]
 * @returns {{ current: Readonly<Record<string, any>> | null }}
 */
export function useFakeSystemApi(stubs = () => ({})) {
  let previous;
  const handle = { current: null };
  beforeEach(() => {
    previous = globalThis.game.system;
    handle.current = createSystemApiMock(stubs());
    globalThis.game.system = { ...previous, api: handle.current };
  });
  afterEach(() => {
    globalThis.game.system = previous;
  });
  return handle;
}
