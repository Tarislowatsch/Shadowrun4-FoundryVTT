import {
  BiocompatibilityTypes,
  implantGradeMultiplier,
  roundEssence,
} from '@models/items/implant.model.js';
import { implantEssenceMultiplier } from '@models/actor/essence.js';
import { commerceItemFields } from './commerce-fields.js';
import { ImportValidationError } from './import-validation-error.js';
import { sourceItemFields } from './source-text.js';

const BIOCOMPATIBILITY_CHOICES = Object.keys(BiocompatibilityTypes)
  .map((key) => JSON.stringify(key))
  .join(', ');

/**
 * @typedef {{ biocompatibility?: string, sensitiveSystem?: boolean }} EssenceModifiers
 */

/**
 * @typedef {object} ImportOptions
 * @property {EssenceModifiers | null} [essenceModifiers]
 */

/**
 * @param {string} itemName
 * @param {EssenceModifiers | null | undefined} modifiers
 * @returns {EssenceModifiers}
 */
function validEssenceModifiers(itemName, modifiers) {
  if (
    modifiers !== undefined &&
    modifiers !== null &&
    (typeof modifiers !== 'object' || Array.isArray(modifiers))
  ) {
    throw new ImportValidationError(
      itemName,
      `essenceModifiers must be an object, got ${JSON.stringify(modifiers)}`
    );
  }
  const { biocompatibility = '', sensitiveSystem = false } = modifiers ?? {};
  if (!Object.hasOwn(BiocompatibilityTypes, biocompatibility)) {
    throw new ImportValidationError(
      itemName,
      `essenceModifiers.biocompatibility must be one of ${BIOCOMPATIBILITY_CHOICES}, got ${JSON.stringify(biocompatibility)}`
    );
  }
  if (typeof sensitiveSystem !== 'boolean') {
    throw new ImportValidationError(
      itemName,
      `essenceModifiers.sensitiveSystem must be a boolean, got ${JSON.stringify(sensitiveSystem)}`
    );
  }
  return { biocompatibility, sensitiveSystem };
}

/**
 * @param {import('@models/import/import-implant.model.js').ImportImplant} implant
 * @param {ImportOptions | null} [options]
 * @returns {import('./weapon-item-data.js').ImportedItemData}
 */
export function implantItemData(implant, options) {
  const essenceModifiers = validEssenceModifiers(
    implant.name,
    options?.essenceModifiers
  );
  const adapsin = implant.adapsin && implant.implantType === 'CYBERWARE';
  const gradeMult = implantGradeMultiplier(implant.grade, adapsin);
  const qualityMult = implantEssenceMultiplier(
    implant.implantType,
    essenceModifiers
  );
  return {
    name: implant.name,
    type: 'Implant',
    system: {
      essence: roundEssence(implant.essence / (gradeMult * qualityMult)),
      capacity: implant.capacity,
      grade: implant.grade,
      type: implant.implantType,
      adapsin,
      rating: implant.rating,
      ...commerceItemFields(implant),
      ...sourceItemFields(implant.source),
    },
  };
}
