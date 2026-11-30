import { lower, parseNumber } from '../mappers/helpers.js';
import { recordGuid } from './record-guid.js';

/**
 * @param {Record<string, unknown>} record
 * @returns {object}
 */
export function toImportSummoned(record) {
  const name =
    String(record.crittername ?? '').trim() ||
    String(record.name ?? '').trim() ||
    'Unnamed';
  const typeName = String(record.name ?? '').trim();
  const level = parseNumber(record.force, 1);
  const services = parseNumber(record.services, 0);
  const bound = lower(record.bound) === 'true';
  const shared = {
    name,
    key: recordGuid(record),
    notes: String(record.notes ?? '').trim(),
  };
  if (lower(record.type) === 'sprite') {
    return {
      ...shared,
      actorType: 'sprite',
      spriteType: typeName,
      rating: level,
      tasks: services,
      registered: bound,
    };
  }
  return {
    ...shared,
    actorType: 'spirit',
    spiritType: typeName,
    force: level,
    services,
    bound,
  };
}
