import { SYSTEM_ID } from '@utils/game/system-id.js';
import { buildImportNamespaces } from './import-namespaces.js';
import { buildActionNamespaces } from './action-namespaces.js';
import { buildReadNamespaces } from './read-namespaces.js';
import { buildWriteNamespaces } from './write-namespaces.js';
import { buildPoolNamespaces } from './pool-namespaces.js';
import { mergeNamespaces } from './merge-namespaces.js';

export const API_VERSION = '1.0.0';

/** @typedef {ReturnType<typeof buildImportNamespaces>} ImportNamespaces */
/** @typedef {ReturnType<typeof buildActionNamespaces>} ActionNamespaces */
/** @typedef {ReturnType<typeof buildReadNamespaces>} ReadNamespaces */
/** @typedef {ReturnType<typeof buildWriteNamespaces>} WriteNamespaces */
/** @typedef {ReturnType<typeof buildPoolNamespaces>} PoolNamespaces */

/**
 * @returns {Readonly<{ version: string, SYSTEM_ID: string } & ImportNamespaces & ActionNamespaces & ReadNamespaces & WriteNamespaces & PoolNamespaces>}
 */
export function buildSystemApi() {
  return Object.freeze({
    version: API_VERSION,
    SYSTEM_ID,
    ...mergeNamespaces(
      buildImportNamespaces(),
      buildActionNamespaces(),
      buildReadNamespaces(),
      buildWriteNamespaces(),
      buildPoolNamespaces()
    ),
  });
}
