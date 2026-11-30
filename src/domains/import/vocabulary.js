import {
  AmmoCategory,
  Attackskill,
  DamageTypes,
  Shootingmodes,
  WeaponCategory,
  WeaponMountPoints,
} from '@models/items/weapon.enums.js';
import { ARMOR_STACKING_TYPES } from '@models/items/armor.model.js';
import { ImplantGrades, ImplantTypes } from '@models/items/implant.model.js';
import {
  SpellCategories,
  SpellCombatTypes,
  SpellDurations,
  SpellElements,
  SpellRanges,
  SpellTypes,
} from '@models/magic/spells.models.js';
import { POWER_RATING_MODES } from '@models/magic/power.models.js';
import { QUALITY_CATEGORIES } from '@models/items/quality.model.js';
import {
  SKILL_CATEGORY_KEYS,
  SKILL_TYPES,
} from '@models/actions/skills.model.js';
import { SR4Attributes } from '@models/attribute.enum.js';
import {
  MENTOR_CATEGORIES,
  PARAGON_CATEGORIES,
} from '@models/items/mentor.model.js';
import { SKILL_KEYS } from '@effects/SR4EffectTargets.js';
import { MODIFIER_TARGET_KEYS } from '@models/import/import-modifier.model.js';
import { TEMPLATE_ATTRIBUTE_KEYS } from '@models/import/import-template.model.js';
import { CRITTER_ACTOR_TYPES } from '@models/items/crittertemplate.model.js';
import {
  BIOCOMPATIBILITY_TYPES,
  CONNECTION_TYPES,
  DRAIN_ATTRIBUTES,
  TRADITION_KEYS,
} from '@models/import/import-character.model.js';
import { VISION_FLAGS } from '@models/shared/visibility-rules.js';

/**
 * @param {Record<string, string>} enumObj
 * @returns {ReadonlyArray<string>}
 */
function keysOf(enumObj) {
  return Object.freeze(Object.keys(enumObj));
}

export const IMPORT_VOCABULARY = Object.freeze({
  weaponCategories: keysOf(WeaponCategory),
  attackSkills: keysOf(Attackskill),
  damageTypes: keysOf(DamageTypes),
  shootingModes: keysOf(Shootingmodes),
  ammoCategories: keysOf(AmmoCategory),
  weaponMounts: keysOf(WeaponMountPoints),
  armorStackingTypes: ARMOR_STACKING_TYPES,
  implantGrades: keysOf(ImplantGrades),
  implantTypes: keysOf(ImplantTypes),
  spellCategories: keysOf(SpellCategories),
  spellTypes: keysOf(SpellTypes),
  spellCombatTypes: keysOf(SpellCombatTypes),
  spellRanges: keysOf(SpellRanges),
  spellElements: keysOf(SpellElements),
  spellDurations: keysOf(SpellDurations),
  powerRatingModes: POWER_RATING_MODES,
  qualityCategories: QUALITY_CATEGORIES,
  skillTypes: SKILL_TYPES,
  skillCategories: SKILL_CATEGORY_KEYS,
  attributes: keysOf(SR4Attributes),
  modifierTargets: MODIFIER_TARGET_KEYS,
  mentorCategories: MENTOR_CATEGORIES,
  paragonCategories: PARAGON_CATEGORIES,
  skills: Object.freeze([...SKILL_KEYS]),
  templateAttributes: TEMPLATE_ATTRIBUTE_KEYS,
  critterActorTypes: CRITTER_ACTOR_TYPES,
  traditions: TRADITION_KEYS,
  drainAttributes: DRAIN_ATTRIBUTES,
  connectionTypes: CONNECTION_TYPES,
  visionModes: VISION_FLAGS,
  biocompatibilityTypes: BIOCOMPATIBILITY_TYPES,
});
