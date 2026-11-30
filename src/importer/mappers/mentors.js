import {
  importSourceOf,
  lower,
  mappedName,
  normalizeSkillKey,
  parseNumber,
} from './helpers.js';
import { systemApi } from '@sheets/importer/system-api.js';

/** @type {Readonly<Record<string, string>>} */
const CATEGORY_ALIASES = Object.freeze({
  disonance: 'Dissonance',
  tier: 'Animal',
  andere: 'Other',
  toxisch: 'Toxic',
  resonanz: 'Resonance',
  dissonanz: 'Dissonance',
});

/**
 * @param {unknown} raw
 * @returns {string}
 */
function normalizeMentorCategory(raw) {
  const normalized = lower(raw);
  return (
    systemApi().import.vocabulary.mentorCategories.find(
      (c) => c.toLowerCase() === normalized
    ) ??
    CATEGORY_ALIASES[normalized] ??
    'Other'
  );
}

/**
 * @param {Element} element
 * @returns {Record<string, string>}
 */
function attrsOf(element) {
  /** @type {Record<string, string>} */
  const attrs = {};
  for (const attr of Array.from(element.attributes)) {
    attrs[attr.name] = attr.value;
  }
  return attrs;
}

/**
 * @param {Element} element
 * @param {string} tag
 * @returns {string | undefined}
 */
function childText(element, tag) {
  const child = [...element.children].find(
    (c) => c.tagName.toLowerCase() === tag
  );
  return child?.textContent;
}

/**
 * @typedef {{ kind: 'spellcategory', name: string, val: number }
 *   | { kind: 'specificskill', name: string, bonus: number }
 *   | { kind: 'damageresistance', value: number }
 *   | { kind: 'selectskill', skillcategory: string }
 *   | { kind: 'selecttext' }
 *   | { kind: 'unknown', tag: string, text: string, attrs: Record<string, string> }} MentorBonusEntry
 */

/**
 * Walks the children of a `<bonus>` element (mentors/paragons XML), producing
 * normalised bonus entries. Only reads `tagName`, `children`, `textContent`
 * and `attributes` so it also works against the fake DOM nodes used in tests.
 *
 * @param {Element | undefined | null} bonusElement
 * @returns {MentorBonusEntry[]}
 */
export function parseMentorBonusEntries(bonusElement) {
  /** @type {MentorBonusEntry[]} */
  const entries = [];
  if (!bonusElement) return entries;

  for (const child of bonusElement.children) {
    const tag = child.tagName.toLowerCase();
    const attrs = attrsOf(child);

    switch (tag) {
      case 'spellcategory': {
        const name = childText(child, 'name') ?? attrs.name ?? '';
        const valText =
          childText(child, 'val') ?? attrs.val ?? child.textContent;
        entries.push({
          kind: 'spellcategory',
          name: name.trim(),
          val: parseNumber(valText, 0),
        });
        break;
      }
      case 'specificskill': {
        const name = childText(child, 'name') ?? attrs.name ?? '';
        const bonusText =
          childText(child, 'bonus') ?? attrs.bonus ?? child.textContent;
        entries.push({
          kind: 'specificskill',
          name: name.trim(),
          bonus: parseNumber(bonusText, 0),
        });
        break;
      }
      case 'damageresistance': {
        const valueText = child.textContent.trim() || attrs.val;
        entries.push({
          kind: 'damageresistance',
          value: parseNumber(valueText, 0),
        });
        break;
      }
      case 'selectskill': {
        entries.push({
          kind: 'selectskill',
          skillcategory: attrs.skillcategory ?? '',
        });
        break;
      }
      case 'selecttext': {
        entries.push({ kind: 'selecttext' });
        break;
      }
      default: {
        entries.push({
          kind: 'unknown',
          tag,
          text: child.textContent.trim(),
          attrs,
        });
      }
    }
  }
  return entries;
}

/** @type {ReadonlyArray<[string, RegExp[]]>} */
const TYPED_RESISTANCE_PATTERNS = Object.freeze([
  [
    'physicalDamageResistance',
    [
      /resist\w*\s+physical\s+damage/i,
      /gegen\s+körperlichen\s+schaden/i,
      /résister\s+aux\s+dommages\s+physiques/i,
      /身体ダメージに対する抵抗/,
    ],
  ],
  [
    'stunDamageResistance',
    [
      /resist\w*\s+stun\s+damage/i,
      /gegen\s+geistigen\s+schaden/i,
      /résister\s+aux\s+dommages\s+étourdissants/i,
      /精神ダメージに対する抵抗/,
    ],
  ],
]);

/**
 * @param {string} text
 * @returns {string}
 */
