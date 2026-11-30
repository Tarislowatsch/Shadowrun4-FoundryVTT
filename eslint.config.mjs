import js from '@eslint/js';
import globals from 'globals';

const RESTRICTED_SYNTAX = [
  {
    selector:
      "CallExpression[callee.object.property.name='DialogV2'][callee.property.name=/^(prompt|wait|confirm)$/]",
    message:
      'Use promptDialog/waitDialog/confirmDialog from @utils/dialog so dismissing a dialog resolves to null instead of rejecting.',
  },
  {
    selector:
      "CallExpression[callee.property.name=/^(emit|on|off)$/][arguments.0.value='system.shadowrun4e']",
    message:
      'Use emitSystemSocket/onSystemSocket/offSystemSocket from @utils/game so the emitting client receives the message too.',
  },
  {
    selector:
      "CallExpression[callee.property.name=/Flag$/][arguments.0.type='Literal'][arguments.0.value!=/^(shadowrun4e|core|world)$/]",
    message:
      'The flag API validates its scope, so only "shadowrun4e", "core" and "world" reach a document. Use SYSTEM_ID from @utils/game/system-id.js.',
  },
  {
    selector:
      'CallExpression[callee.property.name=/^(get|unset)Flag$/][arguments.length<2]',
    message:
      'getFlag/unsetFlag take a scope and a key. A keyless call silently yields undefined; read flags[SYSTEM_ID] directly when you want the whole scope.',
  },
  {
    selector:
      "CallExpression[callee.property.name='setFlag'][arguments.length<3]",
    message:
      'setFlag takes a scope, a key and a value. Pass the complete value, so the write is correct whether Foundry merges it or replaces it.',
  },
  {
    selector:
      "MemberExpression[object.property.name='flags'][property.name='sr4']",
    message:
      'The "sr4" flag scope is gone. Use flags[SYSTEM_ID] from @utils/game/system-id.js.',
  },
  {
    selector: 'Literal[value=/^flags\\.sr4($|\\.)/]',
    message:
      'The "sr4" flag scope is gone. Build the path from SYSTEM_ID in @utils/game/system-id.js.',
  },
  {
    selector: 'TemplateElement[value.raw=/^flags\\.sr4\\./]',
    message:
      'The "sr4" flag scope is gone. Build the path from SYSTEM_ID in @utils/game/system-id.js.',
  },
  {
    selector:
      "Property:matches([key.name='sr4'], [key.value='sr4']):not([value.type='Literal'])",
    message:
      'The "sr4" flag scope is gone. Key the object with [SYSTEM_ID] from @utils/game/system-id.js.',
  },
];

// esquery regexes cannot contain "/", so \x2F stands in for the path separator.
const IMPORTER_TEST_SYSTEM_PATH = String.raw`/^(@(api|config|documents|domains|effects|hooks|models)(\x2F|$)|@utils(?!\x2Ftemplates$)(\x2F|$)|@sheets\x2F(?!importer\x2F))|(^|\x2F)(src\x2F|helpers\x2F(system-api|foundry-document)\.js$)/`;

const IMPORTER_ROOTS = ['src/importer', 'src/sheets/importer'];

/**
 * @param {number} depth
 * @returns {import('eslint').Linter.Config}
 */
function importerBoundary(depth) {
  const nesting = '*/'.repeat(depth - 1);
  const files = IMPORTER_ROOTS.map((root) =>
    depth === 4 ? `${root}/*/*/*/**/*.js` : `${root}/${nesting}*.js`
  );
  return {
    files,
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex:
                '^(@(api|config|documents|domains|effects|hooks|models)(/|$)|@utils(?!/templates$)(/|$)|@sheets/(?!importer/))',
              message:
                'The importer moves into its own module and talks to the system only through game.system.api.',
            },
            {
              regex: String.raw`^(\.\./){${depth},}`,
              message:
                'Relative imports stay inside the importer root; use @importer/* or @sheets/importer/* to cross over.',
            },
          ],
        },
      ],
    },
  };
}

