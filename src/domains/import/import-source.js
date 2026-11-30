import { IMPORT_FORMAT_VERSION } from '@models/import/import-item.model.js';
import { ImportValidationError } from './import-validation-error.js';

/**
 * @param {unknown} entry
 * @returns {entry is Record<string, any>}
 */
export function isRecord(entry) {
  return Boolean(entry) && typeof entry === 'object' && !Array.isArray(entry);
}

/**
 * @param {unknown} source
 * @returns {string}
 */
export function importSourceName(source) {
  const name = /** @type {{ name?: unknown }} */ (source)?.name;
  return typeof name === 'string' && name.trim() ? name : '(unnamed)';
}

/**
 * @param {unknown} entry
 * @param {'key' | 'ref'} field
 * @returns {string | null}
 */
export function readImportId(entry, field) {
  const value = isRecord(entry) ? entry[field] : undefined;
  if (value === undefined || value === null) return '';
  if (typeof value === 'string') return value.trim();
  if (Number.isFinite(value)) return String(value);
  return null;
}

/**
 * @param {unknown} entry
 * @param {'key' | 'ref'} field
 * @param {string} [name]
 * @returns {string}
 */
export function importId(entry, field, name = importSourceName(entry)) {
  const id = readImportId(entry, field);
  if (id !== null) return id;
  const value = /** @type {Record<string, unknown>} */ (entry)[field];
  throw new ImportValidationError(
    name,
    `${field} must be a string or number, got ${typeof value}`
  );
}

/**
 * @param {string} sourceName
 * @param {unknown} raw
 * @returns {void}
 */
function assertFormatVersion(sourceName, raw) {
  if (raw === undefined) return;
  const version = typeof raw === 'string' ? Number(raw.trim()) : raw;
  if (
    typeof version !== 'number' ||
    !Number.isInteger(version) ||
    version < 1
  ) {
    throw new ImportValidationError(
      sourceName,
      `formatVersion must be a positive integer, got ${JSON.stringify(raw)}`
    );
  }
  if (version > IMPORT_FORMAT_VERSION) {
    throw new ImportValidationError(
      sourceName,
      `formatVersion ${version} is newer than this system supports (${IMPORT_FORMAT_VERSION}); update the system`
    );
  }
}

/**
 * @template T
 * @param {unknown} source
 * @param {string} discriminator
 * @param {Readonly<Record<string, T>>} registry
 * @returns {{ sourceName: string, entry: T }}
 */
export function resolveImportEntry(source, discriminator, registry) {
  const sourceName = importSourceName(source);
  if (!source || typeof source !== 'object') {
    throw new ImportValidationError(sourceName, 'expected an object');
  }
  const type = /** @type {Record<string, unknown>} */ (source)[discriminator];
  if (!Object.hasOwn(registry, String(type))) {
    throw new ImportValidationError(
      sourceName,
      `unknown ${discriminator} "${String(type)}"`
    );
  }
  assertFormatVersion(
    sourceName,
    /** @type {{ formatVersion?: unknown }} */ (source).formatVersion
  );
  return { sourceName, entry: registry[String(type)] };
}

/**
 * @template M
 * @param {new (source: object, options: { strict: boolean }) => M} Model
 * @param {object} source
 * @param {string} sourceName
 * @returns {M}
 */
export function validatedImportModel(Model, source, sourceName) {
  try {
    return new Model(source, { strict: true });
  } catch (err) {
    throw new ImportValidationError(
      sourceName,
      err instanceof Error ? err.message : String(err),
      err
    );
  }
}
