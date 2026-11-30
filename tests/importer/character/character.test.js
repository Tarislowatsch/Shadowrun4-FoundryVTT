import { describe, it, expect, vi } from 'vitest';
import {
  toImportCharacterSkill,
  toImportCharacter,
  toImportConnections,
  parseConnectionRating,
} from '@importer/mappers/index.js';
import { buildImportCharacter } from '@importer/character/build-character.js';
import { useFakeSystemApi } from '../../helpers/fake-system-api.js';

useFakeSystemApi();

const baseCharacter = {
  name: 'Daryl Higgins',
  metatype: 'Dwarf',
  sex: 'M',
  height: '1,23m',
  weight: '58kg',
  eyes: 'Braun',
  hair: 'Braun',
  skin: 'Weiss',
  background: 'A quiet dwarf.',
  gamenotes: '30% discount.',
  nuyen: '25711',
  karma: '17',
  totalkarma: '33',
  totalstreetcred: '7',
  totalnotoriety: '4',
  totalpublicawareness: '3',
  age: '42',
  magician: 'True',
  adept: 'False',
  technomancer: 'False',
  tradition: 'Shamanic',
  drain: 'WIL + CHA (11)',
  physicalcmfilled: '0',
  stuncmfilled: '2',
  attributes: {
    BOD: '3',
    AGI: '2',
    REA: '2',
    STR: '3',
    CHA: '5',
    INT: '3',
    LOG: '1',
    WIL: '5',
    EDG: '3',
    MAG: '5',
    ESS: '6',
  },
};

describe('toImportCharacter details', () => {
  it('leaves the essence attribute out', () => {
    const { attributes } = toImportCharacter(baseCharacter);
    expect(attributes).toMatchObject({ BODY: 3, EDGE: 3, MAGIC: 5 });
    expect(attributes).not.toHaveProperty('ESSENCE');
  });

  it.each([
    [{ magician: 'False', adept: 'True' }, 0],
    [{ adept: 'True', powerpoints: '2' }, 2],
    [{ adept: 'True' }, 0],
    [{ adept: 'True', powerpoints: '9' }, 9],
  ])(
    'passes the Chummer power points of %j on to the system',
    (overrides, powerPoints) => {
      const { magic } = toImportCharacter({ ...baseCharacter, ...overrides });
      expect(magic.powerPoints).toBe(powerPoints);
    }
  );

  it.each([
    ['True', true],
    ['False', false],
  ])('reads technomancer %s as %s', (raw, expected) => {
    expect(
      toImportCharacter({ ...baseCharacter, technomancer: raw }).technomancer
    ).toBe(expected);
  });

  it('leaves the image empty when no mugshot is present', () => {
    expect(toImportCharacter(baseCharacter).image).toBe('');
  });

  it('resolves hermetic drain to logic', () => {
    const { magic } = toImportCharacter({
      ...baseCharacter,
      tradition: 'Hermetic',
      drain: 'WIL + LOG (10)',
    });
    expect(magic.tradition).toBe('HERMETIC');
    expect(magic.drainAttribute).toBe('LOGIC');
  });

  it.each([
    ['Hermetisch', 'HERMETIC'],
    ['Schamanisch', 'SHAMANIC'],
    ['Wicca (Gardner)', 'GARDNERIAN_WICCA'],
    ['Wicca (Göttlich)', 'GODDESS_WICCA'],
    ['Chaosmagie', 'CHAOS_MAGIC'],
    ['Druidisch', 'DRUIDIC'],
    ['Schwarze Magie', 'BLACK_MAGIC'],
    ['Pfad des Rades', 'PATH_OF_THE_WHEEL'],
    ['Shintō', 'SHINTO'],
    ['trad. Hexenkunst', 'WITCHCRAFT'],
    ['Zarathustrisch', 'ZOROASTRIAN'],
    ['Buddistisch', 'BUDDHIST'],
    ['Buddhistisch', 'BUDDHIST'],
  ])('resolves the German tradition name %j to %j', (tradition, expected) => {
    expect(
      toImportCharacter({ ...baseCharacter, tradition }).magic.tradition
    ).toBe(expected);
  });

  it.each([
    ['Shamanic', 'SHAMANIC'],
    ['Goddess Wicca', 'GODDESS_WICCA'],
    ['Path of the Wheel', 'PATH_OF_THE_WHEEL'],
    ['christian theurgy', 'CHRISTIAN_THEURGY'],
    ['  Voodoo  ', 'VOODOO'],
    ['Wuxing', 'WUXING'],
    ['Path  of   the Wheel', 'PATH_OF_THE_WHEEL'],
  ])('resolves the English tradition name %j to %j', (tradition, expected) => {
    expect(
      toImportCharacter({ ...baseCharacter, tradition }).magic.tradition
    ).toBe(expected);
  });

  it('prefers the English tradition field over the localized one', () => {
    const { magic } = toImportCharacter({
      ...baseCharacter,
      tradition: 'Unbekannte Tradition',
      tradition_english: 'Norse',
    });
    expect(magic.tradition).toBe('NORSE');
  });

  it.each(['', 'Test Unknown Tradition', 'None'])(
    'leaves the unknown tradition %j empty',
    (tradition) => {
      expect(
        toImportCharacter({ ...baseCharacter, tradition }).magic.tradition
      ).toBe('');
    }
  );

  it('prefers the alias as the actor name and falls back to the real name', () => {
    expect(toImportCharacter({ ...baseCharacter, alias: 'Jenkins' }).name).toBe(
      'Jenkins'
    );
    expect(toImportCharacter({ ...baseCharacter, alias: '   ' }).name).toBe(
      'Daryl Higgins'
    );
  });

  it('defaults essence modifiers to neutral', () => {
    expect(toImportCharacter(baseCharacter).essenceModifiers).toEqual({
      biocompatibility: '',
      sensitiveSystem: false,
    });
  });
});

