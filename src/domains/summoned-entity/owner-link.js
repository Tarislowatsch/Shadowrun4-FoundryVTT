import { ControlModes } from '@domains/rigging/control-modes.js';

/**
 * @typedef {Readonly<{ ownerField: string, typeField?: string, levelField?: string, bondCountField?: string }>} LinkedActorFields
 */

/** @type {Readonly<Record<'spirit' | 'sprite' | 'vehicle', LinkedActorFields>>} */
export const LINKED_ACTOR_FIELDS = Object.freeze({
  spirit: Object.freeze({
    ownerField: 'ownerUuid',
    typeField: 'spiritType',
    levelField: 'force',
    bondCountField: 'services',
  }),
  sprite: Object.freeze({
    ownerField: 'ownerUuid',
    typeField: 'spriteType',
    levelField: 'rating',
    bondCountField: 'tasks',
  }),
  vehicle: Object.freeze({ ownerField: 'riggerUuid' }),
});

/** @type {Readonly<{ spirit: 'ownerUuid', sprite: 'ownerUuid', vehicle: 'riggerUuid' }>} */
export const OWNER_LINK_FIELDS = Object.freeze(
  Object.fromEntries(
    Object.entries(LINKED_ACTOR_FIELDS).map(([type, { ownerField }]) => [
      type,
      ownerField,
    ])
  )
);

/**
 * @param {import('@documents/index').SR4Actor} actor
 * @returns {Promise<unknown>}
 */
export function unlinkFromOwner(actor) {
  if (actor.type === 'vehicle') {
    return actor.update({
      'system.riggerUuid': '',
      'system.controlMode': ControlModes.AUTONOMOUS,
    });
  }
  return actor.update({ 'system.ownerUuid': '', 'system.bound': false });
}

/**
 * @param {string} ownerUuid
 * @param {Iterable<import('@documents/index').SR4Actor>} [actors]
 * @returns {import('@documents/index').SR4Actor[]}
 */
export function findLinkedActors(ownerUuid, actors = game.actors) {
  if (!ownerUuid) return [];
  return [...actors].filter((a) => {
    const fieldName = OWNER_LINK_FIELDS[a.type];
    return fieldName !== undefined && a.system?.[fieldName] === ownerUuid;
  });
}
