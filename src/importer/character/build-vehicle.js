import { mappedName, parseNumber } from '../mappers/helpers.js';
import { toImportVehicleModFromCharacter } from '../mappers/mods.js';
import { recordGuid } from './record-guid.js';

/**
 * @param {Record<string, unknown>} record
 * @returns {object}
 */
export function toImportVehicle(record) {
  const mods = /** @type {Array<Record<string, unknown>>} */ (
    record._mods ?? []
  );
  return {
    actorType: 'vehicle',
    name: mappedName(record, 'Unnamed Vehicle'),
    key: recordGuid(record),
    vehicleType: String(record.category ?? '').trim(),
    body: parseNumber(record.body, 3),
    pilot: parseNumber(record.pilot, 1),
    response: parseNumber(record.response, 1),
    armor: parseNumber(record.armor, 0),
    sensor: parseNumber(record.sensor, 1),
    handling: parseNumber(record.handling, 3),
    speed: parseNumber(record.speed, 3),
    accel: parseNumber(record.accel, 2),
    commerce: {
      cost: parseNumber(record.cost, 0),
      availability: String(record.avail ?? '').trim(),
    },
    items: mods.map((mod) => ({
      ...toImportVehicleModFromCharacter(mod),
      ...(recordGuid(mod) ? { key: recordGuid(mod) } : {}),
    })),
  };
}
