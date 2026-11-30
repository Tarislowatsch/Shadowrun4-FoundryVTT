import { describe, it, expect } from 'vitest';
import {
  migrateActionSystem,
  migrateCharacterSystem,
  migrateImplantSystem,
  migrateMentorSystem,
  migrateRangedWeaponSystem,
  migrateSkillSystem,
  migrateSpellSystem,
  planSystemDataRewrite,
} from '../../src/models/shared/legacy-system-data.js';
import { SKILL_CATEGORY_KEYS } from '../../src/models/actions/skill-categories.js';

/**
 * @param {string} id
 * @param {string} type
 * @param {object} system
 * @returns {object}
 */
function makeDocument(id, type, system) {
  return { id, type, _source: { system }, system: { prepared: true } };
}

describe('migrateCharacterSystem', () => {
  it('moves the top-level technomancer flag into technomancy', () => {
    const migrated = migrateCharacterSystem({ technomancer: true });

    expect(migrated.technomancy.technomancer).toBe(true);
    expect(migrated).not.toHaveProperty('technomancer');
  });

  it('renames spirit and sprite bindings to affinities', () => {
    const migrated = migrateCharacterSystem({
      magic: { spiritBindings: { fire: true } },
      technomancy: { spriteBindings: { data: true } },
    });

    expect(migrated.magic).toEqual({ spiritAffinities: { fire: true } });
    expect(migrated.technomancy).toEqual({ spriteAffinities: { data: true } });
  });

  it('keeps existing affinities over legacy bindings', () => {
    const migrated = migrateCharacterSystem({
      magic: {
        spiritBindings: { fire: true },
        spiritAffinities: { water: true },
      },
    });

    expect(migrated.magic.spiritAffinities).toEqual({ water: true });
  });

  it.each([
    ['NONE', ''],
    ['SHAMAN', 'SHAMANIC'],
    ['WICCA', 'GARDNERIAN_WICCA'],
    ['CHAOS', 'CHAOS_MAGIC'],
    ['HERMETIC', 'HERMETIC'],
  ])('maps tradition %s to %j', (legacy, current) => {
    const migrated = migrateCharacterSystem({ magic: { tradition: legacy } });

    expect(migrated.magic.tradition).toBe(current);
  });
});

describe('migrateImplantSystem', () => {
  it('upper-cases legacy implant type and grade', () => {
    expect(
      migrateImplantSystem({ type: 'bioware', grade: 'second-hand' })
    ).toEqual({ type: 'BIOWARE', grade: 'SECOND_HAND' });
  });

  it('leaves current values alone', () => {
    expect(migrateImplantSystem({ type: 'NANOWARE', grade: 'BETA' })).toEqual({
      type: 'NANOWARE',
      grade: 'BETA',
    });
  });
});

describe('migrateRangedWeaponSystem', () => {
  it.each([
    ['SA', 'SEMI_AUTOMATIC'],
    ['SA/BF', 'SEMI_BURST'],
    ['SS/SA/BF/FA', 'SINGLE_SEMI_BURST_FULL_AUTO'],
    ['FULL_AUTO', 'FULL_AUTO'],
  ])('maps firing mode %s to %s', (legacy, current) => {
    expect(migrateRangedWeaponSystem({ mode: legacy }).mode).toBe(current);
  });
});

describe('migrateSpellSystem', () => {
  it('derives damage type and combat type from legacy fields', () => {
    const migrated = migrateSpellSystem({
      damage: 'S',
      descriptor: 'Indirect, Elemental',
    });

    expect(migrated.damageType).toBe('STUN');
    expect(migrated.combatType).toBe('INDIRECT');
  });

  it('upper-cases range and category', () => {
    const migrated = migrateSpellSystem({ range: 'los', category: 'combat' });

    expect(migrated).toEqual({ range: 'LOS', category: 'COMBAT' });
  });

  it('turns the legacy AREA range into LOS with the area flag', () => {
    expect(migrateSpellSystem({ range: 'area' })).toEqual({
      range: 'LOS',
      area: true,
    });
  });
});

