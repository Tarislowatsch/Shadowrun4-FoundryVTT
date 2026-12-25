import { EFFECT_TEMPLATES } from '@effects/effect.templates.js';

const IMMUNITY = /^(?:immunity|immunität)\s*\(([^)]*)\)$/i;
const NORMAL_WEAPONS = /^(?:normal weapons|normale waffen)$/i;
const MATERIALIZATION = /^(?:materialization|materialisierung)$/i;
const HARDENED_ARMOR =
  /^(?:hardened armor|gehärtete panzerung)(?:\s*\(([^)]*)\))?$/i;

/**
 * @param {'hardenedArmor' | 'immunityNormalWeapons'} key
 * @param {string} [value]
 * @returns {{ name: string, img: string, transfer: boolean, disabled: boolean, changes: Array<{ key: string, type: string, value: string }> }}
 */
function effectFromTemplate(key, value) {
  const template = EFFECT_TEMPLATES[key];
  return {
    name: game.i18n.localize(template.name),
    img: template.img,
    transfer: true,
    disabled: false,
    changes: template.changes.map((change) => ({
      ...change,
      value: value ?? change.value,
    })),
  };
}

/**
 * @param {string} name
 * @returns {boolean}
 */
function grantsImmunityToNormalWeapons(name) {
  if (MATERIALIZATION.test(name)) return true;
  const details = IMMUNITY.exec(name)?.[1];
  if (!details) return false;
  return details
    .split(',')
    .some((detail) => NORMAL_WEAPONS.test(detail.trim()));
}

/**
 * @param {string} name
 * @returns {number | null}
 */
export function hardenedArmorRatingOf(name) {
  const match = HARDENED_ARMOR.exec(name.trim());
  if (!match) return null;
  const rating = match[1]?.split(',').at(-1).trim();
  return /^\d+$/.test(rating) ? Number(rating) : 0;
}

/**
 * @param {string} name
 * @returns {Array<ReturnType<typeof effectFromTemplate>>}
 */
export function critterPowerEffects(name) {
  if (grantsImmunityToNormalWeapons(name.trim())) {
    return [effectFromTemplate('immunityNormalWeapons')];
  }
  const rating = hardenedArmorRatingOf(name);
  if (rating) return [effectFromTemplate('hardenedArmor', String(rating))];
  return [];
}
