import { describe, it, expect } from 'vitest';
import { buildImportCharacter } from '@importer/character/build-character.js';
import { useFakeSystemApi } from '../../helpers/fake-system-api.js';

useFakeSystemApi();

const CHARACTER = { name: 'Testlaeufer', metatype: 'Testtyp' };

/**
 * @param {Record<string, Array<Record<string, unknown>>>} [items]
 * @param {object} [overrides]
 * @returns {Array<Record<string, any>>}
 */
function entries(items, overrides = {}) {
  return buildImportCharacter({
    character: CHARACTER,
    ...(items ? { items } : {}),
    skills: [],
    ...overrides,
  }).items;
}

/**
 * @param {Array<Record<string, any>>} list
 * @param {string} itemType
 * @returns {Array<Record<string, any>>}
 */
const ofType = (list, itemType) => list.filter((e) => e.itemType === itemType);

describe('buildImportCharacter – collections', () => {
  it('builds only the metatype without items', () => {
    expect(entries().map((e) => e.itemType)).toEqual(['metatype']);
    expect(
      buildImportCharacter({ character: CHARACTER }).items.map(
        (e) => e.itemType
      )
    ).toEqual(['metatype']);
  });

  it('turns adept powers and programs into their item types', () => {
    const list = entries({
      power: [{ name: 'Testkraft' }],
      program: [{ name: 'Testprogramm' }],
    });

    expect(ofType(list, 'power').map((e) => e.name)).toEqual(['Testkraft']);
    expect(ofType(list, 'program').map((e) => e.name)).toEqual([
      'Testprogramm',
    ]);
  });

  it('imports bioware as bioware without vision', () => {
    const [gland] = ofType(
      entries({ bioware: [{ name: 'Testauge Restlicht', ess: '0.1' }] }),
      'implant'
    );

    expect(gland).toMatchObject({ implantType: 'BIOWARE', essence: 0.1 });
    expect(gland).not.toHaveProperty('vision');
  });

  it.each(['Bioware', 'BIOWARE'])(
    'imports cyberware from %s as bioware',
    (improvementsource) => {
      const [implant] = ofType(
        entries({ cyberware: [{ name: 'Testdruese', improvementsource }] }),
        'implant'
      );

      expect(implant.implantType).toBe('BIOWARE');
    }
  );

  it('imports other cyberware as cyberware', () => {
    const [implant] = ofType(
      entries({ cyberware: [{ name: 'Testauge', improvementsource: 'Gear' }] }),
      'implant'
    );

    expect(implant.implantType).toBe('CYBERWARE');
  });

  it('gives cyberware and its options their vision modes', () => {
    const list = entries({
      cyberware: [
        {
          name: 'Testauge',
          guid: 'eye-guid',
          _children: [
            { name: 'Testsicht', name_english: 'Thermographic Vision' },
          ],
        },
      ],
    });

    const [eye, option] = ofType(list, 'implant');
    expect(eye).not.toHaveProperty('vision');
    expect(option.vision).toEqual(['thermographic']);
  });
});

describe('buildImportCharacter – references', () => {
  it('keys items by their trimmed guid', () => {
    const [weapon] = ofType(
      entries({ weapon: [{ name: 'Testblaster', guid: ' pistol-guid ' }] }),
      'weapon'
    );

    expect(weapon.key).toBe('pistol-guid');
    expect(weapon).not.toHaveProperty('ref');
  });

  it('gives items without guid and without attachments neither key nor ref', () => {
    const [weapon] = ofType(
      entries({ weapon: [{ name: 'Testblaster' }] }),
      'weapon'
    );

    expect(weapon).not.toHaveProperty('key');
    expect(weapon).not.toHaveProperty('ref');
  });

  it.each([
    ['armor', { _armorMods: [{ name: 'Testfutter' }] }, 'armorMod'],
    ['cyberware', { _children: [{ name: 'Testoptik' }] }, 'implant'],
    ['weapon', { _weaponMods: [{ name: 'Testvisier' }] }, 'weaponMod'],
  ])(
    'links the mods of %s without guid through a ref',
    (tag, attachments, modType) => {
      const list = entries({
        [tag]: [
          { name: 'Testgeraet' },
          { name: 'Testtraeger', ...attachments },
        ],
      });

      const hosts = list.filter((e) => e.name === 'Testtraeger');
      expect(hosts).toEqual([expect.objectContaining({ ref: `${tag}#1` })]);
      const [mod] = ofType(list, modType).filter((e) => e.attachedTo);
      expect(mod).toMatchObject({ attachedTo: `${tag}#1`, installed: true });
      expect(mod).not.toHaveProperty('key');
    }
  );

  it('marks unequipped armor mods as not installed', () => {
    const [mod] = ofType(
      entries({
        armor: [
          {
            name: 'Testjacke',
            guid: 'jacket-guid',
            _armorMods: [{ name: 'Testfutter', equipped: 'False', guid: 'm1' }],
          },
        ],
      }),
      'armorMod'
    );

    expect(mod).toMatchObject({
      key: 'm1',
      attachedTo: 'jacket-guid',
      installed: false,
    });
  });
});