describe('parseConnectionRating', () => {
  it.each([
    ['1 (3)', 1, 3],
    ['4', 4, 0],
  ])('parses "%s"', (raw, connection, groupConnection) => {
    expect(parseConnectionRating(raw)).toEqual({ connection, groupConnection });
  });
});

describe('toImportConnections', () => {
  it('splits the archetype and maps the connection type', () => {
    expect(
      toImportConnections([
        {
          name: 'Testschieber (Schieber)',
          connection: '1 (3)',
          loyalty: '2',
          type: 'Contact',
        },
        { name: 'Testfeind', connection: '1', loyalty: '1', type: 'Enemy' },
      ])
    ).toEqual([
      {
        name: 'Testschieber',
        archetype: 'Schieber',
        connection: 1,
        groupConnection: 3,
        loyalty: 2,
        type: 'Contact',
      },
      {
        name: 'Testfeind',
        archetype: '',
        connection: 1,
        groupConnection: 0,
        loyalty: 1,
        type: 'Enemy',
      },
    ]);
  });

  it('returns an empty list when there are no contacts', () => {
    expect(toImportConnections(undefined)).toEqual([]);
    expect(toImportConnections([])).toEqual([]);
  });
});

describe('toImportCharacter', () => {
  it('builds the import format', () => {
    expect(
      toImportCharacter(
        { ...baseCharacter, mugshotbase64: 'QUJD', powerpoints: '2' },
        { biocompatibility: 'BIOWARE', sensitiveSystem: true }
      )
    ).toEqual({
      actorType: 'character',
      name: 'Daryl Higgins',
      image: 'data:image/jpeg;base64,QUJD',
      attributes: {
        BODY: 3,
        AGILITY: 2,
        REACTION: 2,
        STRENGTH: 3,
        CHARISMA: 5,
        INTUITION: 3,
        LOGIC: 1,
        WILLPOWER: 5,
        EDGE: 3,
        MAGIC: 5,
      },
      metadata: {
        nuyen: 25711,
        karma: 17,
        totalKarma: 33,
        streetCred: 7,
        notoriety: 4,
        publicAwareness: 3,
        age: 42,
      },
      description: {
        metatype: 'Dwarf',
        gender: 'M',
        height: '1,23m',
        weight: '58kg',
        eyes: 'Braun',
        hair: 'Braun',
        skin: 'Weiss',
        bio: 'A quiet dwarf.',
        notes: '30% discount.',
      },
      magic: {
        magician: true,
        adept: false,
        tradition: 'SHAMANIC',
        drainAttribute: 'CHARISMA',
        powerPoints: 2,
      },
      technomancer: false,
      essenceModifiers: { biocompatibility: 'BIOWARE', sensitiveSystem: true },
      connections: [],
      damage: { physical: 0, stun: 2 },
    });
  });

  it('leaves the drain attribute to the system when the source names none', () => {
    expect(
      toImportCharacter({ ...baseCharacter, drain: '' }).magic.drainAttribute
    ).toBe('');
  });

  it('falls back to placeholder texts and the default age', () => {
    const data = toImportCharacter({});
    expect(data.name).toBe('Imported Character');
    expect(data.image).toBe('');
    expect(data.description).toMatchObject({
      metatype: 'Human',
      gender: 'Unknown',
    });
    expect(data.metadata.age).toBe(25);
    expect(data.magic.powerPoints).toBe(0);
  });
});

