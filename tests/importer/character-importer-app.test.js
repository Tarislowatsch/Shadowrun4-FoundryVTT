// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { deferred } from '../helpers/deferred.js';
import { readTemplate } from '../helpers/templates.js';
import { useFakeSystemApi } from '../helpers/fake-system-api.js';

await vi.hoisted(async () => {
  const { installApplicationV2Stub } = await import(
    '../helpers/application-v2.js'
  );
  installApplicationV2Stub();
});

vi.mock('@sheets/importer/import-report-message.js', () => ({
  whisperImportReport: vi.fn(),
}));

vi.mock('@importer/character/parse-character.js', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, extractCharacter: vi.fn(actual.extractCharacter) };
});

import { extractCharacter } from '@importer/character/parse-character.js';
import { buildImportCharacter } from '@importer/character/build-character.js';
import { whisperImportReport } from '@sheets/importer/import-report-message.js';
import { CharacterImporterApp } from '@sheets/importer/character-importer-app.js';

const api = useFakeSystemApi(() => ({
  import: {
    createActor: vi.fn(async (source) => ({
      actor: { name: source.name },
      problems: [],
    })),
    syncActor: vi.fn(async (actor) => ({
      actor,
      problems: [],
      cancelled: false,
    })),
  },
  ui: { setButtonBusy: vi.fn() },
}));

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

/**
 * @returns {Array<{ kind: string, entries: Array<{ name: string, message: string }> }>}
 */
function reportedGroups() {
  const call = whisperImportReport.mock.calls.at(-1);
  return call ? call[1].groups() : [];
}

/**
 * @param {string} kind
 * @param {Array<[string, string?]>} entries
 * @returns {{ kind: string, entries: Array<{ name: string, message: string }> }}
 */
const group = (kind, entries) => ({
  kind,
  entries: entries.map(([name, message = '']) => ({ name, message })),
});

const CHARACTER = {
  name: 'Test Runner',
  metatype: 'Test Metatype',
  background: 'Imported bio',
  gamenotes: 'Imported notes',
  attributes: { BOD: '3', AGI: '4' },
  physicalcmfilled: '2',
};

/**
 * @param {object} [overrides]
 * @returns {object}
 */
const parsedCharacter = (overrides = {}) => ({
  character: CHARACTER,
  items: {
    weapon: [{ name: 'Test Pistol', type: 'Ranged', guid: 'pistol-guid' }],
  },
  skills: [{ name: 'Pistols', rating: '4', knowledge: 'False' }],
  spirits: [],
  vehicles: [],
  ...overrides,
});

/**
 * @param {CharacterImporterApp} app
 * @param {{ name: string, text: () => Promise<string> } | undefined} file
 * @returns {Promise<void>}
 */
async function chooseFile(app, file) {
  app.element = document.createElement('form');
  app.element.innerHTML = '<input type="file" data-file>';
  app._onRender({}, {});
  const input = app.element.querySelector('[data-file]');
  Object.defineProperty(input, 'files', { value: file ? [file] : [] });
  input.dispatchEvent(new Event('change'));
  await flush();
}

/**
 * @param {CharacterImporterApp} app
 * @param {object} parsed
 * @returns {Promise<void>}
 */
async function loadParsed(app, parsed) {
  extractCharacter.mockReturnValueOnce(parsed);
  await chooseFile(app, { name: 'runner.chum', text: async () => '' });
}

/**
 * @param {CharacterImporterApp} app
 * @param {object} [button]
 * @returns {Promise<void>}
 */
const clickImport = (app, button = {}) =>
  CharacterImporterApp.DEFAULT_OPTIONS.actions.import.call(app, {}, button);

/**
 * @param {object} [parsed]
 * @param {object} [options]
 * @returns {Promise<CharacterImporterApp>}
 */
async function importLoaded(parsed = parsedCharacter(), options = {}) {
  const app = new CharacterImporterApp(options);
  await loadParsed(app, parsed);
  await clickImport(app);
  return app;
}

beforeEach(() => {
  vi.clearAllMocks();
  globalThis.ui = {
    notifications: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
  };
});

afterEach(() => {
  vi.restoreAllMocks();
  delete globalThis.ui;
});

