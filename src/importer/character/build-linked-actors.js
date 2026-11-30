import { toImportSummoned } from './build-summoned.js';
import { toImportVehicle } from './build-vehicle.js';

/**
 * @param {Pick<import('./parse-character.js').ParsedCharacter, 'spirits' | 'vehicles'>} parsed
 * @returns {object[]}
 */
export function buildLinkedActorSources(parsed) {
  return [
    ...(parsed.spirits ?? []).map(toImportSummoned),
    ...(parsed.vehicles ?? []).map(toImportVehicle),
  ];
}
