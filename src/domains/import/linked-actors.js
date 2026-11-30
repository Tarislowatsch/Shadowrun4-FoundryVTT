import { resolveCritterTemplate } from '@domains/summoned-entity/dialogs/summoning.js';
import { buildCritterActorData } from '@domains/summoned-entity/build-critter.js';
import { LINKED_ACTOR_FIELDS } from '@domains/summoned-entity/owner-link.js';
import { buildActorItems, invalidItemProblems } from './actor-items.js';
import { errorText } from './error-text.js';
import { createImportKeyAssigner } from './import-provenance.js';
import { importId, importSourceName, readImportId } from './import-source.js';
import { ImportValidationError } from './import-validation-error.js';
import { importActorModel } from './to-actor-data.js';

/**
 * @typedef {import('./actor-items.js').InvalidImportItem} InvalidImportItem
 */

/**
 * @typedef {object} LinkedActorData
 * @property {string} name
 * @property {string} type
 * @property {string} [img]
 * @property {Record<string, any>} system
 * @property {object[]} items
 * @property {Record<string, any>} flags
 */

/**
 * @typedef {object} PreparedLinkedActor
 * @property {LinkedActorData} data
 * @property {string | null} importedImage
 * @property {InvalidImportItem[]} invalidItems
 */

/**
 * @typedef {{ kind: 'linkedActorFailed' | 'ownershipFailed', name: string, message: string } | { kind: 'linkedStepFailed', message: string } | (InvalidImportItem & { kind: 'invalidItem' })} LinkedActorProblem
 */

const LINKED_ACTOR_TYPES = Object.freeze(Object.keys(LINKED_ACTOR_FIELDS));

const KEPT_CRITTER_FIELDS = Object.freeze(['bound', 'notes']);

/**
 * @param {string} name
 * @param {string} type
 * @returns {Promise<any>}
 */
async function critterTemplate(name, type) {
  try {
    return await resolveCritterTemplate(name, type);
  } catch (err) {
    console.warn(err);
    return null;
  }
}

/**
 * @param {import('./character-actor-data.js').ImportedActorData} data
 * @param {Record<string, any>} model
 * @returns {Promise<{ system: Record<string, any>, items: object[], img: string | null }>}
 */
async function critterData(data, model) {
  const { typeField, levelField, bondCountField } =
    LINKED_ACTOR_FIELDS[/** @type {'spirit'|'sprite'} */ (data.type)];
  const typeName = model[typeField];
  const template = await critterTemplate(typeName, data.type);
  if (!template) return { system: data.system, items: [], img: data.img };
  const built = await buildCritterActorData(
    template.system,
    typeName,
    model[levelField]
  );
  const state = Object.fromEntries(
    [bondCountField, ...KEPT_CRITTER_FIELDS].map((field) => [
      field,
      data.system[field],
    ])
  );
  return {
    system: { ...built.system, ...state },
    items: built.items,
    img: data.img ?? template.img,
  };
}

/**
 * @param {string} vehicleName
 * @param {unknown[]} entries
 * @param {string} module
 * @returns {{ items: object[], invalidItems: InvalidImportItem[] }}
 */
function vehicleItems(vehicleName, entries, module) {
  /** @type {InvalidImportItem[]} */
  const foreign = [];
  const mods = entries.filter((entry) => {
    const record = /** @type {Record<string, unknown> | null} */ (entry);
    const isMod = record?.itemType === 'vehicleMod';
    if (!isMod) {
      foreign.push({
        name: importSourceName(entry),
        key: readImportId(entry, 'key') ?? '',
      });
    }
    return isMod;
  });
  const { items, invalidItems } = buildActorItems(mods, { module });
  return {
    items,
    invalidItems: [...invalidItems, ...foreign].map((item) => ({
      ...item,
      label: `${vehicleName}: ${item.name}`,
    })),
  };
}

/**
 * @param {unknown} entry
 * @returns {{ source: Record<string, unknown>, items?: unknown }}
 */
function splitEntry(entry) {
  if (!entry || typeof entry !== 'object') {
    return { source: /** @type {any} */ (entry) };
  }
  const { items = [], ...source } = /** @type {Record<string, unknown>} */ (
    entry
  );
  delete source.key;
  return { source, items };
}

