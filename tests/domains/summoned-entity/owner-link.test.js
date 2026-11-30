import { describe, it, expect } from 'vitest';
import {
  LINKED_ACTOR_FIELDS,
  OWNER_LINK_FIELDS,
} from '@domains/summoned-entity/owner-link.js';
import { SR4SpiritData } from '@models/actor/spirit.model.js';
import { SR4SpriteData } from '@models/actor/sprite.model.js';
import { SR4VehicleData } from '@models/actor/vehicle.model.js';

const MODELS = {
  spirit: SR4SpiritData,
  sprite: SR4SpriteData,
  vehicle: SR4VehicleData,
};

describe('LINKED_ACTOR_FIELDS', () => {
  it('covers exactly the linked actor types', () => {
    expect(Object.keys(LINKED_ACTOR_FIELDS)).toEqual(Object.keys(MODELS));
  });

  it.each(Object.entries(LINKED_ACTOR_FIELDS))(
    'names fields of the %s data model',
    (type, fields) => {
      const schema = MODELS[type].defineSchema();
      for (const field of Object.values(fields)) {
        expect(schema).toHaveProperty(field);
      }
    }
  );

  it('derives the owner link fields', () => {
    expect(OWNER_LINK_FIELDS).toEqual({
      spirit: 'ownerUuid',
      sprite: 'ownerUuid',
      vehicle: 'riggerUuid',
    });
    expect(Object.isFrozen(OWNER_LINK_FIELDS)).toBe(true);
  });
});
