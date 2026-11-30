import { isValidForceFormula } from '@domains/magic/force-formula.js';
import { TEMPLATE_ATTRIBUTE_KEYS } from '@models/import/import-template.model.js';
import { ImportValidationError } from './import-validation-error.js';
import { sourceItemFields } from './source-text.js';

/**
 * @typedef {import('./weapon-item-data.js').ImportedItemData} ImportedItemData
 * @typedef {import('@models/import/import-template.model.js').ImportMetatype} ImportMetatype
 * @typedef {import('@models/import/import-template.model.js').ImportCritter} ImportCritter
 */

/**
 * @param {Record<string, Record<string, number | string>>} attributes
 * @returns {Record<string, Record<string, number | string>>}
 */
function modelAttributes(attributes) {
  return Object.fromEntries(
    TEMPLATE_ATTRIBUTE_KEYS.map((key) => [
      key.toLowerCase(),
      { ...attributes[key] },
    ])
  );
}

/**
 * @param {ImportMetatype | ImportCritter} template
 * @returns {object}
 */
function sharedTemplateFields(template) {
  return {
    movement: template.movement,
    qualities: {
      positive: [...template.qualities.positive],
      negative: [...template.qualities.negative],
    },
    reach: template.reach,
    armorBallistic: template.armorBallistic,
    armorImpact: template.armorImpact,
    powers: [...template.powers],
    optionalPowers: [...template.optionalPowers],
  };
}

/**
 * @param {ImportMetatype} metatype
 * @returns {ImportedItemData}
 */
export function metatypeItemData(metatype) {
  return {
    name: metatype.name,
    type: 'Metatype',
    system: {
      category: metatype.category,
      bp: metatype.bp,
      baseMetatype: metatype.baseMetatype,
      attributes: modelAttributes(metatype.attributes),
      ...sharedTemplateFields(metatype),
      ...sourceItemFields(metatype.source),
    },
  };
}

/**
 * @param {ImportCritter} critter
 * @param {string} label
 * @param {string} formula
 * @returns {void}
 */
function assertFormula(critter, label, formula) {
  if (!formula) return;
  if (critter.actorType === 'npc') {
    throw new ImportValidationError(
      critter.name,
      `${label} has the formula "${formula}", but formulas need actorType spirit or sprite, not npc`
    );
  }
  if (!isValidForceFormula(formula)) {
    throw new ImportValidationError(
      critter.name,
      `${label} has the invalid formula "${formula}"`
    );
  }
}

/**
 * @param {ImportCritter} critter
 * @returns {void}
 */
function assertFormulas(critter) {
  for (const key of TEMPLATE_ATTRIBUTE_KEYS) {
    assertFormula(critter, `attribute ${key}`, critter.attributes[key].formula);
  }
  for (const skill of critter.skills) {
    assertFormula(critter, `skill "${skill.name}"`, skill.ratingFormula);
  }
}

/**
 * @param {ImportCritter} critter
 * @returns {ImportedItemData}
 */
export function critterItemData(critter) {
  assertFormulas(critter);
  return {
    name: critter.name,
    type: 'CritterTemplate',
    system: {
      category: critter.category,
      forceBased: critter.actorType !== 'npc',
      actorType: critter.actorType,
      bp: critter.bp,
      baseTemplate: critter.baseTemplate,
      attributes: modelAttributes(critter.attributes),
      ...sharedTemplateFields(critter),
      complexForms: [...critter.complexForms],
      optionalComplexForms: [...critter.optionalComplexForms],
      skills: critter.skills.map(
        ({ name, rating, ratingFormula, specialization }) => ({
          name,
          rating,
          ratingFormula,
          spec: specialization,
        })
      ),
      ...sourceItemFields(critter.source),
    },
  };
}
