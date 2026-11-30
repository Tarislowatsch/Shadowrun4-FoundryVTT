import { SYSTEM_ID } from '@utils/game/system-id.js';
import { applyDocumentPlan } from './document-steps.js';
import { matchImported } from './import-provenance.js';

/**
 * @typedef {object} EffectLike
 * @property {string} [id]
 * @property {string} name
 * @property {Array<{ key: string, type: string, value: string }>} changes
 * @property {boolean} [disabled]
 * @property {Record<string, any>} [flags]
 */

/**
 * @typedef {object} EffectSyncPlan
 * @property {EffectLike[]} toCreate
 * @property {Array<Record<string, unknown>>} toUpdate
 * @property {string[]} toDeleteIds
 */

/**
 * @param {EffectLike} effect
 * @returns {{ key: string, changeKeys: string[] } | undefined}
 */
function importedEffectOf(effect) {
  return effect.flags?.[SYSTEM_ID]?.importedEffect;
}

/**
 * @param {EffectLike} effect
 * @returns {{ set: string, name: string } | undefined}
 */
function mentorChoiceOf(effect) {
  return effect.flags?.[SYSTEM_ID]?.mentorChoice;
}

/**
 * @param {EffectLike} existing
 * @param {EffectLike} next
 * @returns {boolean}
 */
function isEarlierImportOf(existing, next) {
  const was = mentorChoiceOf(existing);
  const is = mentorChoiceOf(next);
  if (!was || !is) return !was && !is && existing.name === next.name;
  return String(was.set) === String(is.set) && was.name === is.name;
}

/**
 * @param {EffectLike} effect
 * @param {Record<string, string>} selectedChoices
 * @returns {EffectLike}
 */
function withChoiceState(effect, selectedChoices) {
  const choice = mentorChoiceOf(effect);
  if (!choice) return effect;
  return { ...effect, disabled: selectedChoices[choice.set] !== choice.name };
}

/**
 * @param {EffectLike} current
 * @param {EffectLike} next
 * @returns {Record<string, unknown>}
 */
function effectUpdate(current, next) {
  const changes = current.changes;
  const importedKeys = new Set(
    importedEffectOf(current)?.changeKeys ?? changes.map((c) => c.key)
  );
  return {
    _id: current.id,
    name: next.name,
    img: next.img,
    transfer: next.transfer,
    changes: [
      ...changes.filter((c) => !importedKeys.has(c.key)),
      ...next.changes,
    ],
    flags: next.flags,
  };
}

/**
 * @param {EffectLike[]} existingEffects
 * @param {EffectLike[]} importedEffects
 * @param {Record<string, string>} selectedChoices
 * @returns {EffectSyncPlan}
 */
export function planEffectSync(
  existingEffects,
  importedEffects,
  selectedChoices
) {
  /** @type {Map<string, EffectLike>} */
  const byKey = new Map();
  for (const effect of existingEffects) {
    const key = importedEffectOf(effect)?.key;
    if (key && !byKey.has(key)) byKey.set(key, effect);
  }
  const earlier = existingEffects.filter((e) => !importedEffectOf(e));

  const toCreate = [];
  const toUpdate = [];
  for (const next of importedEffects) {
    const key = importedEffectOf(next).key;
    let current = byKey.get(key);
    if (current) {
      byKey.delete(key);
    } else {
      const index = earlier.findIndex((e) => isEarlierImportOf(e, next));
      if (index >= 0) [current] = earlier.splice(index, 1);
    }
    if (current) toUpdate.push(effectUpdate(current, next));
    else toCreate.push(withChoiceState(next, selectedChoices));
  }
  return {
    toCreate,
    toUpdate,
    toDeleteIds: [...byKey.values()].map((e) => e.id),
  };
}

/**
 * @param {any} item
 * @returns {EffectLike[]}
 */
function effectsOf(item) {
  return item.effects.contents;
}

/**
 * @param {any[]} existingItems
 * @param {any[]} importedItems
 * @returns {Array<EffectSyncPlan & { itemId: string }>}
 */
export function planItemEffectSync(existingItems, importedItems) {
  const { matched } = matchImported(existingItems, importedItems);
  return matched
    .map(([item, data]) => ({
      itemId: item.id,
      ...planEffectSync(
        effectsOf(item),
        data.effects ?? [],
        item.system.selectedChoices ?? {}
      ),
    }))
    .filter(
      (plan) =>
        plan.toCreate.length || plan.toUpdate.length || plan.toDeleteIds.length
    );
}

/**
 * @param {any} actor
 * @param {Array<EffectSyncPlan & { itemId: string }>} plans
 * @returns {Promise<void>}
 */
export async function applyItemEffectSync(actor, plans) {
  for (const plan of plans) {
    const item = actor.items.get(plan.itemId);
    if (item) await applyDocumentPlan(item, 'ActiveEffect', plan);
  }
}
