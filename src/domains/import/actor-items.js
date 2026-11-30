import {
  ImportPlacement,
  PLACEMENT_FIELDS,
} from '@models/import/import-placement.model.js';
import { normalizeSkillKey } from '@models/actions/skill-lookup.js';
import { toItemData } from './to-item-data.js';
import { ImportValidationError } from './import-validation-error.js';
import {
  importId,
  importSourceName,
  isRecord,
  validatedImportModel,
} from './import-source.js';
import { createImportKeyAssigner, importKeyOf } from './import-provenance.js';

/**
 * @typedef {import('./weapon-item-data.js').ImportedItemData & { flags?: Record<string, any> }} ActorItemData
 */

/**
 * @typedef {object} InvalidImportItem
 * @property {string} name
 * @property {string} key
 * @property {string} [label]
 * @property {boolean} [parentSkipped]
 */

/**
 * @typedef {object} ModLink
 * @property {string} hostKey
 * @property {string[]} modKeys
 */

/**
 * @typedef {object} AmmoLink
 * @property {string} weaponKey
 * @property {string} ammoKey
 * @property {number} currentAmmo
 */

/**
 * @typedef {object} ActorItems
 * @property {ActorItemData[]} items
 * @property {ModLink[]} modLinks
 * @property {AmmoLink[]} ammoLinks
 * @property {string[]} vision
 * @property {Array<{ kind: 'linkFailed', link: 'ammo', message: string }>} linkProblems
 * @property {InvalidImportItem[]} invalidItems
 */

/**
 * @typedef {object} ActorItemOptions
 * @property {string} module
 * @property {import('./implant-item-data.js').EssenceModifiers | null} [essenceModifiers]
 * @property {ActorItemData[]} [canonicalSkills]
 * @property {{ system?: Record<string, any> } | null} [metatypeTemplate]
 */

/**
 * @typedef {object} ParsedEntry
 * @property {Record<string, any>} entry
 * @property {string} name
 * @property {string} key
 * @property {string} ref
 * @property {ImportPlacement | null} placement
 * @property {ActorItemData | null} data
 * @property {ImportValidationError | null} error
 */

/**
 * @param {InvalidImportItem[]} items
 * @returns {Array<InvalidImportItem & { kind: 'invalidItem' }>}
 */
export function invalidItemProblems(items) {
  return items.map((item) => ({ kind: 'invalidItem', ...item }));
}

/** @type {Readonly<Record<string, string>>} */
const RESERVED_ITEM_TYPES = Object.freeze({ implant: 'Implant' });

/**
 * @param {Record<string, any>} source
 * @param {{ system?: Record<string, any> } | null | undefined} template
 * @returns {Record<string, any>}
 */
function withTemplateFields(source, template) {
  if (source.itemType !== 'metatype' || !template?.system) return source;
  const { qualities, powers, optionalPowers } = template.system;
  return {
    ...(qualities && {
      qualities: {
        positive: [...(qualities.positive ?? [])],
        negative: [...(qualities.negative ?? [])],
      },
    }),
    ...(powers && { powers: [...powers] }),
    ...(optionalPowers && { optionalPowers: [...optionalPowers] }),
    ...source,
  };
}

/**
 * @param {unknown} entry
 * @param {ActorItemOptions} options
 * @returns {ParsedEntry}
 */
function parseEntry(entry, { essenceModifiers, metatypeTemplate }) {
  const name = importSourceName(entry);
  /** @type {ParsedEntry} */
  const parsed = {
    entry: isRecord(entry) ? entry : {},
    name,
    key: '',
    ref: '',
    placement: null,
    data: null,
    error: null,
  };
  try {
    if (!isRecord(entry)) {
      throw new ImportValidationError(name, 'expected an object');
    }
    parsed.key = importId(entry, 'key');
    parsed.ref = importId(entry, 'ref');
    const source = { ...entry };
    delete source.key;
    delete source.ref;
    const rawPlacement = {};
    for (const field of PLACEMENT_FIELDS) {
      if (field in source) rawPlacement[field] = source[field];
      delete source[field];
    }
    parsed.placement = validatedImportModel(
      ImportPlacement,
      rawPlacement,
      name
    );
    parsed.data = toItemData(withTemplateFields(source, metatypeTemplate), {
      essenceModifiers,
    });
  } catch (err) {
    if (!(err instanceof ImportValidationError)) throw err;
    parsed.error = err;
  }
  return parsed;
}

/**
 * @param {ParsedEntry} parsed
 * @returns {string[]}
 */
function referencesOf(parsed) {
  return [parsed.key, parsed.ref].filter(Boolean);
}

