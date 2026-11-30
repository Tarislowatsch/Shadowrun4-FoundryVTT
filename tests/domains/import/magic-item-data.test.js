import { describe, it, expect } from 'vitest';
import { toItemData } from '@domains/import/to-item-data.js';
import { ImportValidationError } from '@domains/import/import-validation-error.js';
import { IMPORT_VOCABULARY } from '@domains/import/vocabulary.js';

describe('toItemData – spell', () => {
  it('maps the format onto spell item data', () => {
    expect(
      toItemData({
        itemType: 'spell',
        name: 'Testblitz',
        category: 'COMBAT',
        spellType: 'MANA',
        combatType: 'INDIRECT',
        range: 'LOS',
        area: true,
        element: 'ELECTRICITY',
        duration: 'INSTANT',
        drainModifier: 3,
        damageType: 'STUN',
        opposed: true,
        limited: true,
        source: { book: 'TB', page: '7', sourceId: 'abc' },
      })
    ).toEqual({
      name: 'Testblitz',
      type: 'Spell',
      system: {
        category: 'COMBAT',
        type: 'MANA',
        combatType: 'INDIRECT',
        range: 'LOS',
        area: true,
        element: 'ELECTRICITY',
        duration: 'INSTANT',
        dv: 3,
        damageType: 'STUN',
        opposed: true,
        limited: true,
        source: 'TB p. 7',
        sourceId: 'abc',
      },
    });
  });

  it('fills in defaults', () => {
    expect(
      toItemData({ itemType: 'spell', name: 'Testzauber' }).system
    ).toEqual({
      category: 'COMBAT',
      type: 'PHYSICAL',
      combatType: 'DIRECT',
      range: 'TOUCH',
      area: false,
      element: '',
      duration: 'PERMANENT',
      dv: 0,
      damageType: 'PHYSICAL',
      opposed: false,
      limited: false,
      source: '',
      sourceId: '',
    });
  });

  it.each([
    ['category', 'GEOMANCY RITUAL'],
    ['spellType', 'ASTRAL'],
    ['combatType', 'BOTH'],
    ['range', 'AREA'],
    ['element', 'PLASMA'],
    ['duration', 'FOREVER'],
    ['damageType', 'PSYCHIC'],
  ])('rejects an unknown %s', (field, value) => {
    expect(() =>
      toItemData({ itemType: 'spell', name: 'Testzauber', [field]: value })
    ).toThrow(ImportValidationError);
  });
});

describe('toItemData – power', () => {
  it('maps the format onto power item data', () => {
    expect(
      toItemData({
        itemType: 'power',
        name: 'Testreflexe',
        cost: 0.5,
        ratingMode: 'rated',
        rating: 3,
        geas: true,
        source: { book: 'TB', page: '9' },
      })
    ).toEqual({
      name: 'Testreflexe',
      type: 'Power',
      system: {
        cost: 0.5,
        ratingMode: 'rated',
        rating: 3,
        geas: true,
        source: 'TB p. 9',
        sourceId: '',
      },
    });
  });

  it('fills in defaults', () => {
    expect(
      toItemData({ itemType: 'power', name: 'Testsinn' }).system
    ).toMatchObject({ cost: 0, ratingMode: 'none', rating: 1, geas: false });
  });

  it('raises a rating below 1 to 1', () => {
    expect(
      toItemData({ itemType: 'power', name: 'Testsinn', rating: 0 }).system
        .rating
    ).toBe(1);
  });

  it('rejects a cost of null', () => {
    expect(() =>
      toItemData({ itemType: 'power', name: 'Testsinn', cost: null })
    ).toThrow(ImportValidationError);
  });

  it('rejects an unknown rating mode', () => {
    expect(() =>
      toItemData({ itemType: 'power', name: 'Testsinn', ratingMode: 'levels' })
    ).toThrow(ImportValidationError);
  });
});