describe('CharacterImporterApp context', () => {
  it('asks for a file when nothing is loaded', async () => {
    const app = new CharacterImporterApp();

    expect(app.title).toBe('base-title');
    expect(await app._prepareContext()).toEqual({
      hasData: false,
      hint: 'sr4.characterImporter.hint',
      importLabel: 'sr4.characterImporter.import',
    });
  });

  it('names the target actor in update mode', async () => {
    const app = new CharacterImporterApp({ actor: { name: 'Test Runner' } });

    expect(app.title).toBe('sr4.characterImporter.updateTitle');
    expect(await app._prepareContext()).toEqual({
      hasData: false,
      hint: 'sr4.characterImporter.updateHint:{"name":"Test Runner"}',
      importLabel: 'sr4.characterImporter.updateButton',
    });
  });

  it('summarizes the loaded character', async () => {
    const app = new CharacterImporterApp();
    await loadParsed(app, {
      character: { ...CHARACTER, mugshotbase64: '\n  AAAA\n' },
      items: { gear: [{}, {}], weapon: [{}] },
      skills: [{}, {}, {}, {}],
    });

    expect(await app._prepareContext()).toEqual({
      hasData: true,
      hint: 'sr4.characterImporter.hint',
      importLabel: 'sr4.characterImporter.import',
      name: 'Test Runner',
      metatype: 'Test Metatype',
      attributes: [
        { key: 'BOD', value: '3' },
        { key: 'AGI', value: '4' },
      ],
      itemCount: 3,
      skillCount: 4,
      portrait: 'data:image/jpeg;base64,AAAA',
    });
  });

  it('tolerates a character without attributes, items, skills or portrait', async () => {
    const app = new CharacterImporterApp();
    await loadParsed(app, {
      character: { name: 'Test Runner', mugshotbase64: '  ' },
    });

    expect(await app._prepareContext()).toMatchObject({
      hasData: true,
      attributes: [],
      itemCount: 0,
      skillCount: 0,
      portrait: null,
    });
  });
});

describe('CharacterImporterApp file selection', () => {
  it('parses the chosen file and re-renders', async () => {
    const app = new CharacterImporterApp();
    await chooseFile(app, {
      name: 'runner.chum',
      text: async () =>
        '<character><name>Test Runner</name><metatype>Test Metatype</metatype></character>',
    });

    expect(app.render).toHaveBeenCalledOnce();
    expect(await app._prepareContext()).toMatchObject({
      hasData: true,
      name: 'Test Runner',
      metatype: 'Test Metatype',
      portrait: null,
    });
  });

  it('ignores an empty selection', async () => {
    const app = new CharacterImporterApp();
    await chooseFile(app, undefined);

    expect(app.render).not.toHaveBeenCalled();
  });

  it('reports an unreadable file and drops the previous character', async () => {
    const app = new CharacterImporterApp();
    await loadParsed(app, parsedCharacter());

    await chooseFile(app, {
      name: 'broken.chum',
      text: async () => '<chummer/>',
    });

    expect(ui.notifications.error).toHaveBeenCalledWith(
      expect.stringMatching(
        /^sr4\.characterImporter\.parseError:.*"file":"broken\.chum"/
      )
    );
    expect(app.render).toHaveBeenCalledTimes(2);
    expect((await app._prepareContext()).hasData).toBe(false);
  });

  it('lets the base application render first', async () => {
    const app = new CharacterImporterApp();
    const context = { hasData: false };
    const options = { force: true };
    app.element = document.createElement('form');

    app._onRender(context, options);

    expect(app.baseRenderCalls).toEqual([[context, options]]);
  });

  it('listens to the file input of its template', async () => {
    expect(
      await readTemplate('sheets/importer/character-importer.hbs')
    ).toMatch(/<input[^>]*type="file"[^>]*data-file[\s/>]/);
  });
});