/**
 * @param {ParsedEntry} parsed
 * @param {Set<string>} references
 * @returns {ParsedEntry}
 */
function withKnownHost(parsed, references) {
  const target = parsed.placement?.attachedTo;
  if (parsed.error || !target || references.has(target)) return parsed;
  return {
    ...parsed,
    error: new ImportValidationError(
      parsed.name,
      `attachedTo "${target}" matches no item key or ref`
    ),
  };
}

/**
 * @param {ParsedEntry[]} parsed
 * @param {Map<string, ParsedEntry>} byKey
 * @returns {(entry: ParsedEntry) => 'ok' | 'invalid' | 'parentSkipped'}
 */
function statusResolver(parsed, byKey) {
  /** @type {Map<ParsedEntry, 'ok' | 'invalid' | 'parentSkipped'>} */
  const status = new Map();
  const resolve = (entry, depth) => {
    if (status.has(entry)) return status.get(entry);
    const host = byKey.get(entry.placement?.attachedTo ?? '');
    const hostSkipped =
      host && host !== entry && depth < parsed.length
        ? resolve(host, depth + 1) !== 'ok'
        : false;
    let result = entry.error ? 'invalid' : 'ok';
    if (hostSkipped) result = 'parentSkipped';
    status.set(entry, result);
    return result;
  };
  return (entry) => resolve(entry, 0);
}

/**
 * @param {ParsedEntry} parsed
 * @param {Map<string, ParsedEntry>} byKey
 * @param {boolean} parentSkipped
 * @returns {InvalidImportItem}
 */
function invalidItemOf(parsed, byKey, parentSkipped) {
  const host = byKey.get(parsed.placement?.attachedTo ?? '');
  return {
    name: parsed.name,
    key: parsed.key,
    ...(host ? { label: `${host.name}: ${parsed.name}` } : {}),
    ...(parentSkipped ? { parentSkipped: true } : {}),
  };
}

/**
 * @param {ActorItemData[]} canonicalSkills
 * @param {Array<{ data: ActorItemData, canonicalName: string }>} activeSkills
 * @returns {ActorItemData[]}
 */
function mergeCanonicalSkills(canonicalSkills, activeSkills) {
  const skills = canonicalSkills.map((skill) => ({
    ...skill,
    system: { ...skill.system },
  }));
  /** @type {Map<string, ActorItemData>} */
  const byName = new Map();
  for (const skill of skills) {
    const key = normalizeSkillKey(skill.name);
    if (!byName.has(key)) byName.set(key, skill);
  }
  for (const { data, canonicalName } of activeSkills) {
    const target = byName.get(normalizeSkillKey(canonicalName || data.name));
    if (!target) continue;
    if (canonicalName) target.name = data.name;
    target.system.rating = data.system.rating;
    if (data.system.specialization) {
      target.system.specialization = data.system.specialization;
    }
  }
  return skills;
}

/**
 * @param {unknown[]} entries
 * @param {ActorItemOptions} options
 * @returns {ActorItems}
 */
export function buildActorItems(entries, options) {
  const { module, canonicalSkills = [] } = options;
  const parsedEntries = entries.map((entry) => parseEntry(entry, options));
  const references = new Set(parsedEntries.flatMap(referencesOf));
  const resolved = parsedEntries.map((parsed) =>
    withKnownHost(parsed, references)
  );
  const byKey = indexByReference(resolved);
  const { items, invalidItems, activeSkills, knowledgeSkills, assignedKeys } =
    classifyEntries(resolved, byKey, createImportKeyAssigner(module));

  return {
    items: [
      ...items,
      ...mergeCanonicalSkills(canonicalSkills, activeSkills),
      ...knowledgeSkills,
    ],
    modLinks: modLinksOf(resolved, byKey, assignedKeys),
    ammoLinks: ammoLinksOf(resolved, byKey, assignedKeys),
    vision: visionOf(resolved, assignedKeys),
    linkProblems: unknownAmmoOf(resolved, references, assignedKeys),
    invalidItems,
  };
}

/**
 * @param {ParsedEntry[]} resolved
 * @returns {Map<string, ParsedEntry>}
 */
function indexByReference(resolved) {
  /** @type {Map<string, ParsedEntry>} */
  const byKey = new Map();
  for (const parsed of resolved) {
    for (const reference of referencesOf(parsed)) {
      if (!byKey.has(reference)) byKey.set(reference, parsed);
    }
  }
  return byKey;
}

/**
 * @param {ParsedEntry[]} resolved
 * @param {Map<string, ParsedEntry>} byKey
 * @param {ReturnType<typeof createImportKeyAssigner>} assignKey
 * @returns {{ items: ActorItemData[], invalidItems: InvalidImportItem[], activeSkills: Array<{ data: ActorItemData, canonicalName: string }>, knowledgeSkills: ActorItemData[], assignedKeys: Map<ParsedEntry, string> }}
 */
