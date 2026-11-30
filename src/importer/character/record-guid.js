/**
 * @param {Record<string, unknown>} record
 * @returns {string}
 */
export function recordGuid(record) {
  return String(record.guid ?? '');
}