describe('CharacterImporterApp import', () => {
  it('does nothing before a file is loaded', async () => {
    await clickImport(new CharacterImporterApp());

    expect(api.current.import.createActor).not.toHaveBeenCalled();
    expect(api.current.ui.setButtonBusy).not.toHaveBeenCalled();
  });

  it('creates the actor from the import format and renders its sheet', async () => {
    const parsed = parsedCharacter();
    const app = new CharacterImporterApp();
    await loadParsed(app, parsed);
    const button = {};

    await clickImport(app, button);

    expect(api.current.import.createActor).toHaveBeenCalledWith(
      buildImportCharacter(parsed),
      { module: 'shadowrun4e', renderSheet: true }
    );
    expect(api.current.import.syncActor).not.toHaveBeenCalled();
    expect(ui.notifications.info).toHaveBeenCalledWith(
      'sr4.characterImporter.success:{"name":"Test Runner"}'
    );
    expect(app.close).toHaveBeenCalledOnce();
    expect(api.current.ui.setButtonBusy.mock.calls).toEqual([
      [button, true],
      [button, false],
    ]);
  });

  it('ignores a second click while importing', async () => {
    const gate = deferred();
    api.current.import.createActor.mockImplementationOnce(async () => {
      await gate.promise;
      return { actor: { name: 'Test Runner' }, problems: [] };
    });
    const app = new CharacterImporterApp();
    await loadParsed(app, parsedCharacter());
    const button = {};

    const first = clickImport(app, button);
    await clickImport(app, button);
    gate.resolve();
    await first;

    expect(api.current.import.createActor).toHaveBeenCalledOnce();
    expect(api.current.ui.setButtonBusy.mock.calls).toEqual([
      [button, true],
      [button, false],
    ]);
  });

  it('whispers the report and reports plain success without problems', async () => {
    await importLoaded();

    expect(whisperImportReport).toHaveBeenCalledOnce();
    expect(whisperImportReport.mock.calls[0][0]).toBe('Test Runner');
    expect(reportedGroups()).toEqual([]);
    expect(ui.notifications.info).toHaveBeenCalledWith(
      'sr4.characterImporter.success:{"name":"Test Runner"}'
    );
  });

  it('still finishes when the report cannot be posted to the chat', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    whisperImportReport.mockRejectedValueOnce(new Error('chat offline'));

    const app = await importLoaded();

    expect(console.error).toHaveBeenCalledWith(new Error('chat offline'));
    expect(ui.notifications.info).toHaveBeenCalledOnce();
    expect(app.close).toHaveBeenCalledOnce();
  });

  it.each([
    [new Error('invalid data'), 'invalid data'],
    [{ message: 'plain rejection' }, 'plain rejection'],
    ['no actors', 'no actors'],
  ])(
    'reports the failed creation %j and allows another attempt',
    async (rejection, text) => {
      api.current.import.createActor.mockRejectedValueOnce(rejection);
      const app = new CharacterImporterApp();
      await loadParsed(app, parsedCharacter());
      const button = {};

      await clickImport(app, button);

      expect(ui.notifications.error).toHaveBeenCalledWith(
        `sr4.characterImporter.createError:${JSON.stringify({ error: text })}`
      );
      expect(app.close).not.toHaveBeenCalled();
      expect(api.current.ui.setButtonBusy).toHaveBeenLastCalledWith(
        button,
        false
      );

      await clickImport(app, button);

      expect(api.current.import.createActor).toHaveBeenCalledTimes(2);
      expect(app.close).toHaveBeenCalledOnce();
    }
  );

  it('stops silently when Foundry vetoes the creation', async () => {
    api.current.import.createActor.mockResolvedValueOnce({
      actor: null,
      problems: [],
    });

    const app = await importLoaded();

    expect(whisperImportReport).not.toHaveBeenCalled();
    expect(ui.notifications.info).not.toHaveBeenCalled();
    expect(app.close).not.toHaveBeenCalled();
  });

  it.each([
    [
      'an invalid item',
      { kind: 'invalidItem', name: 'Testauge', key: 'g-eye' },
      group('invalidItem', [['Testauge']]),
    ],
    [
      'the labelled option of a skipped implant',
      {
        kind: 'invalidItem',
        name: 'Testoptik',
        key: 'g-optic',
        label: 'Testauge: Testoptik',
        parentSkipped: true,
      },
      group('invalidItem', [
        [
          'sr4.characterImporter.invalidItemParentSkipped:{"item":"Testauge: Testoptik"}',
        ],
      ]),
    ],
    [
      'a labelled vehicle mod',
      {
        kind: 'invalidItem',
        name: 'Testdefekt',
        label: 'Test Drone: Testdefekt',
      },
      group('invalidItem', [['Test Drone: Testdefekt']]),
    ],
    [
      'mods that could not be linked',
      { kind: 'linkFailed', link: 'mods', message: 'locked' },
      group('linkFailed', [
        ['sr4.characterImporter.report.modsNotLinked', 'locked'],
      ]),
    ],
    [
      'ammunition that could not be loaded',
      { kind: 'linkFailed', link: 'ammo', message: 'no clip' },
      group('linkFailed', [
        ['sr4.characterImporter.report.ammoNotLinked', 'no clip'],
      ]),
    ],
    [
      'a failed sync step',
      { kind: 'syncFailed', step: 'create', message: 'locked' },
      group('syncFailed', [
        ['sr4.characterImporter.report.syncStep.create', 'locked'],
      ]),
    ],
    [
      'a spirit whose type changed',
      {
        kind: 'critterTypeChanged',
        name: 'Test Spirit',
        from: 'Testfeuer',
        to: 'Testluft',
      },
      group('critterTypeChanged', [['Test Spirit', 'Testfeuer → Testluft']]),
    ],
    [
      'a linked actor that could not be created',
      { kind: 'linkedActorFailed', name: 'Test Drone', message: 'no vehicles' },
      group('linkedActorFailed', [['Test Drone', 'no vehicles']]),
    ],
  ])('reports %s and still claims success', async (_label, problem, groups) => {
    api.current.import.createActor.mockResolvedValueOnce({
      actor: { name: 'Test Runner' },
      problems: [problem],
    });

    const app = await importLoaded();

    expect(reportedGroups()).toEqual([groups]);
    expect(ui.notifications.warn).not.toHaveBeenCalled();
    expect(ui.notifications.info).toHaveBeenCalledWith(
      'sr4.characterImporter.success:{"name":"Test Runner"} sr4.characterImporter.problemsInChat:{"count":1}'
    );
    expect(app.close).toHaveBeenCalledOnce();
  });

  it('reports problems in the order the system returns them', async () => {
    api.current.import.createActor.mockResolvedValueOnce({
      actor: { name: 'Test Runner' },
      problems: [
        { kind: 'linkedActorFailed', name: 'Test Spirit', message: 'a' },
        { kind: 'linkedActorFailed', name: 'Test Drone', message: 'b' },
      ],
    });

    await importLoaded();

    expect(reportedGroups()).toEqual([
      group('linkedActorFailed', [
        ['Test Spirit', 'a'],
        ['Test Drone', 'b'],
      ]),
    ]);
  });

  it('warns about a failed linked actor step without claiming success', async () => {
    api.current.import.createActor.mockResolvedValueOnce({
      actor: { name: 'Test Runner' },
      problems: [
        { kind: 'invalidItem', name: 'Testdefekt' },
        { kind: 'linkedStepFailed', message: 'delete failed' },
      ],
    });

    const app = await importLoaded();

    expect(reportedGroups()).toEqual([
      group('invalidItem', [['Testdefekt']]),
      group('linkedStepFailed', [['', 'delete failed']]),
    ]);
    expect(ui.notifications.warn).toHaveBeenCalledWith(
      'sr4.characterImporter.incomplete:{"name":"Test Runner"}'
    );
    expect(ui.notifications.info).not.toHaveBeenCalled();
    expect(app.close).toHaveBeenCalledOnce();
  });
});

