import { describe, it, expect, afterEach } from 'vitest';
import {
  IMPORTER_MODULE_ID,
  isImporterModuleActive,
} from '../../src/utils/game/importer-module.js';

describe('isImporterModuleActive', () => {
  afterEach(() => {
    delete globalThis.game.modules;
  });

  it('names the Chummer import module', () => {
    expect(IMPORTER_MODULE_ID).toBe('sr4-chummer-import');
  });

  it('is true when the module is active', () => {
    globalThis.game.modules = new Map([[IMPORTER_MODULE_ID, { active: true }]]);
    expect(isImporterModuleActive()).toBe(true);
  });

  it('is false when the module is installed but inactive', () => {
    globalThis.game.modules = new Map([
      [IMPORTER_MODULE_ID, { active: false }],
    ]);
    expect(isImporterModuleActive()).toBe(false);
  });

  it('is false when the module is not installed', () => {
    globalThis.game.modules = new Map([['other-module', { active: true }]]);
    expect(isImporterModuleActive()).toBe(false);
  });

  it('is false before Foundry provides the module list', () => {
    expect(isImporterModuleActive()).toBe(false);
  });
});
