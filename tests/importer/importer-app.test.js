// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { deferred } from '../helpers/deferred.js';
import { readTemplate } from '../helpers/templates.js';

await vi.hoisted(async () => {
  const { installApplicationV2Stub } = await import(
    '../helpers/application-v2.js'
  );
  installApplicationV2Stub();
});

import { XmlImporterApp } from '@sheets/importer/importer-app.js';
import { packCollection } from '../helpers/pack-collection.js';
import { useFakeSystemApi } from '../helpers/fake-system-api.js';

const TRANSLATION = { names: new Map([['Test Pistol', 'Testpistole']]) };
const REFERENCE_NAMES = new Map([['pistol-guid', 'Test Pistol EN']]);

/**
 * @param {object} [overrides]
 * @returns {{ created: number, updated: number, skipped: number, problems: object[], itemNames: object[] }}
 */
const result = (overrides = {}) => ({
  created: 0,
  updated: 0,
  skipped: 0,
  problems: [],
  itemNames: [],
  ...overrides,
});

const api = useFakeSystemApi(() => ({
  import: {
    importToPack: vi.fn(async (_pack, entries) =>
      result({ created: entries.length })
    ),
  },
  itemNames: { register: vi.fn(async () => {}) },
  translation: {
    parse: vi.fn(() => TRANSLATION),
    detectLanguage: vi.fn((fileName) =>
      fileName.startsWith('de.') ? 'de' : ''
    ),
    normalizeLang: vi.fn((value) =>
      String(value ?? '')
        .trim()
        .toLowerCase()
    ),
    loadReferencePack: vi.fn(async () => REFERENCE_NAMES),
    openTranslateDialog: vi.fn(async () => {}),
  },
  ui: { confirmDialog: vi.fn(async () => false) },
}));

const originalCollections = globalThis.foundry.documents.collections;

/** @type {Map<string, unknown>} */
let settings;
/** @type {object[]} */
let folders;
let nextId;

const newId = (/** @type {string} */ prefix) => `${prefix}${++nextId}`;

const settle = async () => {
  for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r, 0));
};

/**
 * @param {object} options
 * @param {string} options.name
 * @param {string} [options.label]
 * @param {string} [options.packageType]
 * @param {string} [options.type]
 * @param {object[]} [options.entries]
 * @param {string | null} [options.folderId]
 * @returns {object}
 */
function fakePack({
  name,
  label = name,
  packageType = 'world',
  type = 'Item',
  entries = [],
  folderId = null,
}) {
  const pack = {
    collection: `${packageType}.${name}`,
    metadata: { label, type, packageType },
    folder: folderId ? { id: folderId } : null,
    entries: entries.map((e) => ({ _id: newId('entry'), ...e })),
    configure: vi.fn(async ({ folder }) => {
      pack.folder = { id: folder };
    }),
    getIndex: vi.fn(async () => pack.entries.map((e) => structuredClone(e))),
  };
  return pack;
}

/**
 * @param {string} collection
 * @returns {object}
 */
const packById = (collection) => game.packs.get(collection);

/**
 * @param {string} body
 * @param {string} [fileName]
 * @returns {File}
 */
const xmlFile = (body, fileName = 'data.xml') =>
  new File([`<?xml version="1.0"?><chummer>${body}</chummer>`], fileName);

/**
 * @param {{ name: string, category?: string, source?: string, id?: string }} weapon
 * @returns {string}
 */
const weaponXml = ({ name, category = 'Heavy Pistols', source = 'TST', id }) =>
  `<weapon>${id ? `<id>${id}</id>` : ''}<name>${name}</name><category>${category}</category>` +
  `<type>Ranged</type><damage>5P</damage><source>${source}</source></weapon>`;

const WEAPONS = xmlFile(
  `<weapons>${[
    weaponXml({ name: 'Test Pistol', id: 'pistol-guid' }),
    weaponXml({ name: 'Test Pistol Two', source: 'ALT' }),
    weaponXml({ name: 'Test Rifle', category: 'Sniper Rifles' }),
  ].join('')}</weapons>`,
  'weapons.xml'
);

const QUALITIES = xmlFile(
  '<qualities><quality><name>Test Quality</name><category>Positive</category>' +
    '<source>TST</source></quality></qualities>',
  'qualities.xml'
);