describe('toImportCharacterSkill', () => {
  it('maps a knowledge skill with rating and category', () => {
    const skill = toImportCharacterSkill({
      name: 'Moonshine',
      knowledge: 'True',
      skillcategory: 'Interest',
      attribute: 'INT',
      rating: '2',
      spec: '',
    });
    expect(skill).toEqual({
      itemType: 'skill',
      name: 'Moonshine',
      skillType: 'knowledge',
      attribute: 'INTUITION',
      category: 'HOBBY',
      group: '',
      rating: 2,
      specialization: '',
      source: { book: '', page: '' },
    });
  });

  it('fills defaults for an empty record', () => {
    expect(toImportCharacterSkill({})).toEqual({
      itemType: 'skill',
      name: 'Unnamed Skill',
      skillType: 'active',
      attribute: '',
      category: 'MISC',
      group: '',
      rating: 0,
      specialization: '',
      source: { book: '', page: '' },
    });
  });

  it('keeps the specialization and source of a skill', () => {
    expect(
      toImportCharacterSkill({
        name: 'Testkunde',
        knowledge: 'True',
        spec: 'Testgebiet',
        source: 'TB',
        page: '5',
      })
    ).toMatchObject({
      specialization: 'Testgebiet',
      source: { book: 'TB', page: '5' },
    });
  });
});

/**
 * @param {{ items?: object[] }} data
 * @param {string} itemType
 * @returns {object[]}
 */
const ofType = (data, itemType) =>
  data.items.filter((i) => i.itemType === itemType);

/**
 * @param {{ items?: object[] }} data
 * @param {string} name
 * @returns {object | undefined}
 */
const named = (data, name) => data.items.find((i) => i.name === name);

