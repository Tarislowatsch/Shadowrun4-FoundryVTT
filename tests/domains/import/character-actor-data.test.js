import { describe, it, expect } from 'vitest';
import { toActorData } from '@domains/import/to-actor-data.js';
import { ImportValidationError } from '@domains/import/import-validation-error.js';
import { IMPORT_VOCABULARY } from '@domains/import/vocabulary.js';

/**
 * @param {object} [extra]
 * @returns {object}
 */
function character(extra = {}) {
  return { actorType: 'character', name: 'Testläufer', ...extra };
}

describe('toActorData – character', () => {
  it('maps the format onto character actor data', () => {
    expect(
      toActorData(
        character({
          image: 'data:image/jpeg;base64,AAAA',
          attributes: { BODY: 3, EDGE: 4, MAGIC: 5 },
          metadata: {
            nuyen: 1200,
            karma: 7,
            totalKarma: 30,
            streetCred: 2,
            notoriety: 1,
            publicAwareness: 3,
            age: 31,
          },
          description: {
            realName: 'Testname',
            metatype: 'Testvolk',
            gender: 'W',
            height: '170',
            weight: '60',
            eyes: 'Grau',
            hair: 'Rot',
            skin: 'Hell',
            bio: 'Testgeschichte',
            notes: 'Testnotiz',
          },
          magic: {
            magician: true,
            adept: true,
            tradition: 'HERMETIC',
            drainAttribute: 'INTUITION',
            powerPoints: 2,
          },
          technomancer: true,
          essenceModifiers: {
            biocompatibility: 'BIOWARE',
            sensitiveSystem: true,
          },
          vision: ['lowLight', 'thermographic'],
          connections: [
            {
              name: 'Testschieber',
              archetype: 'Schieber',
              connection: 3,
              groupConnection: 2,
              loyalty: 4,
              type: 'Contact',
            },
            { name: 'Testfeind', type: 'Enemy' },
          ],
          damage: { physical: 2, stun: 5 },
        })
      )
    ).toEqual({
      name: 'Testläufer',
      type: 'character',
      img: 'data:image/jpeg;base64,AAAA',
      system: {
        sheetStats: { BODY: 3, EDGE: 4, CURRENTEDGE: 4, MAGIC: 5 },
        metaData: {
          nuyen: 1200,
          karma: 7,
          totalKarma: 30,
          streetCred: 2,
          notoriety: 1,
          publicAwareness: 3,
          age: 31,
        },
        descriptionAndNotes: {
          realName: 'Testname',
          metatype: 'Testvolk',
          gender: 'W',
          height: '170',
          weight: '60',
          eyes: 'Grau',
          hair: 'Rot',
          skin: 'Hell',
          bio: 'Testgeschichte',
          notes: 'Testnotiz',
        },
        magic: {
          magician: true,
          adept: true,
          tradition: 'HERMETIC',
          drainAttribute: 'INTUITION',
          spellpower: 3,
          powerPoints: 2,
        },
        technomancy: { technomancer: true },
        biocompatibility: 'BIOWARE',
        sensitiveSystem: true,
        vision: { lowLight: true, thermographic: true },
        connections: {
          c0: {
            name: 'Testschieber',
            archetype: 'Schieber',
            connection: 3,
            groupConnection: 2,
            loyalty: 4,
            type: 'Contact',
            notes: '',
          },
          c1: {
            name: 'Testfeind',
            archetype: '',
            connection: 1,
            groupConnection: 0,
            loyalty: 1,
            type: 'Enemy',
            notes: '',
          },
        },
        conditionMonitor: { physical: { value: 2 }, stun: { value: 5 } },
      },
    });
  });

  it('fills in defaults', () => {
    expect(toActorData(character())).toEqual({
      name: 'Testläufer',
      type: 'character',
      img: null,
      system: {
        sheetStats: {},
        metaData: {
          nuyen: 0,
          karma: 0,
          totalKarma: 0,
          streetCred: 0,
          notoriety: 0,
          publicAwareness: 0,
          age: 25,
        },
        descriptionAndNotes: {
          realName: '',
          metatype: '',
          gender: '',
          height: '',
          weight: '',
          eyes: '',
          hair: '',
          skin: '',
          bio: '',
          notes: '',
        },
        magic: {
          magician: false,
          adept: false,
          tradition: '',
          drainAttribute: 'CHARISMA',
        },
        technomancy: { technomancer: false },
        biocompatibility: '',
        sensitiveSystem: false,
        vision: {},
        connections: {},
        conditionMonitor: { physical: { value: 0 }, stun: { value: 0 } },
      },
    });
  });

  it('leaves out attributes that are not given', () => {
    const { sheetStats } = toActorData(
      character({ attributes: { AGILITY: 4, EDGE: null } })
    ).system;
    expect(sheetStats).toEqual({ AGILITY: 4 });
  });

  it('leaves the magic split out when MAGIC is not given', () => {
    const { magic } = toActorData(
      character({ magic: { adept: true, powerPoints: 3 } })
    ).system;
    expect(magic).not.toHaveProperty('spellpower');
    expect(magic).not.toHaveProperty('powerPoints');
    expect(magic).toMatchObject({ magician: false, adept: true });
  });

  it('ignores an essence attribute', () => {
    const { sheetStats } = toActorData(
      character({ attributes: { ESSENCE: 3 } })
    ).system;
    expect(sheetStats).toEqual({});
  });

  it.each([
    ['HERMETIC', 'LOGIC'],
    ['SHAMANIC', 'CHARISMA'],
    ['', 'CHARISMA'],
  ])(
    'derives the drain attribute of tradition %j as %s',
    (tradition, drainAttribute) => {
      expect(
        toActorData(character({ magic: { magician: true, tradition } })).system
          .magic.drainAttribute
      ).toBe(drainAttribute);
    }
  );

  it.each([
    [{ magician: true }, { spellpower: 5, powerPoints: 0 }],
    [{ adept: true }, { spellpower: 0, powerPoints: 5 }],
    [
      { magician: true, adept: true, powerPoints: 2 },
      { spellpower: 3, powerPoints: 2 },
    ],
    [
      { magician: true, adept: true, powerPoints: 9 },
      { spellpower: 0, powerPoints: 5 },
    ],
    [{ powerPoints: 3 }, { spellpower: 0, powerPoints: 0 }],
  ])('splits Magic 5 for %j', (magic, expected) => {
    expect(
      toActorData(character({ attributes: { MAGIC: 5 }, magic })).system.magic
    ).toMatchObject(expected);
  });

  it('raises connection ratings below 1 to 1', () => {
    const { c0 } = toActorData(
      character({ connections: [{ name: 'Test', connection: 0, loyalty: -2 }] })
    ).system.connections;
    expect(c0).toMatchObject({ connection: 1, loyalty: 1 });
  });

  it.each([
    ['an unknown actor type', { actorType: 'starship' }],
    ['a missing name', { name: '' }],
    ['an unknown tradition', { magic: { tradition: 'Testkult' } }],
    ['an unknown drain attribute', { magic: { drainAttribute: 'BODY' } }],
    ['an unknown vision mode', { vision: ['xray'] }],
    ['an unknown connection type', { connections: [{ type: 'Friend' }] }],
    [
      'an unknown biocompatibility',
      { essenceModifiers: { biocompatibility: 'GENEWARE' } },
    ],
    ['a non-numeric attribute', { attributes: { BODY: 'abc' } }],
    ['a newer format version', { formatVersion: 99 }],
  ])('rejects %s', (_label, extra) => {
    expect(() => toActorData(character(extra))).toThrow(ImportValidationError);
  });

  it('names the character in the error', () => {
    expect(() =>
      toActorData(character({ magic: { tradition: 'Testkult' } }))
    ).toThrow('"Testläufer"');
  });

  it('rejects a source that is not an object', () => {
    expect(() => toActorData(null)).toThrow(ImportValidationError);
  });

  it('lists the new vocabulary', () => {
    expect(IMPORT_VOCABULARY.traditions).toContain('HERMETIC');
    expect(IMPORT_VOCABULARY.traditions).not.toContain('');
    expect(IMPORT_VOCABULARY.drainAttributes).toEqual([
      'LOGIC',
      'CHARISMA',
      'INTUITION',
    ]);
    expect(IMPORT_VOCABULARY.connectionTypes).toEqual(['Contact', 'Enemy']);
    expect(IMPORT_VOCABULARY.visionModes).toEqual([
      'lowLight',
      'thermographic',
      'ultrasound',
      'flareCompensation',
    ]);
    expect(IMPORT_VOCABULARY.biocompatibilityTypes).toEqual([
      'CYBERWARE',
      'BIOWARE',
    ]);
  });
});