describe('CharacterImporterApp re-import', () => {
  const actor = { name: 'Test Runner' };

  it('syncs the actor with the import format', async () => {
    const parsed = parsedCharacter();

    const app = await importLoaded(parsed, { actor });

    expect(api.current.import.syncActor).toHaveBeenCalledWith(
      actor,
      buildImportCharacter(parsed),
      { module: 'shadowrun4e' }
    );
    expect(api.current.import.createActor).not.toHaveBeenCalled();
    expect(ui.notifications.info).toHaveBeenCalledWith(
      'sr4.characterImporter.updateSuccess:{"name":"Test Runner"}'
    );
    expect(app.close).toHaveBeenCalledOnce();
  });

  it('stops silently when the user cancels a dialog', async () => {
    api.current.import.syncActor.mockResolvedValueOnce({
      actor,
      problems: [],
      cancelled: true,
    });

    const app = await importLoaded(parsedCharacter(), { actor });

    expect(whisperImportReport).not.toHaveBeenCalled();
    expect(ui.notifications.info).not.toHaveBeenCalled();
    expect(ui.notifications.error).not.toHaveBeenCalled();
    expect(app.close).not.toHaveBeenCalled();
  });

  it('reports a failed update and keeps the window open', async () => {
    api.current.import.syncActor.mockRejectedValueOnce(
      new Error('invalid data')
    );

    const app = await importLoaded(parsedCharacter(), { actor });

    expect(ui.notifications.error).toHaveBeenCalledWith(
      'sr4.characterImporter.updateError:{"error":"invalid data"}'
    );
    expect(app.close).not.toHaveBeenCalled();
    expect(api.current.ui.setButtonBusy).toHaveBeenLastCalledWith({}, false);
  });

  it('reports the problems of the update', async () => {
    api.current.import.syncActor.mockResolvedValueOnce({
      actor,
      problems: [{ kind: 'syncFailed', step: 'delete', message: 'locked' }],
      cancelled: false,
    });

    await importLoaded(parsedCharacter(), { actor });

    expect(reportedGroups()).toEqual([
      group('syncFailed', [
        ['sr4.characterImporter.report.syncStep.delete', 'locked'],
      ]),
    ]);
    expect(ui.notifications.info).toHaveBeenCalledWith(
      'sr4.characterImporter.updateSuccess:{"name":"Test Runner"} sr4.characterImporter.problemsInChat:{"count":1}'
    );
  });
});
