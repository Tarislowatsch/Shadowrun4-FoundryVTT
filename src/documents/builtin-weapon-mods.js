import { canonicalItemName } from '@utils/item-name-translations.js';

const WEAPON_TYPES = new Set(['Ranged Weapon', 'Melee Weapon']);
const MOD_TYPE = 'Weapon Mod';

/**
 * @typedef {{ name: string, rating: number }} BuiltInMod
 */

/**
 * @typedef {object} BuiltInModPlan
 * @property {Array<object>} creates
 * @property {Array<{ _id: string, 'system.installedModIds': string[] }>} updates
 * @property {string[]} missing
 */

/**
 * @param {any} item
 * @returns {boolean}
 */
function hasBuiltInMods(item) {
  return WEAPON_TYPES.has(item.type) && item.system?.builtInMods?.length > 0;
}

/**
 * @param {any} actor
 * @param {Set<string>} excludedIds
 * @returns {Set<string>}
 */
function claimedModIds(actor, excludedIds) {
  const claimed = new Set();
  for (const item of actor.items.filter((i) => !excludedIds.has(i.id))) {
    for (const id of item.system?.installedModIds ?? []) claimed.add(id);
  }
  return claimed;
}

/**
 * @param {object} source
 * @param {BuiltInMod} mod
 * @param {string} id
 * @returns {object}
 */
function builtInModData(source, mod, id) {
  const data = /** @type {any} */ ({ ...source, _id: id });
  for (const key of ['folder', 'sort', 'ownership']) delete data[key];
  return {
    ...data,
    system: {
      ...data.system,
      cost: 0,
      slotCost: 0,
      rating: mod.rating || data.system?.rating || 0,
    },
  };
}

/**
 * @param {any} actor
 * @param {any[]} weapons
 * @param {Map<string, object>} sources
 * @param {{ randomId: () => string }} options
 * @returns {BuiltInModPlan}
 */
export function planBuiltInModInstall(actor, weapons, sources, { randomId }) {
  /** @type {BuiltInModPlan} */
  const plan = { creates: [], updates: [], missing: [] };
  const targets = weapons.filter(hasBuiltInMods);
  const claimed = claimedModIds(actor, new Set(targets.map((w) => w.id)));

  for (const weapon of targets) {
    const keptIds = (weapon.system.installedModIds ?? []).filter(
      (id) => actor.items.get(id)?.type === MOD_TYPE && !claimed.has(id)
    );
    const newIds = [];
    for (const mod of weapon.system.builtInMods) {
      const source = sources.get(mod.name);
      if (!source) {
        plan.missing.push(mod.name);
        continue;
      }
      const id = randomId();
      plan.creates.push(builtInModData(source, mod, id));
      newIds.push(id);
    }
    for (const id of keptIds) claimed.add(id);
    const installedModIds = [...keptIds, ...newIds];
    if (
      newIds.length ||
      keptIds.length !== (weapon.system.installedModIds ?? []).length
    ) {
      plan.updates.push({
        _id: weapon.id,
        'system.installedModIds': installedModIds,
      });
    }
  }
  return plan;
}

/**
 * @param {string[]} names
 * @returns {Promise<Map<string, object>>}
 */
export async function findWeaponModSources(names) {
  const wanted = new Set(names);
  /** @type {Map<string, object>} */
  const sources = new Map();

  for (const item of game.items ?? []) {
    const name = canonicalItemName(item);
    if (item.type !== MOD_TYPE || !wanted.has(name) || sources.has(name))
      continue;
    sources.set(name, item.toObject());
  }

  for (const pack of game.packs ?? []) {
    if (sources.size === wanted.size) break;
    if (pack.documentName !== 'Item') continue;
    const index = await pack.getIndex({ fields: ['system.nameEn'] });
    for (const entry of index) {
      const name = canonicalItemName(entry);
      if (entry.type !== MOD_TYPE || !wanted.has(name) || sources.has(name))
        continue;
      const doc = await pack.getDocument(entry._id);
      if (doc) sources.set(name, doc.toObject());
    }
  }
  return sources;
}

/**
 * @param {any} actor
 * @param {any[]} createdItems
 * @returns {Promise<void>}
 */
export async function installBuiltInWeaponMods(actor, createdItems) {
  const weapons = createdItems.filter(hasBuiltInMods);
  if (!weapons.length) return;

  const names = weapons.flatMap((w) => w.system.builtInMods.map((m) => m.name));
  const sources = await findWeaponModSources(names);
  const plan = planBuiltInModInstall(actor, weapons, sources, {
    randomId: () => foundry.utils.randomID(),
  });

  if (plan.creates.length) {
    await actor.createEmbeddedDocuments('Item', plan.creates, {
      keepId: true,
    });
  }
  if (plan.updates.length) {
    await actor.updateEmbeddedDocuments('Item', plan.updates);
  }
  if (plan.missing.length) {
    ui.notifications?.warn(
      game.i18n.format('sr4.weaponmod.builtInMissing', {
        names: [...new Set(plan.missing)].join(', '),
      })
    );
  }
}