describe('buildImportCharacter – ammunition', () => {
  const ammo = {
    name: 'Ammo: Testpatronen',
    category: 'Ammunition',
    extra: 'Schwere Pistolen',
  };

  it('translates the weapon category of ammunition through the weapons', () => {
    const [rounds] = ofType(
      entries({
        weapon: [
          {
            name: 'Testblaster',
            category: 'Schwere Pistolen',
            category_english: 'Heavy Pistols',
          },
        ],
        gear: [ammo],
      }),
      'ammo'
    );

    expect(rounds.weaponCategory).toBe('HEAVY_PISTOLS');
  });

  it.each([
    ['no English category', { category: 'Schwere Pistolen' }],
    ['no localized category', { category_english: 'Heavy Pistols' }],
  ])('does not translate a weapon with %s', (_label, weapon) => {
    const [rounds] = ofType(
      entries({ weapon: [{ name: 'Testblaster', ...weapon }], gear: [ammo] }),
      'ammo'
    );

    expect(rounds.weaponCategory).toBe('');
  });

  it('never loads weapons', () => {
    const list = entries({
      weapon: [{ name: 'Testblaster', guid: 'pistol-guid' }],
      gear: [{ ...ammo, guid: 'ammo-guid' }],
    });

    for (const entry of list) {
      expect(entry).not.toHaveProperty('loadedAmmo');
      expect(entry).not.toHaveProperty('loadedRounds');
    }
  });
});

describe('buildImportCharacter – skills', () => {
  const skills = (list) => ofType(entries({}, { skills: list }), 'skill');

  it('keys skills by their guid', () => {
    expect(
      skills([{ name: 'Testwissen', knowledge: 'True', guid: ' k1 ' }])[0].key
    ).toBe('k1');
  });

  it('keeps knowledge skills without rating', () => {
    expect(
      skills([{ name: 'Testwissen', knowledge: 'True', rating: '0' }]).map(
        (s) => s.name
      )
    ).toEqual(['Testwissen']);
  });

  it.each([
    ['with a blank name', { name: ' ', rating: '3' }],
    ['without name', { rating: '3' }],
    ['with rating 0 and no specialization', { name: 'Pistols', rating: '0' }],
  ])('drops an active skill %s', (_label, record) => {
    expect(entries({}, { skills: [record] })).toEqual([
      expect.objectContaining({ itemType: 'metatype' }),
    ]);
  });

  it.each([
    ['rating 1', { name: 'Pistols', rating: '1' }, { rating: 1 }],
    [
      'rating 0 with a specialization',
      { name: 'Pistols', rating: '0', spec: 'Revolvers' },
      { rating: 0, specialization: 'Revolvers' },
    ],
  ])('keeps an active skill with %s', (_label, record, expected) => {
    expect(skills([record])).toEqual([expect.objectContaining(expected)]);
  });

  it('names the English skill of a translated name', () => {
    const [skill] = skills([{ name: 'Schnellfeuerwaffen', rating: '2' }]);

    expect(skill).toMatchObject({
      name: 'Schnellfeuerwaffen',
      canonicalName: 'Automatics',
    });
  });

  it('leaves canonicalName out for an English name', () => {
    expect(skills([{ name: 'Pistols', rating: '2' }])[0]).not.toHaveProperty(
      'canonicalName'
    );
  });
});

describe('buildImportCharacter – fallback mentor', () => {
  const mentors = (character, items) =>
    ofType(
      buildImportCharacter({
        character: { ...CHARACTER, ...character },
        items,
        skills: [],
      }).items,
      'mentor'
    );

  it.each([
    ['a plain mentorspirit leaf', { mentorspirit: ' Testbaer ' }],
    [
      'a mentorspirit leaf with text',
      { mentorspirit: { '#text': ' Testbaer ' } },
    ],
  ])('takes the mentor from %s', (_label, character) => {
    expect(mentors(character, {})).toEqual([
      { itemType: 'mentor', name: 'Testbaer', category: 'Other' },
    ]);
  });

  it.each([
    ['the name', { name: ' Mentor Spirit (Testbaer) ' }, 'Other'],
    ['extra', { name: 'Schutzpatron', extra: ' Testbaer ' }, 'Other'],
    ['a paragon', { name: 'Paragon (Testbaer)' }, 'Resonance'],
  ])('takes the mentor from %s of a quality', (_label, quality, category) => {
    expect(mentors({}, { quality: [{ name: 'Testgabe' }, quality] })).toEqual([
      { itemType: 'mentor', name: 'Testbaer', category },
    ]);
  });

  it('adds no mentor for a mentor quality without a name', () => {
    expect(mentors({}, { quality: [{ name: 'Mentor Spirit' }] })).toEqual([]);
  });

  it('adds no fallback when the character has a mentor entry', () => {
    const list = mentors(
      { mentorspirit: 'Testbaer' },
      { mentorspirit: [{ name: 'Testeule' }] }
    );

    expect(list.map((m) => m.name)).toEqual(['Testeule']);
  });
});
