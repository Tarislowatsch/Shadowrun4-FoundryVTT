import { describe, it, expect } from 'vitest';
import {
  parseMentorBonusEntries,
  bonusEntriesToModifiers,
  isParagonRecord,
  toImportMentor,
} from '@importer/mappers/mentors.js';
import { node } from '../helpers/xml-node.js';
import { useFakeSystemApi } from '../helpers/fake-system-api.js';

useFakeSystemApi();

describe('parseMentorBonusEntries', () => {
  it('returns an empty array for a missing bonus element', () => {
    expect(parseMentorBonusEntries(null)).toEqual([]);
  });

  it('parses a specificskill entry with nested name/bonus', () => {
    const bonus = node('bonus', [
      node('specificskill', [
        node('name', ' Spellcasting '),
        node('bonus', ' 2 '),
      ]),
    ]);
    expect(parseMentorBonusEntries(bonus)).toEqual([
      { kind: 'specificskill', name: 'Spellcasting', bonus: 2 },
    ]);
  });

  it('parses a spellcategory entry with nested name/val', () => {
    const bonus = node('bonus', [
      node('spellcategory', [node('name', 'Combat'), node('val', '2')]),
    ]);
    expect(parseMentorBonusEntries(bonus)).toEqual([
      { kind: 'spellcategory', name: 'Combat', val: 2 },
    ]);
  });

  it('parses a damageresistance leaf value, including negative bonuses', () => {
    const bonus = node('bonus', [node('damageresistance', '-1')]);
    expect(parseMentorBonusEntries(bonus)).toEqual([
      { kind: 'damageresistance', value: -1 },
    ]);
  });

  it('parses selectskill via its skillcategory attribute', () => {
    const bonus = node('bonus', [
      node('selectskill', [], { skillcategory: 'Social Active' }),
    ]);
    expect(parseMentorBonusEntries(bonus)).toEqual([
      { kind: 'selectskill', skillcategory: 'Social Active' },
    ]);
  });

  it('parses an empty selecttext', () => {
    const bonus = node('bonus', [node('selecttext', '')]);
    expect(parseMentorBonusEntries(bonus)).toEqual([{ kind: 'selecttext' }]);
  });

  it('captures unrecognised tags as unknown entries instead of dropping them', () => {
    const bonus = node('bonus', [node('somethingnew', ' weird ', { x: '1' })]);
    expect(parseMentorBonusEntries(bonus)).toEqual([
      {
        kind: 'unknown',
        tag: 'somethingnew',
        text: 'weird',
        attrs: { x: '1' },
      },
    ]);
  });

  it('does not lose repeated same-tag bonus children to the elementToRecord array-flattening trap', () => {
    const bonus = node('bonus', [
      node('specificskill', [node('name', 'Spellcasting'), node('bonus', '2')]),
      node('specificskill', [
        node('name', 'Counterspelling'),
        node('bonus', '1'),
      ]),
    ]);
    expect(parseMentorBonusEntries(bonus)).toEqual([
      { kind: 'specificskill', name: 'Spellcasting', bonus: 2 },
      { kind: 'specificskill', name: 'Counterspelling', bonus: 1 },
    ]);
  });

  it.each([
    ['specificskill', 'bonus'],
    ['spellcategory', 'val'],
  ])('reads %s name and %s from attributes', (tag, valueKey) => {
    const bonus = node('bonus', [
      node(tag, '', { name: ' Test Name ', [valueKey]: '3' }),
    ]);
    expect(parseMentorBonusEntries(bonus)).toEqual([
      { kind: tag, name: 'Test Name', [valueKey]: 3 },
    ]);
  });

  it.each([
    ['specificskill', 'bonus'],
    ['spellcategory', 'val'],
  ])('falls back to the text content of %s for its %s', (tag, valueKey) => {
    const bonus = node('bonus', [node(tag, ' 4 ')]);
    expect(parseMentorBonusEntries(node('bonus', [node(tag, ' ')]))).toEqual([
      { kind: tag, name: '', [valueKey]: 0 },
    ]);
    expect(parseMentorBonusEntries(bonus)).toEqual([
      { kind: tag, name: '', [valueKey]: 4 },
    ]);
  });

  it.each([
    ['specificskill', 'bonus'],
    ['spellcategory', 'val'],
  ])('defaults an empty %s to no name and %s 0', (tag, valueKey) => {
    const bonus = node('bonus', [node(tag, '')]);
    expect(parseMentorBonusEntries(bonus)).toEqual([
      { kind: tag, name: '', [valueKey]: 0 },
    ]);
  });

  it('prefers the child element over the attribute', () => {
    const bonus = node('bonus', [
      node('specificskill', [node('name', 'Test Child'), node('bonus', '1')], {
        name: 'Test Attr',
        bonus: '5',
      }),
    ]);
    expect(parseMentorBonusEntries(bonus)).toEqual([
      { kind: 'specificskill', name: 'Test Child', bonus: 1 },
    ]);
  });

  it.each([
    [node('damageresistance', '', { val: '2' }), 2],
    [node('damageresistance', ''), 0],
    [node('damageresistance', ' ', { val: '3' }), 3],
  ])('reads damageresistance from the val attribute or 0', (child, value) => {
    expect(parseMentorBonusEntries(node('bonus', [child]))).toEqual([
      { kind: 'damageresistance', value },
    ]);
  });

  it('defaults selectskill without skillcategory to an empty category', () => {
    const bonus = node('bonus', [node('selectskill', [])]);
    expect(parseMentorBonusEntries(bonus)).toEqual([
      { kind: 'selectskill', skillcategory: '' },
    ]);
  });
});