describe('buildImportCharacter', () => {
  const parsed = {
    character: baseCharacter,
    items: {
      weapon: [
        {
          name: 'Remington 990',
          type: 'Ranged',
          category: 'Shotguns',
          damage: '9P(f)',
          ammo: '8(m)',
          mode: 'SA',
        },
      ],
      spell: [{ name: 'Manabolt', category: 'Combat', type: 'M' }],
    },
    skills: [
      { name: 'Spellcasting', knowledge: 'False', rating: '5', spec: '' },
      { name: 'Longarms', knowledge: 'False', rating: '2', spec: 'Shotguns' },
      {
        name: 'Moonshine',
        knowledge: 'True',
        skillcategory: 'Interest',
        attribute: 'INT',
        rating: '2',
      },
    ],
  };

  it('produces the character with its items and skills', () => {
    const data = buildImportCharacter(parsed);
    expect(data).toMatchObject({
      actorType: 'character',
      name: 'Daryl Higgins',
      linkedActors: [],
    });
    expect(named(data, 'Remington 990')).toMatchObject({
      itemType: 'weapon',
      kind: 'ranged',
    });
    expect(named(data, 'Manabolt').itemType).toBe('spell');
    expect(named(data, 'Spellcasting')).toMatchObject({
      itemType: 'skill',
      skillType: 'active',
      rating: 5,
    });
    expect(named(data, 'Longarms')).toMatchObject({
      rating: 2,
      specialization: 'Shotguns',
    });
    expect(named(data, 'Moonshine')).toMatchObject({
      itemType: 'skill',
      skillType: 'knowledge',
      rating: 2,
    });
  });

  it('puts the metatype first and the skills last', () => {
    expect(buildImportCharacter(parsed).items.map((i) => i.itemType)).toEqual([
      'metatype',
      'weapon',
      'spell',
      'skill',
      'skill',
      'skill',
    ]);
  });

  it('leaves built-in mods to the character attachments', () => {
    const data = buildImportCharacter({
      ...parsed,
      items: {
        weapon: [
          {
            name: 'Test Carbine',
            type: 'Ranged',
            category: 'Assault Rifles',
            accessories: ['Test Stock text', 'Test Sight text'],
          },
        ],
      },
    });
    expect(named(data, 'Test Carbine').builtInMods).toEqual([]);
  });

  it('names the canonical English skill of German and cognate skill names', () => {
    const data = buildImportCharacter({
      character: baseCharacter,
      items: {},
      skills: [
        {
          name: 'Schnellfeuerwaffen',
          knowledge: 'False',
          rating: '6',
          spec: 'Sturmgewehre',
        },
        { name: 'Klingenwaffen', knowledge: 'False', rating: '3', spec: '' },
        { name: 'Computer', knowledge: 'False', rating: '2', spec: '' },
        {
          name: 'Mafiastrukturen',
          knowledge: 'True',
          rating: '5',
          attribute: 'INT',
          skillcategory: 'Straßenwissen',
          skillcategory_english: 'Street',
        },
      ],
    });

    expect(named(data, 'Schnellfeuerwaffen')).toMatchObject({
      canonicalName: 'Automatics',
      rating: 6,
      specialization: 'Sturmgewehre',
    });
    expect(named(data, 'Klingenwaffen')).toMatchObject({
      canonicalName: 'Blades',
      rating: 3,
    });
    expect(named(data, 'Computer').rating).toBe(2);
    expect(named(data, 'Mafiastrukturen')).toMatchObject({
      skillType: 'knowledge',
      category: 'STREET',
      rating: 5,
    });
    expect(named(data, 'Mafiastrukturen')).not.toHaveProperty('canonicalName');
  });

  it('names no canonical skill for an active skill without translation', () => {
    const data = buildImportCharacter({
      character: baseCharacter,
      items: {},
      skills: [
        { name: 'Bogenschützerei', knowledge: 'False', rating: '4', spec: '' },
      ],
    });

    expect(named(data, 'Bogenschützerei')).toMatchObject({
      skillType: 'active',
      rating: 4,
    });
    expect(named(data, 'Bogenschützerei')).not.toHaveProperty('canonicalName');
  });

  it('keeps space-separated Chummer names for the system to match', () => {
    const data = buildImportCharacter({
      character: baseCharacter,
      items: {},
      skills: [
        {
          name: 'Pilot Ground Craft',
          knowledge: 'False',
          rating: '4',
          spec: 'Wheeled',
        },
      ],
    });

    expect(named(data, 'Pilot Ground Craft')).toMatchObject({
      rating: 4,
      specialization: 'Wheeled',
    });
  });

  it('reads biocompatibility and keeps the exported cyberware essence', () => {
    const data = buildImportCharacter({
      character: baseCharacter,
      items: {
        quality: [{ name: 'Biokompatibilität (Cyberware)' }],
        cyberware: [
          {
            name: 'Wired Reflexes',
            ess: '1.8',
            grade: 'Standard',
            improvementsource: 'Cyberware',
          },
        ],
      },
      skills: [],
    });
    expect(data.essenceModifiers.biocompatibility).toBe('CYBERWARE');
    expect(named(data, 'Wired Reflexes')).toMatchObject({
      implantType: 'CYBERWARE',
      essence: 1.8,
    });
  });

  it('keys entries by their guid and refers to keyless hosts by position', () => {
    const data = buildImportCharacter({
      character: baseCharacter,
      items: {
        gear: [
          { name: 'Test Torch', category: 'Test Gear', guid: 'gear-guid' },
          { name: 'Test Torch', category: 'Test Gear' },
        ],
        weapon: [
          {
            name: 'Test Pistol',
            type: 'Ranged',
            category: 'Heavy Pistols',
            _weaponMods: [{ name: 'Test Sight', guid: 'mod-guid' }],
          },
        ],
      },
      skills: [{ name: 'Test Lore', knowledge: 'True', rating: '2' }],
    });

    expect(
      data.items.map(({ itemType, key, ref, attachedTo }) => ({
        itemType,
        key,
        ref,
        attachedTo,
      }))
    ).toEqual([
      { itemType: 'metatype' },
      { itemType: 'weapon', ref: 'weapon#0' },
      { itemType: 'gear', key: 'gear-guid' },
      { itemType: 'gear' },
      { itemType: 'weaponMod', key: 'mod-guid', attachedTo: 'weapon#0' },
      { itemType: 'skill' },
    ]);
  });

  it('builds only the metatype for a character without items', () => {
    const data = buildImportCharacter({ character: baseCharacter, skills: [] });
    expect(data.items.map((i) => i.itemType)).toEqual(['metatype']);
  });

  it('attaches the weapon mods of each weapon to it', () => {
    const data = buildImportCharacter({
      character: baseCharacter,
      items: {
        weapon: [
          {
            name: 'Test Rifle',
            type: 'Ranged',
            category: 'Assault Rifles',
            damage: '7P',
            ammo: '30(c)',
            mode: 'SA/BF/FA',
            _weaponMods: [
              {
                name: 'Test Vent',
                slots: '1',
                rc: '3',
                source: 'TST',
                page: '1',
              },
              {
                name: 'Test Grip',
                rc: '1',
                mount: 'Under',
                conceal: '0',
                source: 'TST',
                page: '2',
              },
            ],
          },
          {
            name: 'Test Machine Pistol',
            type: 'Ranged',
            category: 'Machine Pistols',
            damage: '5P',
            ammo: '32(c)',
            mode: 'SA/BF',
            _weaponMods: [
              {
                name: 'Test Vent',
                slots: '1',
                rc: '3',
                source: 'TST',
                page: '1',
              },
            ],
          },
        ],
      },
      skills: [],
    });

    expect(ofType(data, 'weapon').map(({ name, ref }) => [name, ref])).toEqual([
      ['Test Rifle', 'weapon#0'],
      ['Test Machine Pistol', 'weapon#1'],
    ]);
    expect(
      ofType(data, 'weaponMod').map(({ name, slotCost, attachedTo }) => [
        name,
        slotCost,
        attachedTo,
      ])
    ).toEqual([
      ['Test Vent', 1, 'weapon#0'],
      ['Test Grip', 0, 'weapon#0'],
      ['Test Vent', 1, 'weapon#1'],
    ]);
    expect(ofType(data, 'weaponMod').every((m) => m.installed)).toBe(true);
  });

  it('attaches the mods of same-named weapons to their own weapon', () => {
    const twin = {
      name: 'Test Pistol',
      type: 'Ranged',
      category: 'Heavy Pistols',
      damage: '5P',
      ammo: '15(c)',
      mode: 'SA',
      _weaponMods: [{ name: 'Test Sight', source: 'TST', page: '1' }],
    };
    const data = buildImportCharacter({
      character: baseCharacter,
      items: { weapon: [twin, twin] },
      skills: [],
    });

    expect(ofType(data, 'weaponMod').map((m) => m.attachedTo)).toEqual([
      'weapon#0',
      'weapon#1',
    ]);
  });

  it('names unnamed and padded weapons like the created items', () => {
    const weapon = (name) => ({
      name,
      type: 'Ranged',
      category: 'Heavy Pistols',
      damage: '5P',
    });
    const data = buildImportCharacter({
      character: baseCharacter,
      items: { weapon: [weapon(''), weapon(undefined), weapon(' Test ')] },
      skills: [],
    });

    expect(ofType(data, 'weapon').map((i) => i.name)).toEqual([
      'Unnamed Weapon',
      'Unnamed Weapon',
      'Test',
    ]);
  });

  it('gives weapons without mods no ref', () => {
    const data = buildImportCharacter(parsed);
    expect(ofType(data, 'weaponMod')).toEqual([]);
    expect(named(data, 'Remington 990')).not.toHaveProperty('ref');
  });
});

