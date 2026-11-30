import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const { registerImporterUi } = vi.hoisted(() => ({
  registerImporterUi: vi.fn(),
}));

vi.mock('@sheets/importer/register.js', () => ({ registerImporterUi }));

import { ImporterUiHook } from '../../src/hooks/importer-ui-hook.js';

describe('ImporterUiHook', () => {
  /** @type {Function | undefined} */
  let init;

  beforeEach(() => {
    init = undefined;
    registerImporterUi.mockClear();
    globalThis.Hooks = {
      once: vi.fn((event, callback) => {
        if (event === 'init') init = callback;
      }),
    };
  });

  afterEach(() => {
    delete globalThis.Hooks;
    delete globalThis.game.modules;
  });

  it('waits for init before registering the importer UI', () => {
    new ImporterUiHook();
    expect(registerImporterUi).not.toHaveBeenCalled();
    expect(init).toBeTypeOf('function');
  });

  it('registers the importer UI when the import module is not active', () => {
    globalThis.game.modules = new Map();
    new ImporterUiHook();
    init();
    expect(registerImporterUi).toHaveBeenCalledOnce();
  });

  it('leaves the importer UI to the import module when it is active', () => {
    globalThis.game.modules = new Map([
      ['sr4-chummer-import', { active: true }],
    ]);
    new ImporterUiHook();
    init();
    expect(registerImporterUi).not.toHaveBeenCalled();
  });
});
