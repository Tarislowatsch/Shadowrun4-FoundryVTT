// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('@utils/dialog', async (importOriginal) => ({
  ...(await importOriginal()),
  promptDialog: vi.fn(),
}));

import { promptDialog } from '@utils/dialog';
import {
  getItemNameTranslations,
  invalidateItemNameTranslationsCache,
} from '@utils/item-name-translations.js';
import { openTranslatePackDialog } from '@domains/translation/dialogs/translate-pack-dialog.js';
import { packCollection } from '../../../helpers/pack-collection.js';

const originalEscape = globalThis.foundry.utils.escapeHTML;

/** @type {Map<string, unknown>} */
let settings;

const TRANSLATIONS = {
  names: new Map([
    ['Test Pistol', 'Testpistole'],
    ['Test Rifle', 'Testgewehr'],
  ]),
  books: new Map(),
};

/**
 * @param {string} name
 * @param {object[]} entries
 * @param {string} [label]
 * @returns {object}
 */
function fakePack(name, entries, label = name) {
  const pack = {
    collection: `world.${name}`,
    metadata: { label, type: 'Item', packageType: 'world' },
    entries: structuredClone(entries),
    getIndex: vi.fn(async () => structuredClone(pack.entries)),
    documentClass: { updateDocuments: vi.fn() },
  };
  return pack;
}

/**
 * @param {object} [preset]
 * @returns {Promise<{ options: object, dialog: HTMLDialogElement, confirm: () => Promise<void> }>}
 */
async function openDialog(preset) {
  await openTranslatePackDialog(preset);
  const [options] = promptDialog.mock.calls[0];
  const dialog = document.createElement('dialog');
  dialog.innerHTML = `${options.content}<button type="button">OK</button>`;
  options.render?.({}, { element: dialog });
  const confirm = () => options.ok.callback({}, dialog.querySelector('button'));
  return { options, dialog, confirm };
}

/**
 * @param {HTMLDialogElement} dialog
 * @param {string} value
 * @returns {void}
 */
function choosePack(dialog, value) {
  const select = dialog.querySelector('select[name="pack"]');
  if (![...select.options].some((o) => o.value === value)) {
    const option = document.createElement('option');
    option.value = value;
    select.append(option);
  }
  select.value = value;
}

/**
 * @param {HTMLDialogElement} dialog
 * @param {File | undefined} file
 * @returns {void}
 */
function chooseFile(dialog, file) {
  const input = dialog.querySelector('input[name="translationFile"]');
  Object.defineProperty(input, 'files', {
    value: file ? [file] : [],
    configurable: true,
  });
  input.dispatchEvent(new Event('change'));
}

const translationFile = (fileName) =>
  new File(
    [
      '<chummer><weapons><weapon><name>Test Pistol</name>' +
        '<translate>Testpistole</translate></weapon></weapons></chummer>',
    ],
    fileName
  );

let pistols;
let rifles;