describe('migrateSkillSystem', () => {
  it.each([
    ['combat', 'COMBAT'],
    ['academic', 'ACADEMIC'],
    ['MISC', 'MISC'],
    ['VEHICLE', 'VEHICLE'],
    ['other', 'MISC'],
    ['OTHER', 'MISC'],
  ])('turns the category %s into the enum key %s', (category, expected) => {
    expect(migrateSkillSystem({ category })).toEqual({ category: expected });
  });

  it.each(SKILL_CATEGORY_KEYS)('migrates the lowercase form of %s', (key) => {
    expect(migrateSkillSystem({ category: key.toLowerCase() }).category).toBe(
      key
    );
  });

  it('leaves a skill without a category alone', () => {
    expect(migrateSkillSystem({ rating: 2 })).toEqual({ rating: 2 });
  });
});

describe('migrateActionSystem', () => {
  it.each([
    ['free', 'FREE'],
    ['simple', 'SIMPLE'],
    ['complex', 'COMPLEX'],
    ['extended', 'EXTENDED'],
    ['test', 'TEST'],
    ['COMPLEX', 'COMPLEX'],
  ])(
    'turns the action type %s into the enum key %s',
    (actionType, expected) => {
      expect(migrateActionSystem({ actionType })).toEqual({
        actionType: expected,
      });
    }
  );

  it.each([['reflex'], ['REFLEX'], ['']])(
    'turns the unknown action type %j into SIMPLE',
    (actionType) => {
      expect(migrateActionSystem({ actionType })).toEqual({
        actionType: 'SIMPLE',
      });
    }
  );

  it('leaves an action without an action type alone', () => {
    expect(migrateActionSystem({ rating1: 2 })).toEqual({ rating1: 2 });
  });
});

describe('migrateMentorSystem', () => {
  it('turns the legacy category Disonance into Dissonance', () => {
    expect(migrateMentorSystem({ category: 'Disonance' })).toEqual({
      category: 'Dissonance',
    });
  });

  it.each([['Dissonance'], ['Resonance'], ['Other']])(
    'keeps the category %s',
    (category) => {
      expect(migrateMentorSystem({ category })).toEqual({ category });
    }
  );
});

describe('planSystemDataRewrite', () => {
  it('rewrites the stored source of every affected item type, not prepared data', () => {
    const items = [
      makeDocument('s1', 'Spell', { range: 'LOS', area: true, dv: 2 }),
      makeDocument('w1', 'Ranged Weapon', { mode: 'SEMI_AUTOMATIC' }),
      makeDocument('i1', 'Implant', { type: 'BIOWARE', grade: 'ALPHA' }),
      makeDocument('k1', 'Skill', { category: 'COMBAT' }),
      makeDocument('a1', 'Action', { actionType: 'COMPLEX' }),
      makeDocument('m1', 'Mentor', { category: 'Dissonance' }),
    ];

    expect(planSystemDataRewrite('Item', items)).toEqual([
      { _id: 's1', system: { range: 'LOS', area: true, dv: 2 } },
      { _id: 'w1', system: { mode: 'SEMI_AUTOMATIC' } },
      { _id: 'i1', system: { type: 'BIOWARE', grade: 'ALPHA' } },
      { _id: 'k1', system: { category: 'COMBAT' } },
      { _id: 'a1', system: { actionType: 'COMPLEX' } },
      { _id: 'm1', system: { category: 'Dissonance' } },
    ]);
  });

  it('covers both character actor types', () => {
    const actors = [
      makeDocument('c1', 'character', { magic: { tradition: 'SHAMANIC' } }),
      makeDocument('n1', 'npc', { technomancy: { technomancer: true } }),
      makeDocument('v1', 'vehicle', { pilot: 3 }),
    ];

    expect(
      planSystemDataRewrite('Actor', actors).map((update) => update._id)
    ).toEqual(['c1', 'n1']);
  });

  it.each([
    ['Item', 'Gear'],
    ['Item', 'character'],
    ['Actor', 'Spell'],
    ['Scene', 'Spell'],
  ])('leaves %s documents of type %s alone', (documentName, type) => {
    expect(
      planSystemDataRewrite(documentName, [makeDocument('x1', type, {})])
    ).toEqual([]);
  });

  it('hands out a copy, so the write cannot alias the document source', () => {
    const implant = makeDocument('i1', 'Implant', { type: 'BIOWARE' });

    const [update] = planSystemDataRewrite('Item', [implant]);
    update.system.type = 'CYBERWARE';

    expect(implant._source.system).toEqual({ type: 'BIOWARE' });
  });
});
