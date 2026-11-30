// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

await vi.hoisted(async () => {
  const { installApplicationV2Stub } = await import(
    '../../../helpers/application-v2.js'
  );
  installApplicationV2Stub();
});

import { applicationInstances as dialogs } from '../../../helpers/application-v2.js';
import { readTemplate } from '../../../helpers/templates.js';
import { CritterCreationDialog } from '@domains/summoned-entity/dialogs/critter-creation-dialog.js';

const SPIRIT = {
  category: 'Spirits',
  forceBased: true,
  actorType: 'spirit',
  attributes: {
    body: { value: 0, formula: 'F+1' },
    agility: { value: 0, formula: 'F-1' },
    willpower: { value: 4, formula: '' },
  },
  powers: [],
};

const BEAST = {
  category: 'Mundane Critters',
  forceBased: false,
  actorType: 'critter',
  attributes: { body: { value: 5, formula: '' } },
  powers: [],
};

/**
 * @param {object} context
 * @param {string} key
 * @returns {number}
 */
const previewValue = (context, key) =>
  context.preview.find((p) => p.label === `sr4.stats.${key}`).value;

/**
 * @param {CritterCreationDialog} dialog
 * @returns {HTMLInputElement}
 */
function renderForceInput(dialog) {
  dialog.element = document.createElement('form');
  dialog.element.innerHTML = '<input name="force" type="number">';
  dialog._onRender({}, {});
  return dialog.element.querySelector('[name="force"]');
}

beforeEach(() => {
  dialogs.length = 0;
  globalThis.Actor = { create: vi.fn() };
});

afterEach(() => {
  delete globalThis.Actor;
});

describe('CritterCreationDialog.createFromTemplate', () => {
  it('creates a critter without force directly', async () => {
    await CritterCreationDialog.createFromTemplate(BEAST, 'Test Beast');

    const [data, options] = Actor.create.mock.calls[0];
    expect(options).toEqual({ renderSheet: true });
    expect(data.name).toBe('Test Beast');
    expect(data.system.sheetStats.BODY).toBe(5);
    expect(dialogs).toHaveLength(0);
  });

  it('creates a watcher with force 1 directly', async () => {
    await CritterCreationDialog.createFromTemplate(SPIRIT, 'Watcher Test');

    const [data] = Actor.create.mock.calls[0];
    expect(data.system.force).toBe(1);
    expect(data.system.sheetStats.BODY).toBe(2);
    expect(dialogs).toHaveLength(0);
  });

  it('asks for the force of other force-based critters', async () => {
    await CritterCreationDialog.createFromTemplate(SPIRIT, 'Test Spirit');

    expect(Actor.create).not.toHaveBeenCalled();
    expect(dialogs).toHaveLength(1);
    expect(dialogs[0].render).toHaveBeenCalledWith(true);
  });
});

describe('CritterCreationDialog', () => {
  it('previews the attributes at force 3', async () => {
    const context = await new CritterCreationDialog(
      SPIRIT,
      'Test Spirit'
    )._prepareContext();

    expect(context).toMatchObject({
      name: 'Test Spirit',
      category: 'Spirits',
      forceBased: true,
      force: 3,
      isWatcher: false,
    });
    expect(previewValue(context, 'BODY')).toBe(4);
    expect(previewValue(context, 'AGILITY')).toBe(2);
    expect(previewValue(context, 'WILLPOWER')).toBe(4);
    expect(previewValue(context, 'LOGIC')).toBe(0);
    expect(context.preview.map((p) => p.label)).not.toContain(
      'sr4.stats.ESSENCE'
    );
    expect(context.preview.map((p) => p.label)).not.toContain(
      'sr4.stats.INITIATIVE'
    );
  });

  it.each([
    {
      label: 'starts watchers at force 1',
      name: 'watcher spirit',
      expected: { force: 1, isWatcher: true },
    },
    {
      label: 'only treats names starting with Watcher as watchers',
      name: 'Test Watcher',
      expected: { force: 3, isWatcher: false },
    },
  ])('$label', async ({ name, expected }) => {
    const context = await new CritterCreationDialog(
      SPIRIT,
      name
    )._prepareContext();

    expect(context).toMatchObject(expected);
  });

  it('previews zeros for a template without attributes', async () => {
    const context = await new CritterCreationDialog(
      { category: 'Spirits', forceBased: true },
      'Test Spirit'
    )._prepareContext();

    expect(context.preview.every((p) => p.value === 0)).toBe(true);
  });

  it('re-renders with the typed force, at least 1', async () => {
    const dialog = new CritterCreationDialog(SPIRIT, 'Test Spirit');
    const input = renderForceInput(dialog);

    input.value = '6';
    input.dispatchEvent(new Event('input'));
    expect((await dialog._prepareContext()).force).toBe(6);
    expect(dialog.render).toHaveBeenCalledOnce();

    input.value = '-2';
    input.dispatchEvent(new Event('input'));
    expect((await dialog._prepareContext()).force).toBe(1);

    input.value = '';
    input.dispatchEvent(new Event('input'));
    expect((await dialog._prepareContext()).force).toBe(1);
  });

  it('lets the base application render, also without force input', () => {
    const dialog = new CritterCreationDialog(BEAST, 'Test Beast');
    const context = { force: 3 };
    const options = { force: true };
    dialog.element = document.createElement('form');

    dialog._onRender(context, options);

    expect(dialog.baseRenderCalls).toEqual([[context, options]]);
    expect(dialog.render).not.toHaveBeenCalled();
  });

  it('listens to the force input of its template', async () => {
    expect(
      await readTemplate(
        'domains/summoned-entity/dialogs/critter-creation-dialog.hbs'
      )
    ).toMatch(/<input[^>]*name="force"/);
  });

  it('creates the critter with the chosen force and closes', async () => {
    const dialog = new CritterCreationDialog(SPIRIT, 'Test Spirit');
    const input = renderForceInput(dialog);
    input.value = '5';
    input.dispatchEvent(new Event('input'));

    await CritterCreationDialog.DEFAULT_OPTIONS.actions.create.call(dialog);

    const [data, options] = Actor.create.mock.calls[0];
    expect(options).toEqual({ renderSheet: true });
    expect(data.system.force).toBe(5);
    expect(data.system.sheetStats.BODY).toBe(6);
    expect(dialog.close).toHaveBeenCalledOnce();
  });
});
