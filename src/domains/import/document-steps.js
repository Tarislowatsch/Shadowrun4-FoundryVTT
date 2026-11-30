import { errorText } from './error-text.js';

/**
 * @typedef {object} DocumentPlan
 * @property {object[]} toCreate
 * @property {object[]} toUpdate
 * @property {string[]} toDeleteIds
 */

/**
 * @param {any} parent
 * @param {string} documentName
 * @param {DocumentPlan} plan
 * @returns {Promise<void>}
 */
export async function applyDocumentPlan(parent, documentName, plan) {
  if (plan.toDeleteIds.length) {
    await parent.deleteEmbeddedDocuments(documentName, plan.toDeleteIds);
  }
  if (plan.toUpdate.length) {
    await parent.updateEmbeddedDocuments(documentName, plan.toUpdate);
  }
  if (plan.toCreate.length) {
    await parent.createEmbeddedDocuments(documentName, plan.toCreate);
  }
}

/**
 * @template {string} S
 * @param {Array<{ step: S, run: () => unknown }>} steps
 * @returns {Promise<Array<{ step: S, message: string }>>}
 */
export async function runSteps(steps) {
  const failures = [];
  for (const { step, run } of steps) {
    try {
      await run();
    } catch (err) {
      failures.push({ step, message: errorText(err) });
    }
  }
  return failures;
}
