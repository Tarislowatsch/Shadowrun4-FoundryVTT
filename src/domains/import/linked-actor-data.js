import { buildDefaultSheetStats } from '@domains/summoned-entity/build-critter.js';

/**
 * @typedef {import('@models/import/import-linked-actor.model.js').ImportSpirit} ImportSpirit
 * @typedef {import('@models/import/import-linked-actor.model.js').ImportSprite} ImportSprite
 * @typedef {import('@models/import/import-linked-actor.model.js').ImportVehicle} ImportVehicle
 * @typedef {import('./character-actor-data.js').ImportedActorData} ImportedActorData
 */

/**
 * @param {ImportSpirit} spirit
 * @returns {ImportedActorData}
 */
export function spiritActorData(spirit) {
  return {
    name: spirit.name,
    type: 'spirit',
    img: spirit.image || null,
    system: {
      force: spirit.force,
      spiritType: spirit.spiritType,
      services: spirit.services,
      bound: spirit.bound,
      notes: spirit.notes,
      sheetStats: buildDefaultSheetStats(spirit.force),
    },
  };
}

/**
 * @param {ImportSprite} sprite
 * @returns {ImportedActorData}
 */
export function spriteActorData(sprite) {
  return {
    name: sprite.name,
    type: 'sprite',
    img: sprite.image || null,
    system: {
      rating: sprite.rating,
      spriteType: sprite.spriteType,
      tasks: sprite.tasks,
      bound: sprite.registered,
      notes: sprite.notes,
      sheetStats: buildDefaultSheetStats(sprite.rating, 'sprite'),
    },
  };
}

/**
 * @param {ImportVehicle} vehicle
 * @returns {ImportedActorData}
 */
export function vehicleActorData(vehicle) {
  return {
    name: vehicle.name,
    type: 'vehicle',
    img: vehicle.image || null,
    system: {
      vehicleType: vehicle.vehicleType,
      body: vehicle.body,
      pilot: vehicle.pilot,
      response: vehicle.response,
      armor: vehicle.armor,
      sensor: vehicle.sensor,
      handling: vehicle.handling,
      speed: vehicle.speed,
      accel: vehicle.accel,
      cost: vehicle.commerce.cost,
      availability: vehicle.commerce.availability,
    },
  };
}
