import { SYSTEM_ID } from '@utils/game/system-id.js';
import { ImportValidationError } from './import-validation-error.js';
import { effectChanges } from './modifier-effects.js';
import { formatSource, sourceItemFields } from './source-text.js';

/**
 * @typedef {import('./weapon-item-data.js').ImportedItemData} ImportedItemData
 */

/**
 * @param {string} name
 * @param {string} img
 * @param {import('./modifier-effects.js').EffectChange[]} changes
 * @param {{ disabled?: boolean, flags?: Record<string, any> }} [extra]
 * @returns {object}
 */
function importedEffect(name, img, changes, { disabled = false, flags } = {}) {
  return {
    name,
    img,
    changes,
    disabled,
    transfer: true,
    ...(flags ? { flags } : {}),
  };
}

/**
 * @param {import('@models/import/import-magic.model.js').ImportSpell} spell
 * @returns {ImportedItemData}
 */
export function spellItemData(spell) {
  return {
    name: spell.name,
    type: 'Spell',
    system: {
      category: spell.category,
      type: spell.spellType,
      combatType: spell.combatType,
      range: spell.range,
      area: spell.area,
      element: spell.element,
      duration: spell.duration,
      dv: spell.drainModifier,
      damageType: spell.damageType,
      opposed: spell.opposed,
      limited: spell.limited,
      ...sourceItemFields(spell.source),
    },
  };
}

/**
 * @param {import('@models/import/import-magic.model.js').ImportPower} power
 * @returns {ImportedItemData}
 */
export function powerItemData(power) {
  return {
    name: power.name,
    type: 'Power',
    system: {
      cost: power.cost,
      ratingMode: power.ratingMode,
      rating: power.rating,
      geas: power.geas,
      ...sourceItemFields(power.source),
    },
  };
}

/**
 * @param {import('@models/import/import-quality.model.js').ImportQuality} quality
 * @returns {ImportedItemData & { effects?: object[] }}
 */
export function qualityItemData(quality) {
  const changes = effectChanges(quality.name, quality.modifiers);
  return {
    name: quality.name,
    type: 'Quality',
    system: {
      category: quality.category,
      bp: quality.bp,
      limit: null,
      ...sourceItemFields(quality.source),
    },
    ...(changes.length
      ? {
          effects: [
            importedEffect(quality.name, 'icons/svg/upgrade.svg', changes),
          ],
        }
      : {}),
  };
}

/**
 * @param {import('@models/import/import-skill.model.js').ImportSkill} skill
 * @returns {ImportedItemData}
 */
export function skillItemData(skill) {
  return {
    name: skill.name,
    type: 'Skill',
    system: {
      attribute: skill.attribute,
      category: skill.category,
      group: skill.group,
      type: skill.skillType,
      rating: skill.rating,
      specialization: skill.specialization,
      source: formatSource(skill.source.book, skill.source.page),
    },
  };
}

const MENTOR_EFFECT_IMG = 'icons/svg/aura.svg';

/**
 * @param {import('@models/import/import-mentor.model.js').ImportMentor} mentor
 * @returns {void}
 */
function assertUniqueChoices(mentor) {
  const seen = new Set();
  for (const { set, name } of mentor.choices) {
    const id = `${set}:${name}`;
    if (seen.has(id)) {
      throw new ImportValidationError(
        mentor.name,
        `choice "${name}" appears twice in set ${set}`
      );
    }
    seen.add(id);
  }
}

/**
 * @param {import('@models/import/import-mentor.model.js').ImportMentor} mentor
 * @returns {ImportedItemData & { effects?: object[] }}
 */
export function mentorItemData(mentor) {
  assertUniqueChoices(mentor);
  const effects = [];
  const baseChanges = effectChanges(mentor.name, mentor.modifiers);
  if (baseChanges.length) {
    effects.push(importedEffect(mentor.name, MENTOR_EFFECT_IMG, baseChanges));
  }
  const choices = mentor.choices.map(({ set, name, modifiers }) => {
    const changes = effectChanges(mentor.name, modifiers);
    if (changes.length) {
      effects.push(
        importedEffect(name, MENTOR_EFFECT_IMG, changes, {
          disabled: true,
          flags: { [SYSTEM_ID]: { mentorChoice: { set: String(set), name } } },
        })
      );
    }
    return { set, name, description: '', hasBonus: changes.length > 0 };
  });
  return {
    name: mentor.name,
    type: 'Mentor',
    system: {
      category: mentor.category,
      advantage: mentor.advantage,
      disadvantage: mentor.disadvantage,
      choices,
      selectedChoices: {},
      ...sourceItemFields(mentor.source),
    },
    ...(effects.length ? { effects } : {}),
  };
}