/**
 * @param {object} ctx
 * @returns {string}
 */
function markup(ctx) {
  const groups = ctx.types
    .map(
      (type) =>
        `<input type="checkbox" data-type-toggle="${type.typeId}" checked>` +
        type.subcategories
          .map(
            (sub) =>
              (sub.showHeader
                ? `<input type="checkbox" data-subcat-toggle="${sub.subcategoryId}" data-type="${type.typeId}" checked>`
                : '') +
              sub.groups
                .map(
                  (g) =>
                    `<input type="checkbox" data-group="${g.id}" data-type="${g.typeId}"` +
                    (g.subcategoryId
                      ? ` data-subcat="${g.subcategoryId}"`
                      : '') +
                    (g.count ? ' checked' : ' disabled') +
                    '>'
                )
                .join('')
          )
          .join('')
    )
    .join('');
  return (
    '<input type="file" data-files multiple>' +
    '<input type="file" data-translation-file>' +
    (ctx.translationData
      ? `<input type="text" data-translation-lang value="${ctx.translationLang}">`
      : '') +
    (ctx.referencePacks.length
      ? '<select data-reference-pack><option value=""></option>' +
        ctx.referencePacks
          .map(
            (p) =>
              `<option value="${p.id}"${p.selected ? ' selected' : ''}>${p.label}</option>`
          )
          .join('') +
        '</select>'
      : '') +
    ctx.sources
      .map(
        (s) =>
          `<input type="checkbox" data-source-filter="${s.code}"${s.enabled ? ' checked' : ''}>`
      )
      .join('') +
    (ctx.hasData ? groups : '') +
    '<input type="checkbox" name="skipDuplicates" checked>' +
    '<input type="checkbox" data-update-existing>' +
    '<button type="button" data-action="import"><i class="fas fa-file-import"></i> Import</button>'
  );
}

/**
 * @returns {XmlImporterApp}
 */
function createApp() {
  const app = new XmlImporterApp();
  app.render = vi.fn(async () => {
    app.context = await app._prepareContext();
    app.element = document.createElement('form');
    app.element.innerHTML = markup(app.context);
    app._onRender(app.context, {});
    return app;
  });
  return app;
}

/**
 * @param {XmlImporterApp} app
 * @param {string} selector
 * @param {File[]} files
 * @returns {Promise<void>}
 */
async function chooseFiles(app, selector, files) {
  const input = app.element.querySelector(selector);
  Object.defineProperty(input, 'files', { value: files, configurable: true });
  input.dispatchEvent(new Event('change'));
  await settle();
}

/**
 * @param {XmlImporterApp} app
 * @param {string} selector
 * @param {string} value
 * @returns {Promise<void>}
 */
async function changeValue(app, selector, value) {
  const input = app.element.querySelector(selector);
  input.value = value;
  input.dispatchEvent(new Event('change'));
  await settle();
}

/**
 * @param {XmlImporterApp} app
 * @param {string} selector
 * @param {boolean} checked
 * @returns {void}
 */
function setChecked(app, selector, checked) {
  const input = app.element.querySelector(selector);
  input.checked = checked;
  input.dispatchEvent(new Event('change'));
}

/**
 * @param {XmlImporterApp} app
 * @returns {Promise<void>}
 */
const clickImport = (app) =>
  XmlImporterApp.DEFAULT_OPTIONS.actions.import.call(app);

/**
 * @param {XmlImporterApp} app
 * @param {string} selector
 * @returns {boolean}
 */
const isChecked = (app, selector) =>
  app.element.querySelector(selector).checked;

/**
 * @param {XmlImporterApp} app
 * @param {string} selector
 * @returns {boolean}
 */
const isIndeterminate = (app, selector) =>
  app.element.querySelector(selector).indeterminate;

/**
 * @param {string} collection
 * @returns {string[]}
 */
const importedNames = (collection) =>
  api.current.import.importToPack.mock.calls
    .filter(([pack]) => pack.collection === collection)
    .flatMap(([, entries]) => entries.map((entry) => entry.name));

/**
 * @returns {Promise<XmlImporterApp>}
 */
async function appWithWeapons() {
  const app = createApp();
  await app.render();
  await chooseFiles(app, '[data-files]', [WEAPONS]);
  return app;
}

