// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('@sheets/importer/character-importer-app.js', () => ({
  CharacterImporterApp: class {
    render = vi.fn();
  },
}));
vi.mock('@sheets/importer/importer-app.js', () => ({
  XmlImporterApp: class {
    render = vi.fn();
  },
}));
vi.mock('@domains/translation/dialogs/translate-pack-dialog.js', () => ({
  openTranslatePackDialog: vi.fn(),
}));
vi.mock('@utils/compendium-purge.js', () => ({
  purgeWorldCompendia: vi.fn(),
}));

import { ActorDirectoryHook } from '../../src/hooks/actor-directory-hook.js';
import { CompendiumDirectoryHook } from '../../src/hooks/compendium-directory-hook.js';

/** @type {Map<string, Function>} */
let handlers;

/**
 * @returns {HTMLElement}
 */
function directory() {
  const root = document.createElement('section');
  root.innerHTML = '<header class="directory-header"></header>';
  return root;
}

/**
 * @param {boolean} active
 * @returns {void}
 */
function setImportModule(active) {
  globalThis.game.modules = new Map([['sr4-chummer-import', { active }]]);
}

beforeEach(() => {
  handlers = new Map();
  globalThis.Hooks = { on: vi.fn((name, fn) => handlers.set(name, fn)) };
  globalThis.game.user = { isGM: true };
});

afterEach(() => {
  delete globalThis.Hooks;
  delete globalThis.game.modules;
  delete globalThis.game.user;
});

describe('ActorDirectoryHook', () => {
  it('adds the character import button without the import module', () => {
    setImportModule(false);
    new ActorDirectoryHook();
    const root = directory();
    handlers.get('renderActorDirectory')({}, root);
    expect(root.querySelector('[data-sr4-character-import]')).not.toBeNull();
  });

  it('leaves the character import button to an active import module', () => {
    setImportModule(true);
    new ActorDirectoryHook();
    const root = directory();
    handlers.get('renderActorDirectory')({}, root);
    expect(root.querySelector('[data-sr4-character-import]')).toBeNull();
  });
});

describe('CompendiumDirectoryHook', () => {
  it('adds the XML import button without the import module', () => {
    setImportModule(false);
    new CompendiumDirectoryHook();
    const root = directory();
    handlers.get('renderCompendiumDirectory')({}, root);
    expect(root.querySelector('[data-sr4-xml-import]')).not.toBeNull();
  });

  it('keeps translate and purge but drops the XML import button for an active import module', () => {
    setImportModule(true);
    new CompendiumDirectoryHook();
    const root = directory();
    handlers.get('renderCompendiumDirectory')({}, root);
    expect(root.querySelector('[data-sr4-xml-import]')).toBeNull();
    expect(root.querySelector('[data-sr4-translate-pack]')).not.toBeNull();
    expect(root.querySelector('[data-sr4-purge-packs]')).not.toBeNull();
  });

  it('adds translate and purge only once when the import module is active', () => {
    setImportModule(true);
    new CompendiumDirectoryHook();
    const root = directory();
    handlers.get('renderCompendiumDirectory')({}, root);
    handlers.get('renderCompendiumDirectory')({}, root);
    expect(root.querySelectorAll('[data-sr4-translate-pack]')).toHaveLength(1);
  });
});
