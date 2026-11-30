import fs from 'node:fs';

const RUNTIME = `const notStubbed = (path, isAsync) => {
  const message = \`\${path} is not stubbed\`;
  return isAsync
    ? async () => {
        throw new Error(message);
      }
    : () => {
        throw new Error(message);
      };
};

const isStubGroup = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

const deepFreeze = (value) => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
};

const build = (shape, overrides, path) => {
  for (const key of Object.keys(overrides)) {
    if (!Object.hasOwn(shape, key)) {
      throw new Error(
        \`\${[...path, key].join('.')} is not part of API \${API_VERSION}\`
      );
    }
  }
  return Object.freeze(
    Object.fromEntries(
      Object.entries(shape).map(([key, node]) => {
        const at = [...path, key];
        const name = at.join('.');
        const override = overrides[key];
        if (node.kind === 'namespace') {
          if (override !== undefined && !isStubGroup(override)) {
            throw new Error(\`\${name} must be an object of stubs\`);
          }
          return [key, build(node.members, override ?? {}, at)];
        }
        if (node.kind === 'function') {
          if (override !== undefined && typeof override !== 'function') {
            throw new Error(\`\${name} must be a function\`);
          }
          return [key, override ?? notStubbed(name, node.async)];
        }
        if (override !== undefined) return [key, override];
        return [
          key,
          node.kind === 'value'
            ? deepFreeze(structuredClone(node.value))
            : node.value,
        ];
      })
    )
  );
};

/**
 * @param {Record<string, any>} [overrides]
 * @returns {Readonly<Record<string, any>>}
 */
export function createSystemApiMock(overrides = {}) {
  if (!isStubGroup(overrides)) {
    throw new Error('The stubs must be an object');
  }
  return build(SHAPE, overrides, []);
}
`;

/**
 * @param {string} file
 * @returns {string}
 */
export function readClassSource(file) {
  const source = fs.readFileSync(new URL(`../../${file}`, import.meta.url), {
    encoding: 'utf8',
  });
  return source.replace(/^export\s+(?=class\b)/m, '').trim();
}

/**
 * @param {string} text
 * @param {string} pad
 * @returns {string}
 */
const indent = (text, pad) => text.split('\n').join(`\n${pad}`);

/**
 * @param {unknown} value
 * @returns {boolean}
 */
export const holdsFunctions = (value) =>
  typeof value === 'function' ||
  (Boolean(value) &&
    typeof value === 'object' &&
    Object.values(value).some(holdsFunctions));

/**
 * @param {Function} value
 * @returns {boolean}
 */
const isClass = (value) =>
  /^class\b/.test(Function.prototype.toString.call(value));

/**
 * @param {Function} value
 * @returns {boolean}
 */
const isAsync = (value) => value.constructor?.name === 'AsyncFunction';

/**
 * @param {Record<string, unknown>} api
 * @param {string} pad
 * @param {Map<string, Function>} classes
 * @returns {string}
 */
function renderMembers(api, pad, classes) {
  const lines = Object.entries(api).map(([key, value]) => {
    const node = renderNode(value, `${pad}  `, classes);
    return `${pad}  ${JSON.stringify(key)}: ${node},`;
  });
  return `{\n${lines.join('\n')}\n${pad}}`;
}

/**
 * @param {unknown} value
 * @param {string} pad
 * @param {Map<string, Function>} classes
 * @returns {string}
 */
function renderNode(value, pad, classes) {
  if (typeof value === 'function') {
    if (isClass(value)) {
      const known = classes.get(value.name);
      if (known && known !== value) {
        throw new Error(`Two different classes are named ${value.name}`);
      }
      classes.set(value.name, value);
      return `{ kind: 'class', value: ${value.name} }`;
    }
    return isAsync(value)
      ? `{ kind: 'function', async: true }`
      : `{ kind: 'function' }`;
  }
  if (holdsFunctions(value)) {
    return `{ kind: 'namespace', members: ${renderMembers(value, pad, classes)} }`;
  }
  return `{ kind: 'value', value: ${indent(JSON.stringify(value, null, 2), pad)} }`;
}

/**
 * @param {string} name
 * @param {string | undefined} source
 * @returns {string}
 */
function checkedClassSource(name, source) {
  if (!source) throw new Error(`${name} needs its source in classSources`);
  if (/^\s*import\b/m.test(source) || /\brequire\(/.test(source)) {
    throw new Error(`The source of ${name} must stand alone without imports`);
  }
  if (!new RegExp(`^\\s*class\\s+${name}\\b`, 'm').test(source)) {
    throw new Error(`The source of ${name} does not define class ${name}`);
  }
  return source;
}

/**
 * Class sources come from the source files, not from toString(), so code that
 * Stryker or other tools inject into src never reaches the snapshot.
 *
 * @param {Record<string, unknown>} api
 * @param {string} version
 * @param {Record<string, string>} classSources
 * @returns {string}
 */
export function renderSystemApiMock(api, version, classSources) {
  const classes = new Map();
  const shape = renderMembers(api, '', classes);
  const sources = [...classes.keys()].map((name) =>
    checkedClassSource(name, classSources[name])
  );
  return [
    '// Generated by tests/api/system-api-mock.test.js – update with `npm run api:mock`.',
    `export const API_VERSION = ${JSON.stringify(version)};`,
    '',
    ...sources.map((source) => `${source}\n`),
    `const SHAPE = ${shape};`,
    '',
    RUNTIME,
  ].join('\n');
}