beforeEach(() => {
  vi.clearAllMocks();
  nextId = 0;
  settings = new Map([['importerEnabledSources', []]]);
  folders = [];
  Object.assign(globalThis.game, {
    packs: packCollection([]),
    folders,
    settings: {
      get: (_namespace, key) => settings.get(key),
      set: vi.fn(async (_namespace, key, value) => {
        settings.set(key, value);
      }),
    },
  });
  globalThis.ui = {
    notifications: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
  };
  globalThis.Folder = {
    create: vi.fn(async (data) => {
      const folder = {
        id: newId('folder'),
        name: data.name,
        type: data.type,
        folder: data.folder ? { id: data.folder } : null,
      };
      folders.push(folder);
      return folder;
    }),
  };
  globalThis.foundry.documents.collections = {
    CompendiumCollection: {
      createCompendium: vi.fn(async ({ name, label }) => {
        const pack = fakePack({ name, label });
        game.packs.push(pack);
        return pack;
      }),
    },
  };
});

afterEach(() => {
  globalThis.foundry.documents.collections = originalCollections;
  delete globalThis.ui;
  delete globalThis.Folder;
});

describe('XmlImporterApp context', () => {
  it('starts empty and offers world item packs as reference', async () => {
    game.packs = packCollection([
      fakePack({ name: 'test-gear', label: 'Test Gear' }),
      fakePack({ name: 'test-npcs', type: 'Actor' }),
      fakePack({ name: 'test-core', packageType: 'system' }),
    ]);

    expect(await createApp()._prepareContext()).toEqual({
      types: [],
      hasData: false,
      sources: [],
      hasSources: false,
      translationData: false,
      translationCount: 0,
      translationLang: '',
      referencePacks: [
        { id: 'world.test-gear', label: 'Test Gear', selected: false },
      ],
    });
  });

  it('lets the base application render first', async () => {
    const app = createApp();
    const context = { hasData: false };
    const options = { force: true };
    app.element = document.createElement('form');

    app._onRender(context, options);

    expect(app.baseRenderCalls).toEqual([[context, options]]);
  });

  it('uses the same data attribute and field names as importer.hbs', async () => {
    const attributesOf = (html) =>
      new Set([
        ...[...html.matchAll(/\b(data-[a-z-]+)/g)].map((m) => m[1]),
        ...[...html.matchAll(/\bname="([^"]+)"/g)].map((m) => `name=${m[1]}`),
      ]);
    const group = {
      id: 'g',
      typeId: 't',
      subcategoryId: 't--s',
      count: 1,
    };
    const fullMarkup = markup({
      types: [
        {
          typeId: 't',
          subcategories: [
            { subcategoryId: 't--s', showHeader: true, groups: [group] },
          ],
        },
      ],
      hasData: true,
      sources: [{ code: 'TST', enabled: true }],
      translationData: true,
      translationLang: 'de',
      referencePacks: [{ id: 'world.p', label: 'P', selected: false }],
    });

    expect(attributesOf(fullMarkup)).toEqual(
      attributesOf(await readTemplate('sheets/importer/importer.hbs'))
    );
  });
});

