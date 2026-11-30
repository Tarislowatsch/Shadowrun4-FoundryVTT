import { describe, it, expect, afterAll } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { API_VERSION, buildSystemApi } from '@api/system-api.js';
import {
  holdsFunctions,
  readClassSource,
  renderSystemApiMock,
} from './render-system-api-mock.js';
import {
  API_VERSION as MOCK_API_VERSION,
  createSystemApiMock,
} from '../../docs/system-api-mock.js';

const CLASS_SOURCES = {
  ImportValidationError: readClassSource(
    'src/domains/import/import-validation-error.js'
  ),
};

const rewrittenByStryker = Boolean(globalThis.__stryker__);

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sr4-api-mock-'));
let tempFiles = 0;

afterAll(() => fs.rmSync(tempDir, { recursive: true, force: true }));

/**
 * @param {string} source
 * @returns {Promise<Record<string, any>>}
 */
async function loadRendered(source) {
  const file = path.join(tempDir, `mock-${++tempFiles}.mjs`);
  fs.writeFileSync(file, source);
  return import(/* @vite-ignore */ pathToFileURL(file).href);
}

/**
 * @param {Record<string, unknown>} api
 * @param {string} [prefix]
 * @returns {string[]}
 */
function membersOf(api, prefix = '') {
  return Object.entries(api).flatMap(([key, member]) => {
    const at = `${prefix}${key}`;
    if (typeof member === 'function') {
      return [`${at}: ${member.constructor.name}`];
    }
    return holdsFunctions(member) ? membersOf(member, `${at}.`) : [at];
  });
}

describe('docs/system-api-mock.js', () => {
  it.skipIf(rewrittenByStryker)(
    'matches the shape of the current system API',
    async () => {
      await expect(
        renderSystemApiMock(buildSystemApi(), API_VERSION, CLASS_SOURCES)
      ).toMatchFileSnapshot('../../docs/system-api-mock.js');
    }
  );
});

describe('createSystemApiMock', () => {
  it('carries the data of the system API', () => {
    const api = buildSystemApi();
    const mock = createSystemApiMock();

    expect(MOCK_API_VERSION).toBe(API_VERSION);
    expect(mock.version).toBe(api.version);
    expect(mock.SYSTEM_ID).toBe(api.SYSTEM_ID);
    expect(mock.import.FORMAT_VERSION).toBe(api.import.FORMAT_VERSION);
    expect(mock.import.vocabulary).toEqual(api.import.vocabulary);
  });

  it('has the same members as the system API, async ones included', () => {
    expect(membersOf(createSystemApiMock())).toEqual(
      membersOf(buildSystemApi())
    );
  });

  it('throws on sync calls that the test did not stub', () => {
    expect(() => createSystemApiMock().import.toItemData()).toThrow(
      'import.toItemData is not stubbed'
    );
  });

  it.each([
    ['import', 'createActor'],
    ['import', 'syncActor'],
    ['import', 'importToPack'],
    ['ui', 'confirmDialog'],
    ['itemNames', 'register'],
    ['translation', 'loadReferencePack'],
    ['translation', 'openTranslateDialog'],
  ])(
    'rejects async calls to %s.%s that the test did not stub',
    async (group, name) => {
      const call = createSystemApiMock()[group][name]();

      expect(call).toBeInstanceOf(Promise);
      await expect(call).rejects.toThrow(`${group}.${name} is not stubbed`);
    }
  );

  it('uses the given stubs', () => {
    const createActor = () => 'created';

    const mock = createSystemApiMock({ import: { createActor } });

    expect(mock.import.createActor).toBe(createActor);
    expect(mock.import.vocabulary.attributes).toContain('BODY');
  });

  it.each([
    [{ import: { createActors: () => {} } }, 'import.createActors'],
    [{ dialogs: {} }, 'dialogs'],
  ])('rejects a stub outside the API', (overrides, at) => {
    expect(() => createSystemApiMock(overrides)).toThrow(
      `${at} is not part of API ${API_VERSION}`
    );
  });

  it.each([
    [{ import: () => {} }, 'import must be an object of stubs'],
    [{ import: [] }, 'import must be an object of stubs'],
    [{ import: null }, 'import must be an object of stubs'],
    [{ import: { createActor: 'x' } }, 'import.createActor must be a function'],
  ])('rejects the stub %j', (overrides, message) => {
    expect(() => createSystemApiMock(overrides)).toThrow(message);
  });

  it('builds the validation error of the system', () => {
    const { ImportValidationError } = createSystemApiMock().import;
    const error = new ImportValidationError('Testding', 'kaputt');

    expect(error).toBeInstanceOf(Error);
    expect(error).toMatchObject({
      name: 'ImportValidationError',
      itemName: 'Testding',
      message: 'Invalid import item "Testding": kaputt',
    });
  });

  it('keeps the data of one mock away from the next', () => {
    const { vocabulary } = createSystemApiMock().import;

    expect(Object.isFrozen(vocabulary.attributes)).toBe(true);
    expect(createSystemApiMock().import.vocabulary).not.toBe(vocabulary);
  });
});

describe('renderSystemApiMock', () => {
  class TestError extends Error {}

  it('keeps the functions of groups that only hold other groups', async () => {
    const api = Object.freeze({
      outer: Object.freeze({
        inner: Object.freeze({ run: () => {}, limit: 3 }),
      }),
      data: Object.freeze({ list: Object.freeze(['a']) }),
    });

    const { createSystemApiMock: create } = await loadRendered(
      renderSystemApiMock(api, '9.9.9', {})
    );
    const mock = create();

    expect(() => mock.outer.inner.run()).toThrow(
      'outer.inner.run is not stubbed'
    );
    expect(mock.outer.inner.limit).toBe(3);
    expect(mock.data).toEqual({ list: ['a'] });
  });

  it('copies a class from its given source', async () => {
    const source = 'class TestError extends Error {\n  code = 7;\n}';

    const { createSystemApiMock: create } = await loadRendered(
      renderSystemApiMock({ TestError }, '9.9.9', { TestError: source })
    );

    expect(new (create().TestError)().code).toBe(7);
  });

  it.each([
    ['without a source', {}, 'TestError needs its source in classSources'],
    [
      'whose source defines another class',
      { TestError: 'class OtherError {}' },
      'The source of TestError does not define class TestError',
    ],
    [
      'whose source imports',
      {
        TestError:
          "import { x } from './x.js';\nclass TestError extends Error {}",
      },
      'The source of TestError must stand alone without imports',
    ],
  ])('refuses a class %s', (_label, classSources, message) => {
    expect(() =>
      renderSystemApiMock({ TestError }, '9.9.9', classSources)
    ).toThrow(message);
  });

  it('refuses two classes with the same name', () => {
    const first = class TestError {};
    const second = class TestError {};

    expect(() =>
      renderSystemApiMock({ a: first, b: second }, '9.9.9', {
        TestError: 'class TestError {}',
      })
    ).toThrow('Two different classes are named TestError');
  });
});

describe('readClassSource', () => {
  it.skipIf(rewrittenByStryker)(
    'reads the class without its export from the source file',
    () => {
      expect(CLASS_SOURCES.ImportValidationError).toMatch(
        /^class ImportValidationError extends Error \{/
      );
      expect(CLASS_SOURCES.ImportValidationError).not.toMatch(/\bexport\b/);
    }
  );
});
