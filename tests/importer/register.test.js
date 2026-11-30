// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const importerInstances = [];

vi.mock('@sheets/importer/character-importer-app.js', () => ({
  CharacterImporterApp: class {
    constructor(options) {
      this.options = options;
      this.render = vi.fn();
      importerInstances.push(this);
    }
  },
}));

import { registerImporterUi } from '@sheets/importer/register.js';

describe('registerImporterUi', () => {
  /** @type {Map<string, Function>} */
  let handlers;

  beforeEach(() => {
    handlers = new Map();
    globalThis.Hooks = { on: vi.fn((name, fn) => handlers.set(name, fn)) };
    importerInstances.length = 0;
  });

  afterEach(() => {
    delete globalThis.Hooks;
  });

  /**
   * @returns {HTMLElement}
   */
  function header() {
    const el = document.createElement('header');
    el.innerHTML = '<button class="header-control"></button>';
    return el;
  }

  it('prepends the update button synchronously so it is in the frame before it shows', () => {
    registerImporterUi();
    const el = header();

    handlers.get('sr4.renderCharacterSheetHeader')({ actor: {} }, el);

    const button = el.firstElementChild;
    expect(button.classList).toContain('import-update-button');
    expect(button.dataset.tooltip).toBe('sr4.characterImporter.updateTooltip');
    expect(button.querySelector('i.fas.fa-file-import')).not.toBeNull();
  });

  it('opens the character importer for the sheet actor on click', () => {
    registerImporterUi();
    const actor = { name: 'Runner' };
    const el = header();

    handlers.get('sr4.renderCharacterSheetHeader')({ actor }, el);
    el.querySelector('.import-update-button').click();

    expect(importerInstances).toHaveLength(1);
    expect(importerInstances[0].options).toEqual({ actor });
    expect(importerInstances[0].render).toHaveBeenCalledWith(true);
  });
});