describe('XmlImporterApp data files', () => {
  it('groups the records of all files by type, category and source', async () => {
    const app = createApp();
    await app.render();

    await chooseFiles(app, '[data-files]', [WEAPONS, QUALITIES]);

    expect(app.context.hasData).toBe(true);
    expect(app.context.hasSources).toBe(true);
    expect(app.context.sources).toEqual([
      { code: 'ALT', enabled: true },
      { code: 'TST', enabled: true },
    ]);
    expect(
      app.context.types.map((t) => [
        t.name,
        t.subcategories.map((s) => [s.name, s.groups.map((g) => g.id)]),
      ])
    ).toEqual([
      ['Qualities', [['Positive', ['tst-quality-positive']]]],
      [
        'Ranged Weapons',
        [
          [
            'Heavy Pistols',
            ['alt-weapon-heavy-pistols', 'tst-weapon-heavy-pistols'],
          ],
          ['Sniper Rifles', ['tst-weapon-sniper-rifles']],
        ],
      ],
    ]);
  });

  it('keeps the chosen files after re-rendering', async () => {
    const app = await appWithWeapons();

    const input = app.element.querySelector('[data-files]');
    expect([...input.files].map((f) => f.name)).toEqual(['weapons.xml']);
  });

  it('only enables the remembered sources that the files contain', async () => {
    settings.set('importerEnabledSources', ['ALT', 'OLD']);

    const app = await appWithWeapons();

    expect(app.context.sources).toEqual([
      { code: 'ALT', enabled: true },
      { code: 'TST', enabled: false },
    ]);
    expect(app.context.types[0].subcategories).toHaveLength(1);

    await clickImport(app);

    expect(settings.get('importerEnabledSources')).toEqual(['ALT']);
  });

  it('reports an unreadable file and still uses the others', async () => {
    const app = createApp();
    await app.render();

    await chooseFiles(app, '[data-files]', [
      new File(['<chummer><weapons>'], 'broken.xml'),
      QUALITIES,
    ]);

    expect(ui.notifications.error).toHaveBeenCalledWith(
      expect.stringMatching(/^sr4\.importer\.parseError:.*"file":"broken\.xml"/)
    );
    expect(app.context.types.map((t) => t.name)).toEqual(['Qualities']);
  });

  it('ignores an empty selection', async () => {
    const app = createApp();
    await app.render();

    await chooseFiles(app, '[data-files]', []);

    expect(app.render).toHaveBeenCalledOnce();
  });

  it('hides and shows groups through the source filter', async () => {
    const app = await appWithWeapons();

    setChecked(app, '[data-source-filter="TST"]', false);
    await settle();
    expect(app.context.sources[1]).toEqual({ code: 'TST', enabled: false });
    expect(app.context.types[0].subcategories).toHaveLength(1);

    setChecked(app, '[data-source-filter="TST"]', true);
    await settle();
    expect(app.context.types[0].subcategories).toHaveLength(2);
  });
});

describe('XmlImporterApp selection toggles', () => {
  const pistols = '[data-subcat-toggle="ranged-weapons--heavy-pistols"]';
  const weapons = '[data-type-toggle="ranged-weapons"]';

  it('selects or clears every group of a type', async () => {
    const app = await appWithWeapons();
    setChecked(app, '[data-group="alt-weapon-heavy-pistols"]', false);
    expect(isIndeterminate(app, pistols)).toBe(true);

    setChecked(app, weapons, false);

    expect(isChecked(app, pistols)).toBe(false);
    expect(isIndeterminate(app, pistols)).toBe(false);
    expect(
      [...app.element.querySelectorAll('[data-group]')].some((g) => g.checked)
    ).toBe(false);
  });

  it('marks the type as partly selected when one category is cleared', async () => {
    const app = await appWithWeapons();

    setChecked(app, pistols, false);

    expect(isChecked(app, '[data-group="tst-weapon-heavy-pistols"]')).toBe(
      false
    );
    expect(isChecked(app, '[data-group="tst-weapon-sniper-rifles"]')).toBe(
      true
    );
    expect(isChecked(app, weapons)).toBe(true);
    expect(isIndeterminate(app, weapons)).toBe(true);
  });

  it('updates category and type when a single group changes', async () => {
    const app = await appWithWeapons();

    setChecked(app, '[data-group="alt-weapon-heavy-pistols"]', false);

    expect(isChecked(app, pistols)).toBe(true);
    expect(isIndeterminate(app, pistols)).toBe(true);
    expect(isIndeterminate(app, weapons)).toBe(true);

    setChecked(app, '[data-group="tst-weapon-heavy-pistols"]', false);
    setChecked(app, '[data-group="tst-weapon-sniper-rifles"]', false);

    expect(isChecked(app, pistols)).toBe(false);
    expect(isIndeterminate(app, pistols)).toBe(false);
    expect(isChecked(app, weapons)).toBe(false);

    for (const id of [
      'alt-weapon-heavy-pistols',
      'tst-weapon-heavy-pistols',
      'tst-weapon-sniper-rifles',
    ]) {
      setChecked(app, `[data-group="${id}"]`, true);
    }

    expect(isChecked(app, weapons)).toBe(true);
    expect(isIndeterminate(app, weapons)).toBe(false);
  });

  it('leaves disabled groups untouched', async () => {
    const app = await appWithWeapons();
    const group = app.element.querySelector(
      '[data-group="tst-weapon-sniper-rifles"]'
    );
    group.checked = false;
    group.disabled = true;

    setChecked(app, weapons, true);
    setChecked(
      app,
      '[data-subcat-toggle="ranged-weapons--sniper-rifles"]',
      true
    );

    expect(group.checked).toBe(false);
  });

  it('ignores groups without a category toggle', async () => {
    const app = await appWithWeapons();
    app.element.querySelector(pistols).remove();

    setChecked(app, '[data-group="tst-weapon-heavy-pistols"]', false);

    expect(isIndeterminate(app, weapons)).toBe(true);
  });
});