describe('toItemData – quality', () => {
  it('maps the format onto quality item data without effects', () => {
    expect(
      toItemData({
        itemType: 'quality',
        name: 'Testpech',
        category: 'Negative',
        bp: -10,
        source: { book: 'TB', page: '2' },
      })
    ).toEqual({
      name: 'Testpech',
      type: 'Quality',
      system: {
        category: 'Negative',
        bp: -10,
        limit: null,
        source: 'TB p. 2',
        sourceId: '',
      },
    });
  });

  it('builds one transferred effect from the modifiers', () => {
    const item = toItemData({
      itemType: 'quality',
      name: 'Testtalent',
      modifiers: [
        { target: 'attributeMaximum', key: 'AGILITY', value: 1 },
        { target: 'attributeMaximum', key: 'BODY', value: -1 },
      ],
    });
    expect(item.effects).toEqual([
      {
        name: 'Testtalent',
        img: 'icons/svg/upgrade.svg',
        changes: [
          {
            key: 'system.modifiers.attributeMaximum.AGILITY',
            type: 'add',
            value: '1',
          },
          {
            key: 'system.modifiers.attributeMaximum.BODY',
            type: 'add',
            value: '-1',
          },
        ],
        disabled: false,
        transfer: true,
      },
    ]);
  });

  it('fills in defaults', () => {
    const item = toItemData({ itemType: 'quality', name: 'Testtalent' });
    expect(item.system).toMatchObject({ category: 'Positive', bp: 0 });
    expect(item).not.toHaveProperty('effects');
  });

  it.each([
    ['an unknown target', { target: 'initiative', key: 'AGILITY', value: 1 }],
    ['an unknown key', { target: 'attributeMaximum', key: 'AGI', value: 1 }],
    ['a missing value', { target: 'attributeMaximum', key: 'AGILITY' }],
    [
      'a value of null',
      { target: 'attributeMaximum', key: 'AGILITY', value: null },
    ],
    ['an empty key', { target: 'attributeMaximum', key: '', value: 1 }],
    ['an empty target', { target: '', key: 'AGILITY', value: 1 }],
  ])('rejects a modifier with %s', (_label, modifier) => {
    expect(() =>
      toItemData({
        itemType: 'quality',
        name: 'Testtalent',
        modifiers: [modifier],
      })
    ).toThrow(ImportValidationError);
  });

  it('names the unknown modifier key', () => {
    expect(() =>
      toItemData({
        itemType: 'quality',
        name: 'Testtalent',
        modifiers: [{ target: 'attributeMaximum', key: 'AGI', value: 1 }],
      })
    ).toThrow('modifier key "AGI" is not valid for target "attributeMaximum"');
  });

  it('rejects an unknown category', () => {
    expect(() =>
      toItemData({ itemType: 'quality', name: 'Testtalent', category: 'Mixed' })
    ).toThrow(ImportValidationError);
  });
});

describe('toItemData – modifier targets', () => {
  /**
   * @param {object} modifier
   * @returns {object[]}
   */
  const changesOf = (modifier) =>
    toItemData({
      itemType: 'quality',
      name: 'Testtalent',
      modifiers: [modifier],
    }).effects[0].changes;

  it.each([
    ['skill', 'perception', 'system.modifiers.skillBonuses.perception'],
    ['spellCategory', 'HEALTH', 'system.modifiers.spellCategoryBonuses.HEALTH'],
  ])('maps the keyed target %s', (target, key, effectKey) => {
    expect(changesOf({ target, key, value: 2 })).toEqual([
      { key: effectKey, type: 'add', value: '2' },
    ]);
  });

  it.each([
    ['damageResistance', 'system.modifiers.soakBonus'],
    ['physicalDamageResistance', 'system.modifiers.physicalSoakBonus'],
    ['stunDamageResistance', 'system.modifiers.stunSoakBonus'],
  ])('maps the keyless target %s', (target, effectKey) => {
    expect(changesOf({ target, value: -1 })).toEqual([
      { key: effectKey, type: 'add', value: '-1' },
    ]);
  });

  it('rejects a key on a keyless target', () => {
    expect(() =>
      changesOf({ target: 'damageResistance', key: 'PHYSICAL', value: 1 })
    ).toThrow(
      'modifier target "damageResistance" takes no key, got "PHYSICAL"'
    );
  });

  it('rejects a keyed target without key', () => {
    expect(() => changesOf({ target: 'skill', value: 1 })).toThrow(
      'modifier target "skill" needs a key'
    );
  });

  it('only accepts skill keys from the vocabulary', () => {
    expect(IMPORT_VOCABULARY.skills).toContain('perception');
    expect(() =>
      changesOf({ target: 'skill', key: 'Perception', value: 1 })
    ).toThrow(ImportValidationError);
  });

  it('only accepts spell category keys from the vocabulary', () => {
    expect(() =>
      changesOf({ target: 'spellCategory', key: 'Health', value: 1 })
    ).toThrow(ImportValidationError);
  });
});

