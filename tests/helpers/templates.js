import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const TEMPLATE_ROOT = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../../src/templates'
);

/**
 * @param {string} templatePath
 * @returns {Promise<string>}
 */
export function readTemplate(templatePath) {
  return readFile(resolve(TEMPLATE_ROOT, templatePath), 'utf8');
}