describe('XmlImporterApp translation file', () => {
  const translations = (fileName) => xmlFile('<weapons/>', fileName);

  it('loads the names and takes the language from the file name', async () => {
    const app = createApp();
    await app.render();
    const file = translations('de.xml');

    await chooseFiles(app, '[data-translation-file]', [file]);

    expect(api.current.translation.detectLanguage).toHaveBeenCalledWith(
      'de.xml'
    );
    expect(api.current.translation.parse).toHaveBeenCalledWith(
      await file.text()
    );
    expect(ui.notifications.info).toHaveBeenCalledWith(
      'sr4.importer.translationLoaded:{"count":1,"file":"de.xml"}'
    );
    expect(ui.notifications.warn).not.toHaveBeenCalled();
    expect(app.context).toMatchObject({
      translationData: true,
      translationCount: 1,
      translationLang: 'de',
    });
    const input = app.element.querySelector('[data-translation-file]');
    expect(input.files[0].name).toBe('de.xml');
  });

  it('asks for the language when the file name does not tell it', async () => {
    const app = createApp();
    await app.render();

    await chooseFiles(app, '[data-translation-file]', [
      translations('names.xml'),
    ]);

    expect(ui.notifications.warn).toHaveBeenCalledWith(
      'sr4.importer.translationLangUnknown:{"file":"names.xml"}'
    );
    expect(app.context.translationLang).toBe('');

    await changeValue(app, '[data-translation-lang]', 'FR');
    await app.render();
    expect(api.current.translation.normalizeLang).toHaveBeenCalledWith('FR');
    expect(app.context.translationLang).toBe('fr');
  });

  it('drops the translation when the file cannot be read', async () => {
    api.current.translation.parse.mockImplementationOnce(() => {
      throw new Error('broken xml');
    });
    const app = createApp();
    await app.render();

    await chooseFiles(app, '[data-translation-file]', [translations('de.xml')]);

    expect(ui.notifications.warn).toHaveBeenCalledWith(
      'sr4.importer.translationParseError:{"file":"de.xml","error":"broken xml"}'
    );
    expect(app.context.translationData).toBe(false);
  });

  it('forgets the translation when the selection is cleared', async () => {
    const app = createApp();
    await app.render();
    await chooseFiles(app, '[data-translation-file]', [translations('de.xml')]);

    await chooseFiles(app, '[data-translation-file]', []);

    expect(app.context).toMatchObject({
      translationData: false,
      translationLang: '',
    });
  });

  it('hands the loaded translation to the translate dialog', async () => {
    const app = createApp();
    await app.render();
    const file = translations('de.xml');
    await chooseFiles(app, '[data-translation-file]', [file]);

    await XmlImporterApp.DEFAULT_OPTIONS.actions.translateExisting.call(app);

    expect(api.current.translation.openTranslateDialog).toHaveBeenCalledWith({
      file,
      translations: TRANSLATION,
      lang: 'de',
    });
  });

  it('opens the translate dialog empty without a usable translation', async () => {
    const app = createApp();
    await app.render();
    await chooseFiles(app, '[data-translation-file]', [
      translations('names.xml'),
    ]);

    await XmlImporterApp.DEFAULT_OPTIONS.actions.translateExisting.call(app);

    expect(api.current.translation.openTranslateDialog).toHaveBeenCalledWith(
      undefined
    );
  });
});

