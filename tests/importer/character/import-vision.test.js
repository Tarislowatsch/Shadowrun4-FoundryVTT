import { describe, it, expect } from 'vitest';
import {
  metatypeLookupNames,
  toImportCharacterMetatype,
} from '@importer/mappers/index.js';
import { buildImportCharacter } from '@importer/character/build-character.js';
import { useFakeSystemApi } from '../../helpers/fake-system-api.js';

useFakeSystemApi();

describe('metatypeLookupNames', () => {
  it.each([
    {
      label: 'prefers the metavariant over the base metatype',
      character: { metatype: 'Elf', metavariant: 'Night One' },
      expected: ['Night One', 'Elf'],
    },
    {
      label: 'tries the English export name before the localized one',
      character: { metatype: 'Zwerg', metatype_english: 'Dwarf' },
      expected: ['Dwarf', 'Zwerg'],
    },
    {
      label: 'maps German base metatypes without an English export name',
      character: { metatype: 'Zwerg' },
      expected: ['Dwarf', 'Zwerg'],
    },
    {
      label: 'skips empty names',
      character: { metatype: 'Troll', metavariant: '' },
      expected: ['Troll'],
    },
  ])('$label', ({ character, expected }) => {
    expect(metatypeLookupNames(character)).toEqual(expected);
  });
});

describe('toImportCharacterMetatype', () => {
  it('leaves qualities and powers to the template lookup', () => {
    const source = toImportCharacterMetatype({ metatype: 'Elf' });
    expect(source).not.toHaveProperty('qualities');
    expect(source).not.toHaveProperty('powers');
    expect(source).not.toHaveProperty('optionalPowers');
  });

  it('names the template lookup candidates', () => {
    expect(
      toImportCharacterMetatype({ metatype: 'Zwerg' }).templateNames
    ).toEqual(['Dwarf', 'Zwerg']);
  });

  it('maps uppercase attribute limits onto attribute keys', () => {
    expect(
      toImportCharacterMetatype({
        metatype: 'Elf',
        attributeLimits: {
          BOD: { min: '1', max: '6', aug: '9' },
          ESS: { min: '0', max: '6', aug: '6' },
          bod: { min: '9', max: '9', aug: '9' },
        },
      }).attributes
    ).toEqual({
      BODY: { min: 1, max: 6, aug: 9 },
      ESSENCE: { min: 0, max: 6, aug: 6 },
    });
  });

  it('keeps the character guid out of the metatype', () => {
    expect(
      toImportCharacterMetatype({ metatype: 'Elf', guid: 'g-char' })
    ).not.toHaveProperty('key');
  });

  it('builds the import format', () => {
    expect(
      toImportCharacterMetatype({
        metatype: 'Testmensch',
        metavariant: 'Testkauz',
        movement: '10/25',
        attributeLimits: { AGI: { min: '2', max: '7', aug: '10' } },
      })
    ).toEqual({
      itemType: 'metatype',
      name: 'Testkauz',
      baseMetatype: 'Testmensch',
      attributes: { AGILITY: { min: 2, max: 7, aug: 10 } },
      movement: '10/25',
      templateNames: ['Testkauz', 'Testmensch'],
    });
  });

  it('returns null without a metatype', () => {
    expect(toImportCharacterMetatype({ metatype: ' ' })).toBeNull();
    expect(toImportCharacterMetatype({})).toBeNull();
  });
});

/**
 * @param {Array<Record<string, unknown>> | undefined} cyberware
 * @returns {Record<string, boolean>}
 */
function cyberwareVision(cyberware) {
  const { items } = buildImportCharacter({
    character: { name: 'Testlaeufer', metatype: 'Elf' },
    items: cyberware ? { cyberware } : {},
    skills: [],
  });
  return Object.fromEntries(
    items.flatMap((item) => item.vision ?? []).map((mode) => [mode, true])
  );
}

describe('cyberware vision', () => {
  it('treats unnamed cyberware like no cyberware', () => {
    expect(cyberwareVision([{}])).toEqual(cyberwareVision(undefined));
  });

  it('reads vision modes from cyberware and its options', () => {
    expect(
      cyberwareVision([
        {
          name: 'Cybereyes Basic System Rating 2',
          _children: [
            { name: 'Image Link' },
            { name: 'Flare Compensation' },
            { name: 'Testsicht', name_english: 'Thermographic Vision' },
          ],
        },
        { name: 'Wired Reflexes Rating 1' },
      ])
    ).toEqual({ flareCompensation: true, thermographic: true });
  });

  it('reads low-light vision from cat eyes exported as cyberware', () => {
    expect(
      cyberwareVision([{ name: "Cat's Eyes", category: 'Basic' }])
    ).toEqual({ lowLight: true });
  });

  it('recognises German cyberware names', () => {
    expect(
      cyberwareVision([
        {
          name: 'Cyberaugen Stufe 2',
          _children: [{ name: 'Infrarotsicht' }, { name: 'Blitzkompensation' }],
        },
      ])
    ).toEqual({ thermographic: true, flareCompensation: true });
  });

  it('ignores cyberware options that are imported as weapons', () => {
    expect(
      cyberwareVision([
        {
          name: 'Test Arm',
          _children: [{ name: 'Thermographic Vision', weaponguid: 'g-weapon' }],
        },
      ])
    ).toEqual({});
  });

  it('returns no modes without cyberware', () => {
    expect(cyberwareVision(undefined)).toEqual({});
  });

  it('puts the vision modes on the implant that grants them', () => {
    const { items } = buildImportCharacter({
      character: { name: 'Bodyguard', metatype: 'Elf' },
      items: {
        cyberware: [
          {
            name: 'Cybereyes Rating 1',
            _children: [{ name: 'Ultrasound Sensor' }],
          },
        ],
      },
      skills: [],
    });
    expect(items.map(({ name, vision }) => [name, vision])).toEqual([
      ['Elf', undefined],
      ['Cybereyes Rating 1', undefined],
      ['Ultrasound Sensor', ['ultrasound']],
    ]);
  });
});
