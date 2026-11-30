// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

await vi.hoisted(async () => {
  const { installApplicationV2Stub } = await import(
    '../../helpers/application-v2.js'
  );
  installApplicationV2Stub();
  globalThis.foundry.applications.api.DocumentSheetV2 = class {};
});

vi.mock('@sheets/characters/sr4-base-actor-sheet.js', () => ({
  default: class {
    static DEFAULT_OPTIONS = {};
    static PARTS = {};
    async _renderFrame() {
      return this.frame;
    }
  },
}));

import SR4CharacterSheet from '@sheets/characters/character-sheet.js';

/**
 * @param {string} html
 * @returns {HTMLElement}
 */
function frameWith(html) {
  const frame = document.createElement('div');
  frame.innerHTML = html;
  return frame;
}

describe('SR4CharacterSheet header hook', () => {
  beforeEach(() => {
    globalThis.Hooks = { callAll: vi.fn() };
  });

  afterEach(() => {
    delete globalThis.Hooks;
  });

  it('calls sr4.renderCharacterSheetHeader with the sheet and the window header', async () => {
    const sheet = Object.create(SR4CharacterSheet.prototype);
    sheet.frame = frameWith(
      '<header class="window-header"><div><button class="header-control"></button></div></header>'
    );

    const frame = await sheet._renderFrame({});

    expect(frame).toBe(sheet.frame);
    expect(Hooks.callAll).toHaveBeenCalledWith(
      'sr4.renderCharacterSheetHeader',
      sheet,
      frame.querySelector('.window-header')
    );
  });

  it('skips the hook when the frame has no window header', async () => {
    const sheet = Object.create(SR4CharacterSheet.prototype);
    sheet.frame = frameWith(
      '<section><button class="header-control"></button></section>'
    );

    await sheet._renderFrame({});

    expect(Hooks.callAll).not.toHaveBeenCalled();
  });
});