describe('buildImportCharacter mentor spirits', () => {
  /**
   * @param {object} parsed
   * @returns {object[]}
   */
  const mentorsOf = (parsed) =>
    ofType(buildImportCharacter({ skills: [], ...parsed }), 'mentor');

  it('maps a <mentorspirit> collection entry to a mentor', () => {
    const [mentor] = mentorsOf({
      character: baseCharacter,
      items: {
        mentorspirit: [
          {
            name: 'Sun',
            category: 'Other',
            advantage: '+2 dice for Combat spells',
            _bonus: [{ kind: 'spellcategory', name: 'Combat', val: 2 }],
            _choices: [],
          },
        ],
      },
    });

    expect(mentor).toMatchObject({
      name: 'Sun',
      advantage: '+2 dice for Combat spells',
    });
    expect(mentor.modifiers).toHaveLength(1);
  });

  it('falls back to a minimal mentor from a leaf character.mentorspirit string', () => {
    expect(
      mentorsOf({
        character: { ...baseCharacter, mentorspirit: 'Cat' },
        items: {},
      })
    ).toEqual([{ itemType: 'mentor', name: 'Cat', category: 'Other' }]);
  });

  it('falls back to a minimal mentor derived from a "Mentor Spirit (Name)" Quality', () => {
    const data = buildImportCharacter({
      character: baseCharacter,
      items: {
        quality: [{ name: 'Mentor Spirit (Bear)', qualitytype: 'Positive' }],
      },
      skills: [],
    });

    expect(ofType(data, 'mentor')).toEqual([
      { itemType: 'mentor', name: 'Bear', category: 'Other' },
    ]);
    expect(named(data, 'Mentor Spirit (Bear)').itemType).toBe('quality');
  });

  it.each([
    ['Mentor Spirit', 'Other'],
    ['Schutzpatron', 'Other'],
    ['Paragon', 'Resonance'],
  ])(
    'reads the mentor from the extra of a "%s" Quality',
    (qualityName, category) => {
      const [mentor] = mentorsOf({
        character: baseCharacter,
        items: {
          quality: [
            { name: qualityName, extra: ' Gecko ', qualitytype: 'Positive' },
          ],
        },
      });

      expect(mentor).toMatchObject({ name: 'Gecko', category });
    }
  );

  it.each([
    ['an empty extra', { name: 'Mentor Spirit', extra: '' }],
    ['a blank extra', { name: 'Mentor Spirit', extra: '   ' }],
    ['no extra', { name: 'Mentor Spirit' }],
    ['no name', { extra: 'Gecko' }],
    [
      'a name that only starts with it',
      { name: 'Paragon Rivalry', extra: 'X' },
    ],
    ['a name that only ends with it', { name: 'Ex-Mentor Spirit', extra: 'X' }],
  ])('creates no mentor from a Quality with %s', (_label, quality) => {
    expect(
      mentorsOf({
        character: baseCharacter,
        items: { quality: [{ ...quality, qualitytype: 'Positive' }] },
      })
    ).toEqual([]);
  });

  it('trims the Quality name before matching it', () => {
    const [mentor] = mentorsOf({
      character: baseCharacter,
      items: {
        quality: [
          { name: ' Mentor Spirit ', extra: 'Gecko', qualitytype: 'Positive' },
        ],
      },
    });

    expect(mentor?.name).toBe('Gecko');
  });

  it('derives the Resonance category from a "Paragon (Name)" Quality', () => {
    const [mentor] = mentorsOf({
      character: baseCharacter,
      items: {
        quality: [{ name: 'Paragon (Shooter)', qualitytype: 'Positive' }],
      },
    });

    expect(mentor).toMatchObject({ name: 'Shooter', category: 'Resonance' });
  });

  it('falls back to a minimal mentor from the German "Schutzpatron (Name)" Quality', () => {
    const [mentor] = mentorsOf({
      character: baseCharacter,
      items: {
        quality: [{ name: 'Schutzpatron (Bär)', qualitytype: 'Positive' }],
      },
    });

    expect(mentor).toMatchObject({ name: 'Bär', category: 'Other' });
  });

  it('resolves German mentorspirit categories', () => {
    const [mentor] = mentorsOf({
      character: baseCharacter,
      items: {
        mentorspirit: [
          { name: 'Wolf', category: 'Tier', _bonus: [], _choices: [] },
        ],
      },
    });

    expect(mentor.category).toBe('Animal');
  });

  it('skips both fallbacks when a <mentorspirit> item is already present', () => {
    const mentors = mentorsOf({
      character: { ...baseCharacter, mentorspirit: 'Cat' },
      items: {
        mentorspirit: [
          { name: 'Sun', category: 'Other', _bonus: [], _choices: [] },
        ],
      },
    });

    expect(mentors.map((m) => m.name)).toEqual(['Sun']);
  });

  it('creates no mentor when there is no fallback source', () => {
    expect(mentorsOf({ character: baseCharacter, items: {} })).toEqual([]);
  });

  it('adds an attribute maximum modifier to an "Exceptional Attribute" Quality', () => {
    const data = buildImportCharacter({
      character: baseCharacter,
      items: {
        quality: [
          { name: 'Exceptional Attribute (BOD)', qualitytype: 'Positive' },
        ],
      },
      skills: [],
    });

    expect(named(data, 'Exceptional Attribute (BOD)').modifiers).toEqual([
      { target: 'attributeMaximum', key: 'BODY', value: 1 },
    ]);
  });
});

