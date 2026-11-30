import { describe, it, expect } from 'vitest';
import { toActorData } from '@domains/import/to-actor-data.js';
import { ImportValidationError } from '@domains/import/import-validation-error.js';
import { buildDefaultSheetStats } from '@domains/summoned-entity/build-critter.js';

describe('toActorData – spirit', () => {
  it('maps the format onto spirit actor data with default stats', () => {
    expect(
      toActorData({
        actorType: 'spirit',
        name: 'Testgeist',
        image: 'testgeist.webp',
        spiritType: 'Testelementar',
        force: 4,
        services: 2,
        bound: true,
        notes: 'Testnotiz',
      })
    ).toEqual({
      name: 'Testgeist',
      type: 'spirit',
      img: 'testgeist.webp',
      system: {
        force: 4,
        spiritType: 'Testelementar',
        services: 2,
        bound: true,
        notes: 'Testnotiz',
        sheetStats: buildDefaultSheetStats(4, 'spirit'),
      },
    });
  });

  it('defaults force, services and the bond', () => {
    const { img, system } = toActorData({
      actorType: 'spirit',
      name: 'Testgeist',
      spiritType: 'Testelementar',
    });

    expect(img).toBeNull();
    expect(system).toMatchObject({ force: 1, services: 0, bound: false });
  });

  it('raises force and services to their minimum', () => {
    const { system } = toActorData({
      actorType: 'spirit',
      name: 'Testgeist',
      spiritType: 'Testelementar',
      force: 0,
      services: -1,
    });

    expect(system).toMatchObject({ force: 1, services: 0 });
    expect(system.sheetStats).toEqual(buildDefaultSheetStats(1, 'spirit'));
  });
});

describe('toActorData – sprite', () => {
  it('maps rating, tasks and registration onto sprite actor data', () => {
    expect(
      toActorData({
        actorType: 'sprite',
        name: 'Testsprite',
        spriteType: 'Testkurier',
        rating: 3,
        tasks: 1,
        registered: true,
      })
    ).toEqual({
      name: 'Testsprite',
      type: 'sprite',
      img: null,
      system: {
        rating: 3,
        spriteType: 'Testkurier',
        tasks: 1,
        bound: true,
        notes: '',
        sheetStats: buildDefaultSheetStats(3, 'sprite'),
      },
    });
  });

  it('keeps a sprite without type', () => {
    expect(
      toActorData({ actorType: 'sprite', name: 'Testsprite' }).system
    ).toMatchObject({ spriteType: '', rating: 1, tasks: 0, bound: false });
  });
});

describe('toActorData – vehicle', () => {
  it('maps the vehicle values and commerce fields', () => {
    expect(
      toActorData({
        actorType: 'vehicle',
        name: 'Testdrohne',
        vehicleType: 'Testklasse',
        body: 2,
        pilot: 3,
        response: 4,
        armor: 1,
        sensor: 2,
        handling: 5,
        speed: 6,
        accel: 7,
        commerce: { cost: 5000, availability: '8R' },
      })
    ).toEqual({
      name: 'Testdrohne',
      type: 'vehicle',
      img: null,
      system: {
        vehicleType: 'Testklasse',
        body: 2,
        pilot: 3,
        response: 4,
        armor: 1,
        sensor: 2,
        handling: 5,
        speed: 6,
        accel: 7,
        cost: 5000,
        availability: '8R',
      },
    });
  });

  it('defaults the values like a new vehicle', () => {
    expect(
      toActorData({ actorType: 'vehicle', name: 'Testdrohne' }).system
    ).toEqual({
      vehicleType: '',
      body: 3,
      pilot: 1,
      response: 1,
      armor: 0,
      sensor: 1,
      handling: 3,
      speed: 3,
      accel: 2,
      cost: 0,
      availability: '',
    });
  });

  it('rejects a value that is not a number', () => {
    expect(() =>
      toActorData({ actorType: 'vehicle', name: 'Testdrohne', armor: 'abc' })
    ).toThrow(ImportValidationError);
  });
});
