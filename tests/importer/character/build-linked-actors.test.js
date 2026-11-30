import { describe, it, expect } from 'vitest';
import { buildLinkedActorSources } from '@importer/character/build-linked-actors.js';
import { toImportSummoned } from '@importer/character/build-summoned.js';
import { toImportVehicle } from '@importer/character/build-vehicle.js';

describe('toImportSummoned', () => {
  it('builds a spirit with its critter name, type and bond', () => {
    expect(
      toImportSummoned({
        type: 'spirit',
        name: 'Testelementar',
        crittername: 'Testgeist',
        force: '3',
        services: '2',
        bound: 'True',
        notes: ' Testnotiz ',
        guid: 'spirit-guid',
      })
    ).toEqual({
      actorType: 'spirit',
      name: 'Testgeist',
      key: 'spirit-guid',
      spiritType: 'Testelementar',
      force: 3,
      services: 2,
      bound: true,
      notes: 'Testnotiz',
    });
  });

  it('builds a sprite with rating, tasks and registration (any case)', () => {
    expect(
      toImportSummoned({
        type: 'Sprite',
        name: 'Testkurier',
        force: '4',
        services: '1',
        bound: 'False',
      })
    ).toEqual({
      actorType: 'sprite',
      name: 'Testkurier',
      key: '',
      spriteType: 'Testkurier',
      rating: 4,
      tasks: 1,
      registered: false,
      notes: '',
    });
  });

  it.each([
    [{ name: ' Testelementar ' }, 'Testelementar', 'Testelementar'],
    [{ crittername: '  ' }, 'Unnamed', ''],
    [{}, 'Unnamed', ''],
  ])('names %j %s', (record, name, spiritType) => {
    expect(toImportSummoned({ type: 'spirit', ...record })).toMatchObject({
      name,
      spiritType,
      force: 1,
      services: 0,
      bound: false,
    });
  });
});

describe('toImportVehicle', () => {
  it('builds the vehicle values and its mods with keys', () => {
    expect(
      toImportVehicle({
        name: 'Testdrohne',
        guid: 'drone-guid',
        category: ' Testklasse ',
        body: '2',
        pilot: '3',
        response: '4',
        armor: '1',
        sensor: '2',
        handling: '5',
        speed: '6',
        accel: '7',
        cost: '5000',
        avail: ' 8R ',
        _mods: [
          { name: 'Testreifen', guid: 'tire-guid', rating: '2', slots: '3' },
          { name: 'Testpanzerung' },
        ],
      })
    ).toEqual({
      actorType: 'vehicle',
      name: 'Testdrohne',
      key: 'drone-guid',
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
      items: [
        expect.objectContaining({
          itemType: 'vehicleMod',
          name: 'Testreifen',
          key: 'tire-guid',
          rating: 2,
          slotCost: 3,
        }),
        expect.not.objectContaining({ key: expect.anything() }),
      ],
    });
  });

  it('defaults the values of a bare record', () => {
    expect(toImportVehicle({})).toEqual({
      actorType: 'vehicle',
      name: 'Unnamed Vehicle',
      key: '',
      vehicleType: '',
      body: 3,
      pilot: 1,
      response: 1,
      armor: 0,
      sensor: 1,
      handling: 3,
      speed: 3,
      accel: 2,
      commerce: { cost: 0, availability: '' },
      items: [],
    });
  });
});

describe('buildLinkedActorSources', () => {
  it('lists spirits before vehicles', () => {
    expect(
      buildLinkedActorSources({
        spirits: [{ type: 'spirit', name: 'Testelementar' }],
        vehicles: [{ name: 'Testdrohne' }],
      }).map((entry) => entry.actorType)
    ).toEqual(['spirit', 'vehicle']);
  });

  it('returns nothing for a character without spirits and vehicles', () => {
    expect(buildLinkedActorSources({})).toEqual([]);
  });
});