describe('buildImportCharacter fallbacks', () => {
  it('maps cyberware with a bioware improvement source as bioware', () => {
    const data = buildImportCharacter({
      character: {},
      items: {
        cyberware: [
          { name: 'Test Gland', improvementsource: 'Bioware', ess: '0.2' },
          { name: 'Test Arm', improvementsource: 'Cyberware', ess: '1' },
        ],
      },
    });
    expect(data.items.map((i) => [i.name, i.implantType])).toEqual([
      ['Test Gland', 'BIOWARE'],
      ['Test Arm', 'CYBERWARE'],
    ]);
  });

  it('translates localized ammo weapon categories via the weapons', () => {
    const ammo = { name: 'Ammo: Test Shells', category: 'Ammunition' };
    const data = buildImportCharacter({
      character: {},
      items: {
        weapon: [
          {
            name: 'Test Gun',
            category: 'Testflinten',
            category_english: 'Shotguns',
          },
          {
            name: 'Test Same',
            category: 'Pistols',
            category_english: 'Pistols',
          },
          { name: 'Test Bare', category: 'Testwaffen' },
          { name: 'Test Uncategorized' },
        ],
        gear: [{ ...ammo, extra: 'Testflinten' }],
      },
    });
    expect(ofType(data, 'ammo')[0].weaponCategory).toBe('SHOTGUNS');
  });

  it('keeps a specialization without rating and skips unrated or unnamed skills', () => {
    const data = buildImportCharacter({
      character: {},
      skills: [
        { name: 'Longarms', rating: '0', spec: ' Test Spec ' },
        { name: 'Pistols' },
        { rating: '3' },
      ],
    });
    expect(ofType(data, 'skill')).toEqual([
      expect.objectContaining({
        name: 'Longarms',
        rating: 0,
        specialization: 'Test Spec',
      }),
    ]);
  });

  it('builds a character without metatype or skills', () => {
    expect(buildImportCharacter({ character: {} }).items).toEqual([]);
  });
});