const NO_TEXT = { advantage: '', disadvantage: '' };

describe('bonusEntriesToModifiers', () => {
  it('maps a known specificskill to a skill modifier', () => {
    expect(
      bonusEntriesToModifiers(
        [{ kind: 'specificskill', name: 'Spellcasting', bonus: 2 }],
        NO_TEXT
      )
    ).toEqual([{ target: 'skill', key: 'spellcasting', value: 2 }]);
  });

  it.each([
    ['Exotic Ranged Weapon', 'exoticrangedweapon'],
    ['Exotic-Ranged-Weapon', 'exoticrangedweapon'],
    [' Pilot Ground Craft ', 'pilotgroundcraft'],
    ['Pilot (Ground Craft)', 'pilotgroundcraft'],
  ])('normalises the skill name %j to %s', (name, key) => {
    expect(
      bonusEntriesToModifiers(
        [{ kind: 'specificskill', name, bonus: 1 }],
        NO_TEXT
      )
    ).toEqual([{ target: 'skill', key, value: 1 }]);
  });

  it('drops an unknown skill', () => {
    expect(
      bonusEntriesToModifiers(
        [{ kind: 'specificskill', name: 'Nonexistent Skill', bonus: 2 }],
        NO_TEXT
      )
    ).toEqual([]);
  });

  it('maps a spellcategory to an uppercase spellCategory modifier', () => {
    expect(
      bonusEntriesToModifiers(
        [{ kind: 'spellcategory', name: ' Combat ', val: 2 }],
        NO_TEXT
      )
    ).toEqual([{ target: 'spellCategory', key: 'COMBAT', value: 2 }]);
  });

  it.each([['  '], ['Rituals']])(
    'drops the spell category %j that the vocabulary does not know',
    (name) => {
      expect(
        bonusEntriesToModifiers(
          [{ kind: 'spellcategory', name, val: 1 }],
          NO_TEXT
        )
      ).toEqual([]);
    }
  );

  it('maps damageresistance to the general damage resistance by default', () => {
    expect(
      bonusEntriesToModifiers([{ kind: 'damageresistance', value: -1 }], {
        advantage: '',
        disadvantage: 'Mag kein Licht.',
      })
    ).toEqual([{ target: 'damageResistance', value: -1 }]);
  });

  it.each([
    ['-2 dice when resisting Physical damage.'],
    ['-2 Würfel für Proben gegen körperlichen Schaden'],
    ['-2 dés pour résister aux dommages physiques'],
    ['身体ダメージに対する抵抗にダイス-2'],
  ])(
    'reads a physical-only penalty from the disadvantage %j',
    (disadvantage) => {
      expect(
        bonusEntriesToModifiers([{ kind: 'damageresistance', value: -2 }], {
          advantage: '+2 dice to resist Stun damage',
          disadvantage,
        })
      ).toEqual([{ target: 'physicalDamageResistance', value: -2 }]);
    }
  );

  it.each([
    ['+1 die to resist Stun damage'],
    ['+1 die when resisting Stun damage'],
    ['+1 Würfel gegen geistigen Schaden'],
    ['+1 dé pour résister aux dommages étourdissants'],
    ['精神ダメージに対する抵抗にダイス+1'],
  ])('reads a stun-only bonus from the advantage %j', (advantage) => {
    expect(
      bonusEntriesToModifiers([{ kind: 'damageresistance', value: 1 }], {
        advantage,
        disadvantage: '-1 die to resist Physical damage',
      })
    ).toEqual([{ target: 'stunDamageResistance', value: 1 }]);
  });

  it.each([
    ['-1 die to\n  resist  Physical\n damage', 'physicalDamageResistance'],
    ['-1 Würfel gegen\n körperlichen  Schaden', 'physicalDamageResistance'],
    [
      '-1 dé pour  résister\n aux  dommages\n physiques',
      'physicalDamageResistance',
    ],
    ['-1 die to\n resist  Stun\n damage', 'stunDamageResistance'],
    ['-1 Würfel gegen\n geistigen  Schaden', 'stunDamageResistance'],
  ])('reads a wrapped text %j', (disadvantage, target) => {
    expect(
      bonusEntriesToModifiers([{ kind: 'damageresistance', value: -1 }], {
        advantage: '',
        disadvantage,
      })
    ).toEqual([{ target, value: -1 }]);
  });

  it('ignores physical damage that is not resisted', () => {
    expect(
      bonusEntriesToModifiers([{ kind: 'damageresistance', value: -1 }], {
        advantage: '',
        disadvantage: 'Goes berserk when taking Physical damage.',
      })
    ).toEqual([{ target: 'damageResistance', value: -1 }]);
  });

  it('drops selectskill, selecttext and unknown entries', () => {
    expect(
      bonusEntriesToModifiers(
        [
          { kind: 'selectskill', skillcategory: 'Social Active' },
          { kind: 'selecttext' },
          { kind: 'unknown', tag: 'initiative', text: '1', attrs: {} },
        ],
        NO_TEXT
      )
    ).toEqual([]);
  });
});

