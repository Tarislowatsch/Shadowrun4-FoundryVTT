import { confirmDialog, promptChecklistDialog } from '@utils/dialog';

/**
 * @param {string} prefix
 * @param {string} listItems
 * @param {boolean} cancelIsDefault
 * @returns {Promise<unknown>}
 */
function confirmOverwrite(prefix, listItems, cancelIsDefault) {
  const localize = (key) => game.i18n.localize(`sr4.reimport.${key}`);
  return confirmDialog({
    window: { title: localize(`${prefix}Title`) },
    content: `<p>${localize(`${prefix}Hint`)}</p><ul>${listItems}</ul>`,
    yes: { label: localize(`${prefix}Confirm`) },
    no: { label: localize(`${prefix}Keep`), default: !cancelIsDefault },
    ...(cancelIsDefault && {
      buttons: [
        {
          action: 'cancel',
          label: localize(`${prefix}Cancel`),
          default: true,
        },
      ],
    }),
  });
}

/**
 * @param {import('../reimport-update.js').RemovedConnection[]} removed
 * @returns {Promise<string[]|null>}
 */
export async function askKeepRemovedConnections(removed) {
  if (!removed.length) return [];
  const { escapeHTML } = foundry.utils;
  const list = removed
    .map(
      ({ name, notes }) =>
        `<li><strong>${escapeHTML(name)}</strong>${notes ? `: ${escapeHTML(notes)}` : ''}</li>`
    )
    .join('');
  const remove = await confirmOverwrite('removedContacts', list, false);
  if (typeof remove !== 'boolean') return null;
  return remove ? [] : removed.map(({ key }) => key);
}

/**
 * @param {string[]} fields
 * @returns {Promise<string[]|null>}
 */
export async function askKeepDescriptionFields(fields) {
  if (!fields.length) return [];
  const list = fields
    .map((field) => `<li>${game.i18n.localize(`sr4.bio.${field}`)}</li>`)
    .join('');
  const overwrite = await confirmOverwrite(
    'conflictingDescription',
    list,
    true
  );
  if (typeof overwrite !== 'boolean') return null;
  return overwrite ? [] : fields;
}

/**
 * @param {Array<{ id: string, name: string }>} actors
 * @returns {Promise<string[]|null>}
 */
export async function askKeepRemovedLinkedActors(actors) {
  if (!actors.length) return [];
  const { escapeHTML } = foundry.utils;
  const list = actors
    .map(({ name }) => `<li>${escapeHTML(name)}</li>`)
    .join('');
  const remove = await confirmOverwrite('removedLinkedActors', list, false);
  if (typeof remove !== 'boolean') return null;
  return remove ? [] : actors.map(({ id }) => id);
}

/**
 * @param {{ type: string, name: string, system: Record<string, any> }} actor
 * @returns {string}
 */
function linkedActorLabel({ type, name, system }) {
  const details = [game.i18n.localize(`TYPES.Actor.${type}`)];
  if (type === 'spirit') {
    details.push(`${game.i18n.localize('sr4.spirit.force')} ${system.force}`);
  }
  if (type === 'sprite') {
    details.push(`${game.i18n.localize('sr4.sprite.rating')} ${system.rating}`);
  }
  return `${name} (${details.join(', ')})`;
}

/**
 * @param {Array<{ id: string, type: string, name: string, system: Record<string, any> }>} actors
 * @returns {Promise<string[]|null>}
 */
export async function askAdoptUnflaggedLinkedActors(actors) {
  if (!actors.length) return [];
  return promptChecklistDialog({
    title: game.i18n.localize('sr4.reimport.unflaggedLinkedActorsTitle'),
    hint: game.i18n.localize('sr4.reimport.unflaggedLinkedActorsHint'),
    okLabel: game.i18n.localize('sr4.reimport.unflaggedLinkedActorsConfirm'),
    options: actors.map((actor) => ({
      value: actor.id,
      label: linkedActorLabel(actor),
    })),
  });
}