beforeEach(() => {
  vi.clearAllMocks();
  settings = new Map();
  invalidateItemNameTranslationsCache();
  pistols = fakePack(
    'test-pistols',
    [
      { _id: 'p1', name: 'Test Pistol', system: {} },
      { _id: 'p2', name: 'Test Unknown', system: {} },
    ],
    'Test <Pistols>'
  );
  rifles = fakePack('test-rifles', [
    { _id: 'r1', name: 'Test Rifle', system: { label: 'test_rifle' } },
  ]);
  Object.assign(globalThis.game, {
    user: { isGM: true },
    packs: packCollection([
      pistols,
      rifles,
      { metadata: { type: 'Actor', packageType: 'world' } },
      { metadata: { type: 'Item', packageType: 'system' } },
    ]),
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
  globalThis.foundry.utils.escapeHTML = (s) =>
    String(s).replace(/</g, '&lt;').replace(/>/g, '&gt;');
});

afterEach(() => {
  vi.restoreAllMocks();
  globalThis.foundry.utils.escapeHTML = originalEscape;
  delete globalThis.ui;
});

describe('openTranslatePackDialog', () => {
  it('tells a player that only a GM can translate', async () => {
    game.user = { isGM: false };

    await openTranslatePackDialog();

    expect(ui.notifications.warn).toHaveBeenCalledWith(
      'sr4.translation.gmOnly'
    );
    expect(promptDialog).not.toHaveBeenCalled();
  });

  it('tells the user when there is no world item pack', async () => {
    game.packs = packCollection([]);

    await openTranslatePackDialog();

    expect(ui.notifications.info).toHaveBeenCalledWith('sr4.translation.none');
    expect(promptDialog).not.toHaveBeenCalled();
  });

  it('offers all packs plus every world item pack, escaped', async () => {
    const { options, dialog } = await openDialog();

    expect(options.window.title).toBe('sr4.translation.title');
    expect(options.ok.label).toBe('sr4.translation.button');
    expect(options.cancel).toEqual({ label: 'sr4.cancel' });
    expect(
      [...dialog.querySelectorAll('label')].map((l) => l.textContent)
    ).toEqual([
      'sr4.translation.packLabel',
      'sr4.translation.fileLabel',
      'sr4.translation.langLabel',
    ]);
    expect(dialog.querySelector('select[name="pack"]').textContent).toBe(
      'sr4.translation.allPacksTest <Pistols>test-rifles'
    );
    expect(
      [...dialog.querySelectorAll('select[name="pack"] option')].map((o) => [
        o.value,
        o.textContent,
      ])
    ).toEqual([
      ['__all__', 'sr4.translation.allPacks'],
      ['world.test-pistols', 'Test <Pistols>'],
      ['world.test-rifles', 'test-rifles'],
    ]);
  });

  describe('with a preset from the importer', () => {
    const preset = {
      file: { name: '<de>.xml' },
      translations: TRANSLATIONS,
      lang: 'de',
    };

    it('shows the preset file instead of asking for one', async () => {
      const { options, dialog } = await openDialog(preset);

      expect(options.render).toBeUndefined();
      expect(dialog.querySelector('input[name="translationFile"]')).toBeNull();
      expect(options.content).toContain(
        'sr4.translation.usingFile:{"file":"&lt;de&gt;.xml","lang":"de"}'
      );
    });

    it('translates one pack and stores the translations', async () => {
      const { dialog, confirm } = await openDialog(preset);
      choosePack(dialog, 'world.test-pistols');

      await confirm();

      expect(pistols.documentClass.updateDocuments).toHaveBeenCalledWith(
        [{ _id: 'p1', system: { label: 'test_pistol' } }],
        { pack: 'world.test-pistols' }
      );
      expect(getItemNameTranslations()).toEqual({
        test_pistol: { en: 'Test Pistol', de: 'Testpistole' },
      });
      expect(ui.notifications.info).toHaveBeenCalledWith(
        'sr4.translation.result:{"count":1,"pack":"Test <Pistols>"}'
      );
    });

    it('stores the names under the normalized preset language', async () => {
      const { dialog, confirm } = await openDialog({ ...preset, lang: ' DE ' });
      choosePack(dialog, 'world.test-pistols');

      await confirm();

      expect(getItemNameTranslations()).toEqual({
        test_pistol: { en: 'Test Pistol', de: 'Testpistole' },
      });
    });

    it.each([
      ['an empty language', { ...preset, lang: ' ' }],
      ['no language', { ...preset, lang: undefined }],
      ['no translations', { ...preset, translations: undefined }],
      [
        'translations without names',
        { ...preset, translations: { books: new Map() } },
      ],
      [
        'translations without books',
        { ...preset, translations: { names: new Map() } },
      ],
    ])('rejects a preset with %s before opening', async (_label, broken) => {
      game.user = { isGM: false };

      await expect(openTranslatePackDialog(broken)).rejects.toThrow(
        new TypeError(
          'openTranslateDialog needs a preset with lang and translations from parse'
        )
      );
      expect(promptDialog).not.toHaveBeenCalled();
      expect(ui.notifications.warn).not.toHaveBeenCalled();
    });

    it('works without file and names only the language then', async () => {
      const { options, dialog, confirm } = await openDialog({
        translations: TRANSLATIONS,
        lang: 'de',
      });
      choosePack(dialog, 'world.test-pistols');

      await confirm();

      expect(options.content).toContain(
        'sr4.translation.usingTranslation:{"lang":"de"}'
      );
      expect(getItemNameTranslations()).toEqual({
        test_pistol: { en: 'Test Pistol', de: 'Testpistole' },
      });
    });

    it('translates all packs at once', async () => {
      const { dialog, confirm } = await openDialog(preset);
      choosePack(dialog, '__all__');

      await confirm();

      expect(rifles.documentClass.updateDocuments).not.toHaveBeenCalled();
      expect(Object.keys(getItemNameTranslations())).toEqual([
        'test_pistol',
        'test_rifle',
      ]);
      expect(ui.notifications.info).toHaveBeenCalledWith(
        'sr4.translation.allResult:{"count":2,"packCount":2}'
      );
    });

    it('names the packs that failed and keeps the others', async () => {
      const consoleError = vi
        .spyOn(console, 'error')
        .mockImplementation(() => {});
      pistols.getIndex.mockRejectedValueOnce(new Error('locked'));
      const { dialog, confirm } = await openDialog(preset);
      choosePack(dialog, '__all__');

      await confirm();

      expect(ui.notifications.warn).toHaveBeenCalledWith(
        'sr4.translation.allPartial:{"count":1,"failed":"Test <Pistols>"}'
      );
      expect(consoleError).toHaveBeenCalledWith(
        'SR4 | Importer: failed to translate pack world.test-pistols',
        expect.any(Error)
      );
    });

    it('lists every failed pack', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      pistols.getIndex.mockRejectedValueOnce(new Error('locked'));
      rifles.getIndex.mockRejectedValueOnce(new Error('locked'));
      const { dialog, confirm } = await openDialog(preset);
      choosePack(dialog, '__all__');

      await confirm();

      expect(ui.notifications.warn).toHaveBeenCalledWith(
        'sr4.translation.allPartial:{"count":0,"failed":"Test <Pistols>, test-rifles"}'
      );
    });

    it('reports a failed pack', async () => {
      pistols.getIndex.mockRejectedValueOnce(new Error('locked'));
      const { dialog, confirm } = await openDialog(preset);
      choosePack(dialog, 'world.test-pistols');

      await confirm();

      expect(ui.notifications.error).toHaveBeenCalledWith(
        'sr4.translation.error:{"pack":"Test <Pistols>","error":"locked"}'
      );
    });

    it('does nothing for a pack that is gone or no selection', async () => {
      const { dialog, confirm } = await openDialog(preset);

      choosePack(dialog, 'world.gone');
      await confirm();
      choosePack(dialog, '');
      await confirm();

      expect(pistols.getIndex).not.toHaveBeenCalled();
      expect(ui.notifications.info).not.toHaveBeenCalled();
    });
  });

  describe('without preset', () => {
    it('takes the language from the chosen file name', async () => {
      const { dialog } = await openDialog();
      const lang = dialog.querySelector('input[name="translationLang"]');

      chooseFile(dialog, translationFile('de_names.xml'));
      expect(lang.value).toBe('de');

      chooseFile(dialog, translationFile('names.xml'));
      expect(lang.value).toBe('');
    });

    it('ignores a cleared file selection', async () => {
      const { dialog } = await openDialog();
      const lang = dialog.querySelector('input[name="translationLang"]');
      lang.value = 'fr';

      chooseFile(dialog, undefined);

      expect(lang.value).toBe('fr');
    });

    it('needs a file before translating', async () => {
      const { dialog, confirm } = await openDialog();
      choosePack(dialog, 'world.test-pistols');
      chooseFile(dialog, undefined);

      await confirm();

      expect(pistols.getIndex).not.toHaveBeenCalled();
    });

    it('prefers the typed language over the file name', async () => {
      const { dialog, confirm } = await openDialog();
      choosePack(dialog, 'world.test-pistols');
      chooseFile(dialog, translationFile('de.xml'));
      dialog.querySelector('input[name="translationLang"]').value = ' FR ';

      await confirm();

      expect(getItemNameTranslations()).toEqual({
        test_pistol: { en: 'Test Pistol', fr: 'Testpistole' },
      });
    });

    it('falls back to the file name when the language is cleared', async () => {
      const { dialog, confirm } = await openDialog();
      choosePack(dialog, 'world.test-pistols');
      chooseFile(dialog, translationFile('de.xml'));
      dialog.querySelector('input[name="translationLang"]').value = '';

      await confirm();

      expect(getItemNameTranslations().test_pistol.de).toBe('Testpistole');
    });

    it('refuses a file without known language', async () => {
      const { dialog, confirm } = await openDialog();
      choosePack(dialog, 'world.test-pistols');
      chooseFile(dialog, translationFile('names.xml'));

      await confirm();

      expect(ui.notifications.error).toHaveBeenCalledWith(
        'sr4.translation.langUnknown:{"file":"names.xml"}'
      );
      expect(pistols.getIndex).not.toHaveBeenCalled();
    });

    it('reports an unreadable translation file', async () => {
      const { dialog, confirm } = await openDialog();
      choosePack(dialog, 'world.test-pistols');
      chooseFile(dialog, new File(['<chummer><weapons>'], 'de.xml'));

      await confirm();

      expect(ui.notifications.error).toHaveBeenCalledWith(
        expect.stringMatching(
          /^sr4\.translation\.parseError:.*"file":"de\.xml"/
        )
      );
      expect(pistols.getIndex).not.toHaveBeenCalled();
    });
  });
});