describe('isParagonRecord', () => {
  it.each([
    ['Resonance', true],
    ['Disonance', true],
    ['Dissonance', true],
    ['Animal', false],
    ['Other', false],
    ['Toxic', false],
    ['Dissonance', true],
  ])('category "%s" -> isParagon %s', (category, expected) => {
    expect(isParagonRecord({ category })).toBe(expected);
  });

  it('takes the paragon categories from the system vocabulary', () => {
    const { api } = game.system;
    game.system.api = {
      ...api,
      import: {
        ...api.import,
        vocabulary: { ...api.import.vocabulary, paragonCategories: ['Toxic'] },
      },
    };
    expect(isParagonRecord({ category: 'Toxic' })).toBe(true);
    expect(isParagonRecord({ category: 'Resonance' })).toBe(false);
  });
});

describe('toImportMentor', () => {
  it('builds the import format from a mentor record', () => {
    expect(
      toImportMentor({
        name: 'Testkauz',
        category: 'Tier',
        advantage: ' +2 dice for Detection spells ',
        disadvantage: ' -1 die to resist Physical damage ',
        source: 'TB',
        page: '60',
        _bonus: [
          { kind: 'spellcategory', name: 'Detection', val: 2 },
          { kind: 'damageresistance', value: -1 },
        ],
        _choices: [
          {
            set: '2',
            name: ' +2 Perception ',
            bonus: [{ kind: 'specificskill', name: 'Perception', bonus: 2 }],
          },
        ],
      })
    ).toEqual({
      itemType: 'mentor',
      name: 'Testkauz',
      category: 'Animal',
      advantage: '+2 dice for Detection spells',
      disadvantage: '-1 die to resist Physical damage',
      modifiers: [
        { target: 'spellCategory', key: 'DETECTION', value: 2 },
        { target: 'physicalDamageResistance', value: -1 },
      ],
      choices: [
        {
          set: 2,
          name: '+2 Perception',
          modifiers: [{ target: 'skill', key: 'perception', value: 2 }],
        },
      ],
      source: { book: 'TB', page: '60' },
    });
  });

  it('reads a damage type from the choice name', () => {
    const mentor = toImportMentor({
      name: 'Testkauz',
      _choices: [
        {
          name: '+1 die to resist Stun damage',
          bonus: [{ kind: 'damageresistance', value: 1 }],
        },
      ],
    });
    expect(mentor.choices).toEqual([
      {
        set: 1,
        name: '+1 die to resist Stun damage',
        modifiers: [{ target: 'stunDamageResistance', value: 1 }],
      },
    ]);
  });

  it('drops choices without a name', () => {
    const mentor = toImportMentor({
      name: 'Testkauz',
      _choices: [{ set: '1', name: '  ', bonus: [] }, {}],
    });
    expect(mentor.choices).toEqual([]);
  });

  it('keeps only the first of the same choice in one set', () => {
    const mentor = toImportMentor({
      name: 'Testkauz',
      _choices: [
        {
          set: '1',
          name: 'Doppelt',
          bonus: [{ kind: 'specificskill', name: 'Arcana', bonus: 2 }],
        },
        { set: '2', name: 'Doppelt', bonus: [] },
        {
          set: '1',
          name: ' Doppelt ',
          bonus: [{ kind: 'specificskill', name: 'Perception', bonus: 1 }],
        },
      ],
    });
    expect(mentor.choices).toEqual([
      {
        set: 1,
        name: 'Doppelt',
        modifiers: [{ target: 'skill', key: 'arcana', value: 2 }],
      },
      { set: 2, name: 'Doppelt', modifiers: [] },
    ]);
  });

  it('defaults name, texts and lists', () => {
    expect(toImportMentor({})).toMatchObject({
      name: 'Unnamed Mentor Spirit',
      category: 'Other',
      advantage: '',
      disadvantage: '',
      modifiers: [],
      choices: [],
    });
  });

  it.each([
    ['animal', 'Animal'],
    ['Andere', 'Other'],
    ['Toxisch', 'Toxic'],
    ['Resonanz', 'Resonance'],
    ['Disonance', 'Dissonance'],
    ['Dissonanz', 'Dissonance'],
    ['Dissonance', 'Dissonance'],
    ['Tier', 'Animal'],
    ['Schatten', 'Other'],
    ['', 'Other'],
    [undefined, 'Other'],
  ])('maps the category %j to %s', (category, expected) => {
    expect(toImportMentor({ category }).category).toBe(expected);
  });
});