describe('toItemData – mentor', () => {
  it('maps the format onto mentor item data without effects', () => {
    expect(
      toItemData({
        itemType: 'mentor',
        name: 'Testkauz',
        category: 'Animal',
        advantage: '+2 Würfel auf Testproben',
        disadvantage: 'Mag kein Licht',
        source: { book: 'TB', page: '9', sourceId: 'abc' },
      })
    ).toEqual({
      name: 'Testkauz',
      type: 'Mentor',
      system: {
        category: 'Animal',
        advantage: '+2 Würfel auf Testproben',
        disadvantage: 'Mag kein Licht',
        choices: [],
        selectedChoices: {},
        source: 'TB p. 9',
        sourceId: 'abc',
      },
    });
  });

  it('fills in defaults', () => {
    const item = toItemData({ itemType: 'mentor', name: 'Testkauz' });
    expect(item.system).toMatchObject({
      category: 'Other',
      advantage: '',
      disadvantage: '',
      choices: [],
    });
    expect(item).not.toHaveProperty('effects');
  });

  it('builds an enabled effect from the base modifiers', () => {
    const item = toItemData({
      itemType: 'mentor',
      name: 'Testkauz',
      modifiers: [
        { target: 'spellCategory', key: 'DETECTION', value: 2 },
        { target: 'physicalDamageResistance', value: -1 },
      ],
    });
    expect(item.effects).toEqual([
      {
        name: 'Testkauz',
        img: 'icons/svg/aura.svg',
        changes: [
          {
            key: 'system.modifiers.spellCategoryBonuses.DETECTION',
            type: 'add',
            value: '2',
          },
          {
            key: 'system.modifiers.physicalSoakBonus',
            type: 'add',
            value: '-1',
          },
        ],
        disabled: false,
        transfer: true,
      },
    ]);
  });

  it('builds a disabled, flagged effect per choice with modifiers', () => {
    const item = toItemData({
      itemType: 'mentor',
      name: 'Testkauz',
      choices: [
        {
          set: 1,
          name: '+2 Testkunde',
          modifiers: [{ target: 'skill', key: 'arcana', value: 2 }],
        },
        { set: 1, name: '+1 für Testgeister' },
        {
          set: 2,
          name: '+2 Testzauber',
          modifiers: [{ target: 'spellCategory', key: 'COMBAT', value: 2 }],
        },
      ],
    });

    expect(item.system.choices).toEqual([
      { set: 1, name: '+2 Testkunde', description: '', hasBonus: true },
      { set: 1, name: '+1 für Testgeister', description: '', hasBonus: false },
      { set: 2, name: '+2 Testzauber', description: '', hasBonus: true },
    ]);
    expect(item.effects).toEqual([
      {
        name: '+2 Testkunde',
        img: 'icons/svg/aura.svg',
        changes: [
          {
            key: 'system.modifiers.skillBonuses.arcana',
            type: 'add',
            value: '2',
          },
        ],
        disabled: true,
        transfer: true,
        flags: {
          shadowrun4e: { mentorChoice: { set: '1', name: '+2 Testkunde' } },
        },
      },
      {
        name: '+2 Testzauber',
        img: 'icons/svg/aura.svg',
        changes: [
          {
            key: 'system.modifiers.spellCategoryBonuses.COMBAT',
            type: 'add',
            value: '2',
          },
        ],
        disabled: true,
        transfer: true,
        flags: {
          shadowrun4e: { mentorChoice: { set: '2', name: '+2 Testzauber' } },
        },
      },
    ]);
  });

  it('defaults the choice set to 1 and raises it to at least 1', () => {
    const item = toItemData({
      itemType: 'mentor',
      name: 'Testkauz',
      choices: [{ name: 'Ohne Set' }, { set: 0, name: 'Set null' }],
    });
    expect(item.system.choices.map((c) => c.set)).toEqual([1, 1]);
  });

  it.each([
    ['an empty name', { set: 1, name: '' }],
    ['no name', { set: 1 }],
  ])('rejects a choice with %s', (_label, choice) => {
    expect(() =>
      toItemData({ itemType: 'mentor', name: 'Testkauz', choices: [choice] })
    ).toThrow(ImportValidationError);
  });

  it('rejects the same choice twice in one set', () => {
    expect(() =>
      toItemData({
        itemType: 'mentor',
        name: 'Testkauz',
        choices: [
          { set: 1, name: 'Doppelt' },
          { set: 2, name: 'Doppelt' },
          { set: 1, name: 'Doppelt' },
        ],
      })
    ).toThrow('choice "Doppelt" appears twice in set 1');
  });

  it('rejects an invalid choice modifier', () => {
    expect(() =>
      toItemData({
        itemType: 'mentor',
        name: 'Testkauz',
        choices: [
          {
            set: 1,
            name: 'Kaputt',
            modifiers: [{ target: 'skill', key: 'unbekannt', value: 2 }],
          },
        ],
      })
    ).toThrow('modifier key "unbekannt" is not valid for target "skill"');
  });

  it('rejects an unknown category', () => {
    expect(() =>
      toItemData({ itemType: 'mentor', name: 'Testkauz', category: 'Plant' })
    ).toThrow(ImportValidationError);
  });

  it('lists the mentor categories in the vocabulary', () => {
    expect(IMPORT_VOCABULARY.mentorCategories).toEqual([
      'Animal',
      'Other',
      'Toxic',
      'Resonance',
      'Dissonance',
    ]);
  });
});

