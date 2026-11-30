/**
 * @param {any} actor
 */
export function assertVehicle(actor) {
  if (actor.type !== 'vehicle') {
    throw new TypeError(`Not a vehicle: ${actor.type}`);
  }
}