function damageResistanceTarget(text) {
  const match = TYPED_RESISTANCE_PATTERNS.find(([, patterns]) =>
    patterns.some((pattern) => pattern.test(text))
  );
  return match ? match[0] : 'damageResistance';
}

/**
 * @typedef {{ target: string, key?: string, value: number }} ImportModifier
 */

/**
 * @typedef {object} ResistanceText
 * @property {string} advantage
 * @property {string} disadvantage
 */

/**
 * @param {MentorBonusEntry[]} entries
 * @param {ResistanceText} text
 * @returns {ImportModifier[]}
 */
export function bonusEntriesToModifiers(entries, text) {
  const { skills, spellCategories } = systemApi().import.vocabulary;
  /** @type {ImportModifier[]} */
  const modifiers = [];

  for (const entry of entries) {
    switch (entry.kind) {
      case 'specificskill': {
        const key = normalizeSkillKey(entry.name);
        if (skills.includes(key)) {
          modifiers.push({ target: 'skill', key, value: entry.bonus });
        }
        break;
      }
      case 'spellcategory': {
        const key = entry.name.trim().toUpperCase();
        if (spellCategories.includes(key)) {
          modifiers.push({ target: 'spellCategory', key, value: entry.val });
        }
        break;
      }
      case 'damageresistance': {
        const description =
          entry.value < 0 ? text.disadvantage : text.advantage;
        modifiers.push({
          target: damageResistanceTarget(description),
          value: entry.value,
        });
        break;
      }
      default:
        break;
    }
  }

  return modifiers;
}

/**
 * Detaches `<bonus>`/`<choices>` from a mentor/paragon element (the data-XML
 * and character-XML shapes share this schema) and returns their parsed form,
 * so a subsequent `elementToRecord` call doesn't flatten them away.
 *
 * @param {Element} mentorElement
 * @returns {{ bonus: MentorBonusEntry[], choices: MentorChoiceRecord[] }}
 */
export function detachMentorBonusAndChoices(mentorElement) {
  const bonusEl = mentorElement.querySelector(':scope > bonus');
  const choicesEl = mentorElement.querySelector(':scope > choices');

  const bonus = parseMentorBonusEntries(bonusEl);
  const choices = choicesEl
    ? [...choicesEl.querySelectorAll(':scope > choice')].map((choiceEl) => ({
        set: choiceEl.getAttribute('set') || '1',
        name: choiceEl.querySelector(':scope > name')?.textContent.trim() ?? '',
        bonus: parseMentorBonusEntries(
          choiceEl.querySelector(':scope > bonus')
        ),
      }))
    : [];

  bonusEl?.remove();
  choicesEl?.remove();

  return { bonus, choices };
}

/**
 * @param {Record<string, unknown>} record
 * @returns {boolean}
 */
export function isParagonRecord(record) {
  return systemApi().import.vocabulary.paragonCategories.includes(
    normalizeMentorCategory(record.category)
  );
}

/**
 * @typedef {object} MentorChoiceRecord
 * @property {string | number} set
 * @property {string} name
 * @property {MentorBonusEntry[]} bonus
 */

/**
 * @param {Record<string, unknown>} record
 * @returns {object}
 */
export function toImportMentor(record) {
  const advantage = String(record.advantage ?? '').trim();
  const disadvantage = String(record.disadvantage ?? '').trim();
  const bonusEntries = /** @type {MentorBonusEntry[]} */ (record._bonus ?? []);
  const choiceEntries = /** @type {MentorChoiceRecord[]} */ (
    record._choices ?? []
  );

  return {
    itemType: 'mentor',
    name: mappedName(record, 'Unnamed Mentor Spirit'),
    category: normalizeMentorCategory(record.category),
    advantage,
    disadvantage,
    modifiers: bonusEntriesToModifiers(bonusEntries, {
      advantage,
      disadvantage,
    }),
    choices: uniqueChoices(choiceEntries).map(({ set, name, bonus }) => ({
      set,
      name,
      modifiers: bonusEntriesToModifiers(bonus, {
        advantage: name,
        disadvantage: name,
      }),
    })),
    source: importSourceOf(record),
  };
}

/**
 * @param {MentorChoiceRecord[]} choiceEntries
 * @returns {Array<{ set: number, name: string, bonus: MentorBonusEntry[] }>}
 */
function uniqueChoices(choiceEntries) {
  const seen = new Set();
  const choices = [];
  for (const choice of choiceEntries) {
    const name = String(choice.name ?? '').trim();
    const set = Math.max(1, Math.round(parseNumber(choice.set, 1)));
    const id = `${set}:${name}`;
    if (!name || seen.has(id)) continue;
    seen.add(id);
    choices.push({ set, name, bonus: choice.bonus ?? [] });
  }
  return choices;
}