/**
 * @param {unknown} entry
 * @param {string} module
 * @returns {Promise<Omit<PreparedLinkedActor, 'data'> & { data: Omit<LinkedActorData, 'flags'> }>}
 */
async function prepareLinkedActor(entry, module) {
  const { source, items } = splitEntry(entry);
  const { model, data } = importActorModel(source);
  if (!LINKED_ACTOR_TYPES.includes(data.type)) {
    throw new ImportValidationError(
      data.name,
      `linked actors must be one of ${LINKED_ACTOR_TYPES.join(', ')}`
    );
  }
  if (data.type === 'vehicle') {
    if (!Array.isArray(items)) {
      throw new ImportValidationError(data.name, 'items must be an array');
    }
    const built = vehicleItems(data.name, items, module);
    const { img, ...rest } = data;
    return {
      data: { ...rest, ...(img ? { img } : {}), items: built.items },
      importedImage: img,
      invalidItems: built.invalidItems,
    };
  }
  const { system, items: critterItems, img } = await critterData(data, model);
  return {
    data: {
      name: data.name,
      type: data.type,
      ...(img ? { img } : {}),
      system,
      items: critterItems,
    },
    importedImage: data.img,
    invalidItems: [],
  };
}

/**
 * @param {unknown[]} entries
 * @param {{ module: string }} options
 * @returns {Promise<{ linked: PreparedLinkedActor[], problems: LinkedActorProblem[] }>}
 */
export async function buildLinkedActors(entries, { module }) {
  const assignKey = createImportKeyAssigner(module);
  /** @type {PreparedLinkedActor[]} */
  const linked = [];
  /** @type {LinkedActorProblem[]} */
  const problems = [];
  for (const entry of entries) {
    try {
      const prepared = await prepareLinkedActor(entry, module);
      const key = importId(entry, 'key', prepared.data.name);
      linked.push({
        data: /** @type {LinkedActorData} */ (assignKey(prepared.data, key)),
        importedImage: prepared.importedImage,
        invalidItems: prepared.invalidItems,
      });
    } catch (err) {
      if (!(err instanceof ImportValidationError)) throw err;
      console.warn(err.message, err.cause);
      problems.push({
        kind: 'linkedActorFailed',
        name: err.itemName,
        message: err.message,
      });
    }
  }
  return { linked, problems };
}

/**
 * @param {any} owner
 * @param {LinkedActorData} data
 * @returns {LinkedActorData}
 */
function ownedBy(owner, data) {
  const field = LINKED_ACTOR_FIELDS[data.type].ownerField;
  return { ...data, system: { ...data.system, [field]: owner.uuid } };
}

/**
 * @param {any} created
 * @param {any} owner
 * @returns {Promise<void>}
 */
async function grantPlayerOwnership(created, owner) {
  const player = game.users?.find((user) => user.character?.id === owner.id);
  if (!player) return;
  await created.update({
    ownership: { [player.id]: CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER },
  });
}

/**
 * @param {any} owner
 * @param {PreparedLinkedActor} entry
 * @returns {Promise<LinkedActorProblem[]>}
 */
async function createLinkedActor(owner, { data, invalidItems }) {
  let created;
  try {
    created = await Actor.create(ownedBy(owner, data), { renderSheet: false });
  } catch (err) {
    return [
      { kind: 'linkedActorFailed', name: data.name, message: errorText(err) },
    ];
  }
  if (!created) return [];
  /** @type {LinkedActorProblem[]} */
  const problems = invalidItemProblems(invalidItems);
  try {
    await grantPlayerOwnership(created, owner);
  } catch (err) {
    console.error(err);
    problems.push({
      kind: 'ownershipFailed',
      name: created.name,
      message: errorText(err),
    });
  }
  return problems;
}

/**
 * @param {any} owner
 * @param {PreparedLinkedActor[]} linked
 * @returns {Promise<LinkedActorProblem[]>}
 */
export async function createLinkedActors(owner, linked) {
  const results = await Promise.all(
    linked.map((entry) => createLinkedActor(owner, entry))
  );
  return results.flat();
}