export default [
  {
    ignores: [
      'node_modules',
      'dist',
      'packs',
      'shadowrun4e',

      // nur Typdefinitionen ignorieren
      'foundry/**/*.d.mts',
    ],
  },

  js.configs.recommended,

  {
    files: ['**/*.js', '**/*.mjs'],

    languageOptions: {
      ecmaVersion: 'latest',
      globals: {
        Actor: 'readonly',
        Application: 'readonly',
        ...globals.browser,
        ...globals.node,

        CONFIG: 'readonly',
        CONST: 'readonly',
        game: 'readonly',
        Hooks: 'readonly',
        Roll: 'readonly',
        ui: 'readonly',

        Item: 'readonly',
        Folder: 'readonly',
        Token: 'readonly',
        ChatMessage: 'readonly',
        Combat: 'readonly',
        Combatant: 'readonly',
        ActiveEffect: 'readonly',
        TextEditor: 'readonly',
        FilePicker: 'readonly',

        Dialog: 'readonly',

        FormApplication: 'readonly',
        Handlebars: 'readonly',

        canvas: 'readonly',
        foundry: 'readonly',

        fromUuid: 'readonly',
        fromUuidSync: 'readonly',
        loadTemplates: 'readonly',

        shadowrun4e: 'readonly',
        sr4: 'readonly',
      },
      sourceType: 'module',
    },

    rules: {
      eqeqeq: 'error',

      'no-console': 'off',
      'no-unused-expressions': 'off',
      'no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],

      'no-restricted-syntax': ['error', ...RESTRICTED_SYNTAX],
    },
  },

  {
    // Each of these owns the very thing the rules above forbid elsewhere:
    // dialog-v2 wraps DialogV2, system-socket wraps the socket event, and
    // flag-namespace holds the legacy scope the migration needs to read.
    files: [
      'src/utils/dialog/dialog-v2.js',
      'src/utils/game/system-socket.js',
      'src/effects/flag-namespace.js',
    ],
    rules: { 'no-restricted-syntax': 'off' },
  },

  {
    files: ['src/**/*.js'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@importer/*', '@sheets/importer/*', '**/importer/*'],
              message:
                'The importer moves into its own module. The system must not import from it; only the allowlisted entry points may until T10b.',
            },
          ],
        },
      ],
    },
  },

  {
    // Importer UI entry points until T10b removes the importer from the system.
    files: [
      'src/importer/**/*.js',
      'src/sheets/importer/**/*.js',
      'src/hooks/actor-directory-hook.js',
      'src/hooks/importer-ui-hook.js',
      'src/hooks/compendium-directory-hook.js',
      'src/hooks/settings-hook.js',
    ],
    rules: { 'no-restricted-imports': 'off' },
  },

  ...[1, 2, 3, 4].map(importerBoundary),

  {
    files: ['tests/importer/**/*.js'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex:
                '^(@(api|config|documents|domains|effects|hooks|models)(/|$)|@utils(?!/templates$)(/|$)|@sheets/(?!importer/))',
              message:
                'Importer tests move into the importer module; stub the system through tests/helpers/fake-system-api.js.',
            },
            {
              regex: String.raw`(^|/)(src/|helpers/(system-api|foundry-document)\.js$)`,
              message:
                'Importer tests move into the importer module; stub the system through tests/helpers/fake-system-api.js.',
            },
          ],
        },
      ],
      'no-restricted-syntax': [
        'error',
        ...RESTRICTED_SYNTAX,
        ...[
          `CallExpression[callee.object.name='vi'][callee.property.name=/^(mock|doMock|importActual|importMock)$/][arguments.0.value=${IMPORTER_TEST_SYSTEM_PATH}]`,
          `ImportExpression[source.value=${IMPORTER_TEST_SYSTEM_PATH}]`,
        ].map((selector) => ({
          selector,
          message:
            'Importer tests move into the importer module; stub the system through tests/helpers/fake-system-api.js.',
        })),
      ],
    },
  },
];
