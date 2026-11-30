export const ActiveSkillCategories = Object.freeze({
  /** @type {string} */
  COMBAT: 'sr4.skills.categories.combat',

  /** @type {string} */
  MAGIC: 'sr4.skills.categories.magic',

  /** @type {string} */
  MATRIX: 'sr4.skills.categories.matrix',

  /** @type {string} */
  MISC: 'sr4.skills.categories.misc',

  /** @type {string} */
  PHYSICAL: 'sr4.skills.categories.physical',

  /** @type {string} */
  RESONANCE: 'sr4.skills.categories.resonance',

  /** @type {string} */
  SOCIAL: 'sr4.skills.categories.social',

  /** @type {string} */
  TECHNICAL: 'sr4.skills.categories.technical',

  /** @type {string} */
  VEHICLE: 'sr4.skills.categories.vehicle',
});

export const KnowledgeSkillCategories = Object.freeze({
  /** @type {string} */
  ACADEMIC: 'sr4.skills.categories.academic',

  /** @type {string} */
  HOBBY: 'sr4.skills.categories.hobby',

  /** @type {string} */
  LANGUAGE: 'sr4.skills.categories.language',

  /** @type {string} */
  MISC: 'sr4.skills.categories.misc',

  /** @type {string} */
  STREET: 'sr4.skills.categories.street',
});

/** @type {Readonly<Record<string, string>>} */
const SKILL_CATEGORY_LABELS = Object.freeze({
  ...ActiveSkillCategories,
  ...KnowledgeSkillCategories,
});

export const SKILL_CATEGORY_KEYS = Object.freeze(
  Object.keys(SKILL_CATEGORY_LABELS)
);

/**
 * @param {string | undefined} key
 * @returns {string}
 */
export function skillCategoryLabel(key) {
  return SKILL_CATEGORY_LABELS[key] ?? SKILL_CATEGORY_LABELS.MISC;
}