describe('XmlImporterApp reference pack', () => {
  beforeEach(() => {
    game.packs = packCollection([
      fakePack({ name: 'test-reference', label: 'Test Reference' }),
    ]);
  });

  /**
   * @param {XmlImporterApp} app
   * @returns {Promise<Map<string, string> | null>}
   */
  async function referenceNamesOfImport(app) {
    await clickImport(app);
    return api.current.import.importToPack.mock.calls[0][2].referenceNames;
  }

  it('loads the GUID map of the selected pack', async () => {
    const app = createApp();
    await app.render();

    await changeValue(app, '[data-reference-pack]', 'world.test-reference');
    await app.render();

    expect(api.current.translation.loadReferencePack).toHaveBeenCalledWith(
      packById('world.test-reference')
    );
    expect(ui.notifications.info).toHaveBeenCalledWith(
      'sr4.importer.referencePackLoaded:{"count":1,"pack":"Test Reference"}'
    );
    expect(app.context.referencePacks[0].selected).toBe(true);
  });

  it('hands the reference names to the import', async () => {
    const app = await appWithWeapons();
    await changeValue(app, '[data-reference-pack]', 'world.test-reference');

    expect(await referenceNamesOfImport(app)).toBe(REFERENCE_NAMES);
  });

  it('drops a loaded reference pack when the selection is cleared', async () => {
    const app = await appWithWeapons();
    await changeValue(app, '[data-reference-pack]', 'world.test-reference');
    await changeValue(app, '[data-reference-pack]', '');

    expect(await referenceNamesOfImport(app)).toBeNull();
  });

  it('drops a loaded reference pack when an unknown pack is chosen', async () => {
    const app = await appWithWeapons();
    await changeValue(app, '[data-reference-pack]', 'world.test-reference');
    const gone = document.createElement('option');
    gone.value = 'world.gone';
    app.element.querySelector('[data-reference-pack]').append(gone);
    await changeValue(app, '[data-reference-pack]', 'world.gone');

    expect(await referenceNamesOfImport(app)).toBeNull();
    expect(api.current.translation.loadReferencePack).toHaveBeenCalledOnce();
  });
});