function classifyEntries(resolved, byKey, assignKey) {
  const statusOf = statusResolver(resolved, byKey);
  /** @type {ActorItemData[]} */
  const items = [];
  /** @type {InvalidImportItem[]} */
  const invalidItems = [];
  /** @type {Array<{ data: ActorItemData, canonicalName: string }>} */
  const activeSkills = [];
  /** @type {ActorItemData[]} */
  const knowledgeSkills = [];
  /** @type {Map<ParsedEntry, string>} */
  const assignedKeys = new Map();

  for (const parsed of resolved) {
    const status = statusOf(parsed);
    if (status !== 'ok') {
      if (parsed.error) console.warn(parsed.error.message, parsed.error.cause);
      invalidItems.push(
        invalidItemOf(parsed, byKey, status === 'parentSkipped')
      );
      const reservedType = RESERVED_ITEM_TYPES[parsed.entry.itemType];
      if (reservedType) {
        assignKey(
          { type: reservedType, name: String(parsed.entry.name ?? '').trim() },
          parsed.key
        );
      }
      continue;
    }
    const data = /** @type {ActorItemData} */ (parsed.data);
    if (data.type === 'Skill') {
      if (data.system.type === 'knowledge') knowledgeSkills.push(data);
      else
        activeSkills.push({
          data,
          canonicalName: parsed.entry.canonicalName ?? '',
        });
      continue;
    }
    const item = assignKey(data, parsed.key);
    assignedKeys.set(parsed, /** @type {string} */ (importKeyOf(item)));
    items.push(item);
  }
  return { items, invalidItems, activeSkills, knowledgeSkills, assignedKeys };
}

/**
 * @param {ParsedEntry[]} resolved
 * @param {Map<string, ParsedEntry>} byKey
 * @param {Map<ParsedEntry, string>} assignedKeys
 * @returns {ModLink[]}
 */
function modLinksOf(resolved, byKey, assignedKeys) {
  /** @type {Map<string, string[]>} */
  const links = new Map();
  for (const parsed of resolved) {
    const modKey = assignedKeys.get(parsed);
    const host = byKey.get(parsed.placement?.attachedTo ?? '');
    const hostKey = host && assignedKeys.get(host);
    if (!modKey || !hostKey || !parsed.placement?.installed) continue;
    links.set(hostKey, [...(links.get(hostKey) ?? []), modKey]);
  }
  return [...links].map(([hostKey, modKeys]) => ({ hostKey, modKeys }));
}

/**
 * @param {ParsedEntry[]} resolved
 * @param {Map<string, ParsedEntry>} byKey
 * @param {Map<ParsedEntry, string>} assignedKeys
 * @returns {AmmoLink[]}
 */
function ammoLinksOf(resolved, byKey, assignedKeys) {
  /** @type {AmmoLink[]} */
  const links = [];
  for (const parsed of resolved) {
    const weaponKey = assignedKeys.get(parsed);
    const ammo = byKey.get(parsed.placement?.loadedAmmo ?? '');
    const ammoKey = ammo && assignedKeys.get(ammo);
    if (!weaponKey || !ammoKey) continue;
    links.push({
      weaponKey,
      ammoKey,
      currentAmmo: /** @type {ImportPlacement} */ (parsed.placement)
        .loadedRounds,
    });
  }
  return links;
}

/**
 * @param {ParsedEntry[]} resolved
 * @param {Map<ParsedEntry, string>} assignedKeys
 * @returns {string[]}
 */
function visionOf(resolved, assignedKeys) {
  const modes = resolved
    .filter((parsed) => assignedKeys.has(parsed))
    .flatMap((parsed) =>
      parsed.entry.itemType === 'implant' ? (parsed.entry.vision ?? []) : []
    );
  return [...new Set(modes)];
}

/**
 * @param {ParsedEntry[]} resolved
 * @param {Set<string>} references
 * @param {Map<ParsedEntry, string>} assignedKeys
 * @returns {Array<{ kind: 'linkFailed', link: 'ammo', message: string }>}
 */
function unknownAmmoOf(resolved, references, assignedKeys) {
  return resolved
    .filter((parsed) => {
      const target = parsed.placement?.loadedAmmo;
      return assignedKeys.has(parsed) && target && !references.has(target);
    })
    .map((parsed) => ({
      kind: 'linkFailed',
      link: 'ammo',
      message: `${parsed.name}: loadedAmmo "${parsed.placement?.loadedAmmo}" matches no item key or ref`,
    }));
}
