import { MODIFIER_TARGETS } from '@models/import/import-modifier.model.js';
import { SR4EffectTargets } from '@effects/SR4EffectTargets.js';
import { ImportValidationError } from './import-validation-error.js';

/**
 * @typedef {{ target: string, key: string, value: number }} ValidatedModifier
 * @typedef {{ key: string, type: string, value: string }} EffectChange
 */

/**
 * @param {string} itemName
 * @param {ValidatedModifier} modifier
 * @returns {string}
 */
function effectKeyOf(itemName, { target, key }) {
  const { path, keyed } = MODIFIER_TARGETS[target];
  if (!keyed) {
    if (key) {
      throw new ImportValidationError(
        itemName,
        `modifier target "${target}" takes no key, got "${key}"`
      );
    }
    return path;
  }
  if (!key) {
    throw new ImportValidationError(
      itemName,
      `modifier target "${target}" needs a key`
    );
  }
  const effectKey = `${path}.${key}`;
  if (!Object.hasOwn(SR4EffectTargets, effectKey)) {
    throw new ImportValidationError(
      itemName,
      `modifier key "${key}" is not valid for target "${target}"`
    );
  }
  return effectKey;
}

/**
 * @param {string} itemName
 * @param {ValidatedModifier[]} modifiers
 * @returns {EffectChange[]}
 */
export function effectChanges(itemName, modifiers) {
  return modifiers.map((modifier) => ({
    key: effectKeyOf(itemName, modifier),
    type: 'add',
    value: String(modifier.value),
  }));
}