describe('XmlImporterApp import', () => {
  it('creates folders and packs and imports the checked groups into them', async () => {
    const app = await appWithWeapons();
    setChecked(app, '[data-group="tst-weapon-sniper-rifles"]', false);

    await clickImport(app);

    expect(settings.get('importerEnabledSources')).toEqual(['ALT', 'TST']);
    expect(folders).toEqual([
      {
        id: 'folder1',
        name: 'Ranged Weapons',
        type: 'Compendium',
        folder: null,
      },
    ]);
    expect(Folder.create).toHaveBeenCalledOnce();
    expect(
      foundry.documents.collections.CompendiumCollection.createCompendium
    ).toHaveBeenCalledWith({
      type: 'Item',
      label: 'Heavy Pistols',
      name: 'sr4-weapon-heavy-pistols',
      package: 'world',
    });
    expect(packById('world.sr4-weapon-heavy-pistols').folder).toEqual({
      id: 'folder1',
    });
    expect(packById('world.sr4-weapon-sniper-rifles')).toBeUndefined();
    const [[pack, entries, options]] =
      api.current.import.importToPack.mock.calls;
    expect(pack).toBe(packById('world.sr4-weapon-heavy-pistols'));
    expect(entries).toEqual([
      expect.objectContaining({
        itemType: 'weapon',
        name: 'Test Pistol Two',
        key: '',
        source: expect.objectContaining({ book: 'ALT' }),
      }),
      expect.objectContaining({
        itemType: 'weapon',
        name: 'Test Pistol',
        key: 'pistol-guid',
        source: expect.objectContaining({ book: 'TST' }),
      }),
    ]);
    expect(options).toEqual({
      updateExisting: false,
      skipDuplicates: true,
      translations: null,
      lang: null,
      referenceNames: null,
    });
    expect(ui.notifications.info).toHaveBeenCalledWith(
      'sr4.importer.result:{"created":2,"updated":0,"skipped":0}'
    );
    const button = app.element.querySelector('[data-action="import"]');
    expect(button.disabled).toBe(false);
    expect(button.innerHTML).toBe('<i class="fas fa-file-import"></i> Import');
  });

  it('shows the progress on the button after each pack', async () => {
    const app = await appWithWeapons();
    const labels = [];
    api.current.import.importToPack.mockImplementation(async () => {
      const button = app.element.querySelector('[data-action="import"]');
      labels.push([button.disabled, button.textContent.trim()]);
      return result();
    });

    await clickImport(app);

    expect(labels).toEqual([
      [true, 'sr4.importer.importing:{"percent":0}'],
      [true, 'sr4.importer.importing:{"percent":67}'],
    ]);
  });

  it('reuses existing folders and packs and moves packs into their folder', async () => {
    folders.push(
      { id: 'items', name: 'Ranged Weapons', type: 'Item', folder: null },
      { id: 'misc', name: 'Misc', type: 'Compendium', folder: null },
      {
        id: 'other',
        name: 'Ranged Weapons',
        type: 'Compendium',
        folder: { id: 'x' },
      },
      {
        id: 'weapons',
        name: 'Ranged Weapons',
        type: 'Compendium',
        folder: null,
      }
    );
    game.packs.push(
      fakePack({ name: 'sr4-weapon-heavy-pistols', folderId: 'elsewhere' }),
      fakePack({ name: 'sr4-weapon-sniper-rifles', folderId: 'weapons' })
    );
    const app = await appWithWeapons();

    await clickImport(app);

    expect(Folder.create).not.toHaveBeenCalled();
    expect(
      foundry.documents.collections.CompendiumCollection.createCompendium
    ).not.toHaveBeenCalled();
    expect(
      packById('world.sr4-weapon-heavy-pistols').configure
    ).toHaveBeenCalledWith({ folder: 'weapons' });
    expect(
      packById('world.sr4-weapon-sniper-rifles').configure
    ).not.toHaveBeenCalled();
  });

  it('imports into packs without folder when Foundry vetoes the folder', async () => {
    Folder.create.mockResolvedValueOnce(undefined);
    const app = await appWithWeapons();

    await clickImport(app);

    expect(
      packById('world.sr4-weapon-heavy-pistols').configure
    ).not.toHaveBeenCalled();
    expect(importedNames('world.sr4-weapon-sniper-rifles')).toEqual([
      'Test Rifle',
    ]);
  });

  it('hands same-named entries of two sources to one import call', async () => {
    const app = createApp();
    await app.render();
    await chooseFiles(app, '[data-files]', [
      xmlFile(
        `<weapons>${weaponXml({ name: 'Test Pistol', source: 'ALT' })}${weaponXml(
          { name: 'Test Pistol', source: 'TST' }
        )}</weapons>`
      ),
    ]);

    await clickImport(app);

    expect(api.current.import.importToPack).toHaveBeenCalledOnce();
    expect(importedNames('world.sr4-weapon-heavy-pistols')).toEqual([
      'Test Pistol',
      'Test Pistol',
    ]);
  });

  it('passes the duplicate and update choices on after confirming', async () => {
    api.current.ui.confirmDialog.mockResolvedValueOnce(true);
    const app = await appWithWeapons();
    app.element.querySelector('[name="skipDuplicates"]').checked = false;
    app.element.querySelector('[data-update-existing]').checked = true;

    await clickImport(app);

    expect(api.current.import.importToPack.mock.calls[0][2]).toMatchObject({
      updateExisting: true,
      skipDuplicates: false,
    });
  });

  it('does nothing when the update of existing items is not confirmed', async () => {
    api.current.ui.confirmDialog.mockResolvedValueOnce(false);
    const app = await appWithWeapons();
    app.element.querySelector('[data-update-existing]').checked = true;

    await clickImport(app);

    expect(api.current.ui.confirmDialog).toHaveBeenCalledWith({
      window: { title: 'sr4.importer.updateExisting' },
      content: '<p>sr4.importer.updateExistingConfirm</p>',
    });
    expect(api.current.import.importToPack).not.toHaveBeenCalled();
    expect(game.settings.set).not.toHaveBeenCalled();
  });

  it('sums the results of all packs and warns about invalid items', async () => {
    api.current.import.importToPack
      .mockResolvedValueOnce(
        result({ created: 1, updated: 2, skipped: 3, problems: [{}] })
      )
      .mockResolvedValueOnce(
        result({ created: 4, skipped: 1, problems: [{}, {}] })
      );
    const app = await appWithWeapons();

    await clickImport(app);

    expect(ui.notifications.info).toHaveBeenCalledWith(
      'sr4.importer.result:{"created":5,"updated":2,"skipped":4}'
    );
    expect(ui.notifications.warn).toHaveBeenCalledWith(
      'sr4.importer.invalidItems:{"count":3}'
    );
  });

  it('imports with the translation and stores the item names of all packs', async () => {
    api.current.import.importToPack
      .mockResolvedValueOnce(result({ itemNames: [{ name: 'a' }] }))
      .mockResolvedValueOnce(result({ itemNames: [{ name: 'b' }] }));
    const app = await appWithWeapons();
    await chooseFiles(app, '[data-translation-file]', [
      xmlFile('<weapons/>', 'de.xml'),
    ]);

    await clickImport(app);

    expect(api.current.import.importToPack.mock.calls[0][2]).toMatchObject({
      translations: TRANSLATION,
      lang: 'de',
    });
    expect(api.current.itemNames.register).toHaveBeenCalledWith([
      { name: 'a' },
      { name: 'b' },
    ]);
  });

  it('stores the item names of finished packs when a later pack fails', async () => {
    api.current.import.importToPack
      .mockResolvedValueOnce(result({ itemNames: [{ name: 'a' }] }))
      .mockRejectedValueOnce(new Error('pack locked'));
    const app = await appWithWeapons();

    await clickImport(app);

    expect(ui.notifications.error).toHaveBeenCalledWith(
      'sr4.importer.importError:{"error":"pack locked"}'
    );
    expect(api.current.itemNames.register).toHaveBeenCalledWith([
      { name: 'a' },
    ]);
  });

  it('reports the import error even if storing the item names fails too', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    api.current.import.importToPack
      .mockResolvedValueOnce(result())
      .mockRejectedValueOnce(new Error('pack locked'));
    api.current.itemNames.register.mockRejectedValueOnce(
      new Error('settings broken')
    );
    const app = await appWithWeapons();

    await clickImport(app);

    expect(ui.notifications.error).toHaveBeenCalledWith(
      'sr4.importer.importError:{"error":"pack locked"}'
    );
    expect(error).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'settings broken' })
    );
  });

  it('refuses to import a translation without language', async () => {
    const app = await appWithWeapons();
    await chooseFiles(app, '[data-translation-file]', [
      xmlFile('<weapons/>', 'names.xml'),
    ]);

    await clickImport(app);

    expect(ui.notifications.error).toHaveBeenCalledWith(
      'sr4.importer.translationLangUnknown:{"file":"names.xml"}'
    );
    expect(api.current.import.importToPack).not.toHaveBeenCalled();
  });

  it('reports a failed import and allows another attempt', async () => {
    api.current.import.importToPack.mockRejectedValueOnce(
      new Error('pack locked')
    );
    const app = await appWithWeapons();

    await clickImport(app);

    expect(ui.notifications.error).toHaveBeenCalledWith(
      'sr4.importer.importError:{"error":"pack locked"}'
    );
    expect(app.element.querySelector('[data-action="import"]').disabled).toBe(
      false
    );

    await clickImport(app);

    expect(ui.notifications.info).toHaveBeenCalledWith(
      expect.stringMatching(/^sr4\.importer\.result:/)
    );
  });

  it('ignores a second click while importing', async () => {
    const gate = deferred();
    game.settings.set.mockImplementationOnce(() => gate.promise);
    const app = await appWithWeapons();

    const first = clickImport(app);
    await clickImport(app);
    gate.resolve();
    await first;

    expect(game.settings.set).toHaveBeenCalledOnce();
  });

  it('reports nothing imported when no group is checked', async () => {
    const app = await appWithWeapons();
    setChecked(app, '[data-type-toggle="ranged-weapons"]', false);

    await clickImport(app);

    expect(api.current.import.importToPack).not.toHaveBeenCalled();
    expect(ui.notifications.info).toHaveBeenCalledWith(
      'sr4.importer.result:{"created":0,"updated":0,"skipped":0}'
    );
  });

  it('imports without import button in the form', async () => {
    const app = await appWithWeapons();
    app.element.querySelector('[data-action="import"]').remove();

    await clickImport(app);

    expect(ui.notifications.info).toHaveBeenCalledWith(
      'sr4.importer.result:{"created":3,"updated":0,"skipped":0}'
    );
  });
});
