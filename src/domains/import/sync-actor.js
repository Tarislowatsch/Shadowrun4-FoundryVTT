import { invalidItemProblems } from './actor-items.js';
import { buildImportedActor, linkImportedItems } from './create-actor.js';
import { runSteps } from './document-steps.js';
import {
  applyLinkedSync,
  planLinkedSync,
  withAdopted,
} from './linked-actor-sync.js';
import {
  askAdoptUnflaggedLinkedActors,
  askKeepDescriptionFields,
  askKeepRemovedConnections,
  askKeepRemovedLinkedActors,
} from './dialogs/reimport-dialogs.js';
import {
  buildReimportSystemUpdate,
  planConnectionSync,
  planDescriptionSync,
  removedConnections,
  resolveConnections,
} from './reimport-update.js';
import {
  planGenericItemSync,
  planSkillSync,
  withoutInvalidDeletes,
} from './sync-character.js';
import { applyItemEffectSync, planItemEffectSync } from './sync-effects.js';
import { SYSTEM_ID } from '@utils/game/system-id.js';

/**
 * @typedef {'delete' | 'update' | 'effects' | 'create'} SyncStep
 * @typedef {import('./create-actor.js').ImportProblem | import('./linked-actor-sync.js').LinkedSyncProblem | { kind: 'syncFailed', step: SyncStep, message: string }} SyncProblem
 */

/**
 * @param {any} actor
 * @param {Record<string, any>} data
 * @returns {Promise<Record<string, any> | null>}
 */
async function askSystemUpdate(actor, data) {
  const connectionPlan = planConnectionSync(
    actor.system.connections,
    data.system.connections
  );
  const keepConnectionKeys = await askKeepRemovedConnections(
    removedConnections(connectionPlan)
  );
  if (!keepConnectionKeys) return null;
  const descriptionPlan = planDescriptionSync(
    actor.system,
    data.system,
    actor.getFlag(SYSTEM_ID, 'importedDescription')
  );
  const keepConflictingFields = await askKeepDescriptionFields(
    descriptionPlan.conflicts
  );
  if (!keepConflictingFields) return null;
  return buildReimportSystemUpdate(data.system, {
    connections: resolveConnections(connectionPlan, keepConnectionKeys),
    keepDescriptionFields: [...descriptionPlan.keep, ...keepConflictingFields],
  });
}

/**
 * @param {any} actor
 * @param {object[]} items
 * @param {import('./actor-items.js').InvalidImportItem[]} invalidItems
 * @returns {Promise<{ problems: SyncProblem[], createdIds: Set<string> }>}
 */
async function syncItems(actor, items, invalidItems) {
  const importedSkills = items.filter((i) => i.type === 'Skill');
  const importedRest = items.filter((i) => i.type !== 'Skill');
  const existingRest = actor.items.contents.filter((i) => i.type !== 'Skill');

  const skillPlan = planSkillSync(actor.items.contents, importedSkills);
  const itemPlan = planGenericItemSync(existingRest, importedRest);
  const effectPlans = planItemEffectSync(existingRest, importedRest);

  const toCreate = [...skillPlan.toCreate, ...itemPlan.toCreate];
  const toUpdate = [...skillPlan.toUpdate, ...itemPlan.toUpdate];
  const toDeleteIds = [
    ...skillPlan.toDeleteIds,
    ...withoutInvalidDeletes(itemPlan.toDeleteIds, existingRest, invalidItems),
  ];

  /** @type {Set<string>} */
  const createdIds = new Set();
  /** @type {Array<{ step: SyncStep, run: () => Promise<unknown> }>} */
  const steps = [
    {
      step: 'delete',
      run: async () =>
        toDeleteIds.length &&
        actor.deleteEmbeddedDocuments('Item', toDeleteIds, {
          keepImplantOptions: true,
        }),
    },
    {
      step: 'update',
      run: async () =>
        toUpdate.length && actor.updateEmbeddedDocuments('Item', toUpdate),
    },
    {
      step: 'effects',
      run: () => applyItemEffectSync(actor, effectPlans),
    },
    {
      step: 'create',
      run: async () => {
        if (!toCreate.length) return;
        const created = await actor.createEmbeddedDocuments('Item', toCreate);
        for (const item of created) createdIds.add(item.id);
      },
    },
  ];

  const failures = await runSteps(steps);
  return {
    problems: failures.map((failure) => ({ kind: 'syncFailed', ...failure })),
    createdIds,
  };
}

/**
 * @param {any} actor
 * @param {unknown} source
 * @param {{ module: string }} options
 * @returns {Promise<{ actor: any, problems: SyncProblem[], cancelled: boolean }>}
 */
export async function syncActor(actor, source, { module }) {
  const {
    actorData,
    modLinks,
    ammoLinks,
    invalidItems,
    linkProblems,
    linkedActors,
    linkedActorProblems,
  } = await buildImportedActor(source, { module });
  const { items, ...data } = actorData;
  if (actor.type !== data.type) {
    throw new TypeError(
      `syncActor needs an actor of type "${data.type}", got "${actor.type}"`
    );
  }

  const cancelled = { actor, problems: [], cancelled: true };
  const system = await askSystemUpdate(actor, data);
  if (!system) return cancelled;
  const linkedPlan = linkedActors ? planLinkedSync(actor, linkedActors) : null;
  const keepLinkedIds = await askKeepRemovedLinkedActors(
    linkedPlan?.toRemove ?? []
  );
  if (!keepLinkedIds) return cancelled;
  const adoptLinkedIds = await askAdoptUnflaggedLinkedActors(
    (linkedPlan?.unflagged ?? []).map(([linked]) => linked)
  );
  if (!adoptLinkedIds) return cancelled;

  await actor.update({
    name: data.name,
    ...(data.img ? { img: data.img } : {}),
    system,
    flags: data.flags,
  });

  const { problems: syncProblems, createdIds } = await syncItems(
    actor,
    items,
    invalidItems
  );
  /** @type {SyncProblem[]} */
  const problems = [
    ...invalidItemProblems(invalidItems),
    ...syncProblems,
    ...linkProblems,
    ...(await linkImportedItems(actor, { modLinks, ammoLinks }, createdIds)),
    ...linkedActorProblems,
    ...(linkedPlan
      ? await applyLinkedSync(
          actor,
          withAdopted(linkedPlan, adoptLinkedIds),
          keepLinkedIds
        )
      : []),
  ];
  return { actor, problems, cancelled: false };
}