describe('toItemData – skill', () => {
  it('maps the format onto skill item data', () => {
    expect(
      toItemData({
        itemType: 'skill',
        name: 'Testkunde',
        skillType: 'knowledge',
        attribute: 'LOGIC',
        category: 'ACADEMIC',
        group: '',
        rating: 3,
        specialization: 'Testgebiet',
        source: { book: 'TB', page: '4', sourceId: 'abc' },
      })
    ).toEqual({
      name: 'Testkunde',
      type: 'Skill',
      system: {
        attribute: 'LOGIC',
        category: 'ACADEMIC',
        group: '',
        type: 'knowledge',
        rating: 3,
        specialization: 'Testgebiet',
        source: 'TB p. 4',
      },
    });
  });

  it('fills in defaults', () => {
    expect(toItemData({ itemType: 'skill', name: 'Testskill' }).system).toEqual(
      {
        attribute: '',
        category: 'MISC',
        group: '',
        type: 'active',
        rating: 0,
        specialization: '',
        source: '',
      }
    );
  });

  it.each([
    ['skillType', 'passive'],
    ['attribute', 'AGI'],
    ['category', 'magic'],
  ])('rejects an unknown %s', (field, value) => {
    expect(() =>
      toItemData({ itemType: 'skill', name: 'Testskill', [field]: value })
    ).toThrow(ImportValidationError);
  });
});

describe('toItemData – empty enum values', () => {
  it.each([
    ['spell', 'category'],
    ['spell', 'spellType'],
    ['spell', 'combatType'],
    ['spell', 'range'],
    ['spell', 'duration'],
    ['spell', 'damageType'],
    ['power', 'ratingMode'],
    ['quality', 'category'],
    ['skill', 'skillType'],
    ['skill', 'category'],
  ])('rejects an empty %s %s', (itemType, field) => {
    expect(() =>
      toItemData({ itemType, name: 'Testeintrag', [field]: '' })
    ).toThrow(ImportValidationError);
  });

  it.each([
    ['spell', 'element'],
    ['skill', 'attribute'],
  ])('accepts an empty %s %s', (itemType, field) => {
    expect(() =>
      toItemData({ itemType, name: 'Testeintrag', [field]: '' })
    ).not.toThrow();
  });

  it('raises a negative skill rating to 0', () => {
    expect(
      toItemData({ itemType: 'skill', name: 'Testskill', rating: -2 }).system
        .rating
    ).toBe(0);
  });
});

describe('import vocabulary – magic and skills', () => {
  it.each([
    ['spellCategories', 'GEOMANCY'],
    ['spellTypes', 'MANA'],
    ['spellCombatTypes', 'INDIRECT'],
    ['spellRanges', 'LOS'],
    ['spellElements', 'ELECTRICITY'],
    ['spellDurations', 'SUSTAINED'],
    ['powerRatingModes', 'ratedNoCost'],
    ['qualityCategories', 'Negative'],
    ['skillTypes', 'knowledge'],
    ['skillCategories', 'COMBAT'],
    ['attributes', 'AGILITY'],
    ['modifierTargets', 'attributeMaximum'],
  ])('lists %s including %s', (name, value) => {
    expect(IMPORT_VOCABULARY[name]).toContain(value);
    expect(Object.isFrozen(IMPORT_VOCABULARY[name])).toBe(true);
  });

  it('lists the skill categories the shipped skills and translations use', () => {
    expect([...IMPORT_VOCABULARY.skillCategories].sort()).toEqual([
      'ACADEMIC',
      'COMBAT',
      'HOBBY',
      'LANGUAGE',
      'MAGIC',
      'MATRIX',
      'MISC',
      'PHYSICAL',
      'RESONANCE',
      'SOCIAL',
      'STREET',
      'TECHNICAL',
      'VEHICLE',
    ]);
  });
});
