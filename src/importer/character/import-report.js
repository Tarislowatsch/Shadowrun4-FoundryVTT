/**
 * @typedef {'invalidItem'|'syncFailed'|'linkFailed'|'linkedActorFailed'|'critterTypeChanged'|'ownershipFailed'|'linkedStepFailed'} ImportProblemKind
 */

/**
 * @typedef {object} ImportProblem
 * @property {string} name
 * @property {string} message
 */

/**
 * @typedef {object} ImportProblemGroup
 * @property {ImportProblemKind} kind
 * @property {ImportProblem[]} entries
 */

/** @type {readonly ImportProblemKind[]} */
export const IMPORT_PROBLEM_KINDS = Object.freeze([
  'invalidItem',
  'syncFailed',
  'linkFailed',
  'linkedActorFailed',
  'critterTypeChanged',
  'ownershipFailed',
  'linkedStepFailed',
]);

export class ImportReport {
  /** @type {Array<ImportProblem & { kind: ImportProblemKind }>} */
  #entries = [];

  /**
   * @param {ImportProblemKind} kind
   * @param {string} name
   * @param {string} [message]
   */
  add(kind, name, message = '') {
    if (!IMPORT_PROBLEM_KINDS.includes(kind)) {
      throw new Error(`Unknown import problem kind "${kind}"`);
    }
    this.#entries.push({ kind, name, message });
  }

  /** @returns {number} */
  get size() {
    return this.#entries.length;
  }

  /** @returns {ImportProblemGroup[]} */
  groups() {
    return IMPORT_PROBLEM_KINDS.map((kind) => ({
      kind,
      entries: this.#entries
        .filter((entry) => entry.kind === kind)
        .map(({ name, message }) => ({ name, message })),
    })).filter((group) => group.entries.length);
  }
}
