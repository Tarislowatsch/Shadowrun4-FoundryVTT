import { ImportCharacter } from '@models/import/import-character.model.js';
import {
  ImportSpirit,
  ImportSprite,
  ImportVehicle,
} from '@models/import/import-linked-actor.model.js';
import { characterActorData } from './character-actor-data.js';
import {
  spiritActorData,
  spriteActorData,
  vehicleActorData,
} from './linked-actor-data.js';
import { resolveImportEntry, validatedImportModel } from './import-source.js';

/**
 * @typedef {import('./character-actor-data.js').ImportedActorData} ImportedActorData
 * @typedef {typeof import('@models/import/import-character.model.js').ImportActor} ImportActorClass
 * @typedef {{ model: ImportActorClass, toData: (model: any) => ImportedActorData }} ImportActorType
 */

/** @type {Readonly<Record<string, ImportActorType>>} */
const IMPORT_ACTOR_TYPES = Object.freeze({
  character: { model: ImportCharacter, toData: characterActorData },
  spirit: { model: ImportSpirit, toData: spiritActorData },
  sprite: { model: ImportSprite, toData: spriteActorData },
  vehicle: { model: ImportVehicle, toData: vehicleActorData },
});

/**
 * @param {object} source
 * @returns {{ model: any, data: ImportedActorData }}
 */
export function importActorModel(source) {
  const { sourceName, entry } = resolveImportEntry(
    source,
    'actorType',
    IMPORT_ACTOR_TYPES
  );
  const model = validatedImportModel(entry.model, source, sourceName);
  return { model, data: entry.toData(model) };
}

/**
 * @param {object} source
 * @returns {ImportedActorData}
 */
export function toActorData(source) {
  return importActorModel(source).data;
}
