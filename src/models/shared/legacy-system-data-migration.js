import { migratableWorldPacks } from '@utils/game/world-packs.js';
import { planSystemDataRewrite } from './legacy-system-data.js';

/**
 * @param {{ pack?: string }} [operation]
 * @returns {{ diff: false, render: false, pack?: string }}
 */
function rawWrite(operation = {}) {
  return { diff: false, render: false, ...operation };
}

/**
 * @param {{ items?: { contents?: object[] }, updateEmbeddedDocuments: Function }} actor
 * @returns {Promise<number>}
 */
async function rewriteOwnedItems(actor) {
  const plan = planSystemDataRewrite('Item', actor.items?.contents ?? []);
  if (plan.length === 0) return 0;
  await actor.updateEmbeddedDocuments('Item', plan, rawWrite());
  return plan.length;
}

/**
 * @param {string} documentName
 * @param {object[]} documents
 * @param {{ pack?: string }} [operation]
 * @returns {Promise<number>}
 */
async function rewriteDocuments(documentName, documents, operation = {}) {
  const plan = planSystemDataRewrite(documentName, documents);
  if (plan.length > 0) {
    await CONFIG[documentName].documentClass.updateDocuments(
      plan,
      rawWrite(operation)
    );
  }
  let rewritten = plan.length;
  if (documentName === 'Actor') {
    for (const actor of documents) rewritten += await rewriteOwnedItems(actor);
  }
  return rewritten;
}

/**
 * @returns {Promise<number>}
 */
export async function rewriteWorldSystemData() {
  let rewritten = await rewriteDocuments('Actor', game.actors?.contents ?? []);
  rewritten += await rewriteDocuments('Item', game.items?.contents ?? []);
  for (const pack of migratableWorldPacks()) {
    rewritten += await rewriteDocuments(
      pack.metadata.type,
      await pack.getDocuments(),
      { pack: pack.collection }
    );
  }
  return rewritten;
}