describe('buildImportCharacter nested items', () => {
  const NO_WEAPON = '00000000-0000-0000-0000-000000000000';
  const build = (items) =>
    buildImportCharacter({ character: baseCharacter, items, skills: [] });

  it('imports cyberware options as implants without own essence', () => {
    const data = build({
      cyberware: [
        {
          name: 'Test Eyes',
          ess: '0.3',
          capacity: '8',
          grade: 'Alpha',
          guid: 'g-eyes',
          _children: [
            {
              name: 'Test Optic',
              ess: '0.1',
              capacity: '[2]',
              grade: 'Alpha',
              rating: '0',
              guid: 'g-optic',
              weaponguid: NO_WEAPON,
            },
          ],
        },
      ],
    });

    const implants = ofType(data, 'implant');
    expect(implants.map((i) => i.name)).toEqual(['Test Eyes', 'Test Optic']);
    expect(implants[0]).toMatchObject({
      key: 'g-eyes',
      essence: 0.3,
      grade: 'ALPHA',
    });
    expect(implants[1]).toMatchObject({
      key: 'g-optic',
      essence: 0,
      capacity: 2,
      grade: 'ALPHA',
      implantType: 'CYBERWARE',
      attachedTo: 'g-eyes',
      installed: true,
    });
  });

  it.each(['cyberware', 'bioware'])(
    'marks the essence of %s with an unknown essence as missing',
    (tag) => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const data = build({
        [tag]: [{ name: 'Test Odd', ess: 'Rating * ?', guid: 'g-odd' }],
      });

      expect(named(data, 'Test Odd')).toMatchObject({
        key: 'g-odd',
        essence: null,
      });
      warn.mockRestore();
    }
  );

  it.each(['cyberware', 'bioware'])(
    'imports %s without essence field with essence 0',
    (tag) => {
      const warn = vi.spyOn(console, 'warn');
      const data = build({ [tag]: [{ name: 'Test Ware' }] });

      expect(named(data, 'Test Ware').essence).toBe(0);
      expect(warn).not.toHaveBeenCalled();
      warn.mockRestore();
    }
  );

  it('ignores the essence of an option, even an unknown one', () => {
    const data = build({
      cyberware: [
        {
          name: 'Test Eyes',
          ess: '0.2',
          guid: 'g-eyes',
          _children: [
            {
              name: 'Test Optic',
              ess: 'Rating * ?',
              guid: 'g-optic',
              weaponguid: NO_WEAPON,
            },
          ],
        },
      ],
    });

    expect(named(data, 'Test Optic').essence).toBe(0);
  });

  it.each([
    [
      'weapon',
      { type: 'Ranged', _weaponMods: [{ guid: 'm1' }] },
      'Unnamed Weapon',
      'Unnamed Weapon Mod',
    ],
    [
      'armor',
      { _armorMods: [{ guid: 'm1' }] },
      'Unnamed Armor',
      'Unnamed Armor Mod',
    ],
    [
      'cyberware',
      { ess: '0.1', _children: [{ guid: 'm1', weaponguid: NO_WEAPON }] },
      'Unnamed Implant',
      'Unnamed Implant',
    ],
  ])(
    'uses fallback names for a nameless %s and its mods',
    (tag, host, hostName, modName) => {
      const data = build({ [tag]: [{ ...host, guid: 'h1' }] });

      expect(
        data.items
          .slice(1)
          .map(({ name, key, attachedTo }) => ({ name, key, attachedTo }))
      ).toEqual([
        { name: hostName, key: 'h1', attachedTo: undefined },
        { name: modName, key: 'm1', attachedTo: 'h1' },
      ]);
    }
  );

  it('attaches all options of each cyberware to their own parent', () => {
    const data = build({
      cyberware: [
        {
          name: 'Test Eyes',
          guid: 'g-eyes',
          _children: [
            { name: 'Test Optic', guid: 'g-optic' },
            { name: 'Test Zoom', guid: 'g-zoom' },
          ],
        },
        { name: 'Test Ears', guid: 'g-ears' },
        {
          name: 'Test Arm',
          guid: 'g-arm',
          _children: [{ name: 'Test Plating', guid: 'g-plating' }],
        },
      ],
    });

    expect(
      data.items
        .filter((i) => i.attachedTo)
        .map(({ key, attachedTo }) => [key, attachedTo])
    ).toEqual([
      ['g-optic', 'g-eyes'],
      ['g-zoom', 'g-eyes'],
      ['g-plating', 'g-arm'],
    ]);
  });

  it('attaches nothing when no cyberware has options', () => {
    expect(
      build({ cyberware: [{ name: 'Test Ears' }] }).items.some(
        (i) => i.attachedTo
      )
    ).toBe(false);
  });

  it('skips cyberware options that are already imported as weapons', () => {
    const data = build({
      cyberware: [
        {
          name: 'Test Arm',
          ess: '1',
          _children: [
            { name: 'Test Blade', capacity: '[3]', weaponguid: 'g-blade' },
            { name: 'Test Plating', capacity: '[2]' },
          ],
        },
      ],
    });

    expect(ofType(data, 'implant').map((i) => i.name)).toEqual([
      'Test Arm',
      'Test Plating',
    ]);
  });

  it('imports armor mods and attaches them to their armor', () => {
    const coat = (guid, modGuid) => ({
      name: 'Test Coat',
      b: '6',
      i: '4',
      guid,
      _armorMods: [
        {
          name: 'Test Lining',
          b: '1',
          i: '2',
          armorcapacity: '[2]',
          rating: '1',
          maxrating: '3',
          guid: modGuid,
        },
      ],
    });
    const data = build({
      armor: [coat('g-coat-1', 'g-lining-1'), coat('g-coat-2', 'g-lining-2')],
    });

    const mods = ofType(data, 'armorMod');
    expect(mods[0]).toMatchObject({
      bonuses: { ballistic: 1, impact: 2 },
      capacityCost: 2,
      rating: 1,
    });
    expect(mods.map(({ key, attachedTo }) => [key, attachedTo])).toEqual([
      ['g-lining-1', 'g-coat-1'],
      ['g-lining-2', 'g-coat-2'],
    ]);
  });

  it('installs only equipped armor mods', () => {
    const data = build({
      armor: [
        {
          name: 'Test Coat',
          guid: 'g-coat',
          _armorMods: [
            { name: 'Test Lining', equipped: 'True', guid: 'g-lining' },
            { name: 'Test Padding', equipped: 'False', guid: 'g-padding' },
            { name: 'Test Seal', guid: 'g-seal' },
          ],
        },
      ],
    });

    expect(
      ofType(data, 'armorMod').map(({ name, installed }) => [name, installed])
    ).toEqual([
      ['Test Lining', true],
      ['Test Padding', false],
      ['Test Seal', true],
    ]);
  });

  it('imports no armor mods for armor without mods', () => {
    expect(
      ofType(build({ armor: [{ name: 'Test Vest' }] }), 'armorMod')
    ).toEqual([]);
  });
});
