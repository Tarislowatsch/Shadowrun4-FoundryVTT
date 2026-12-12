import { TEMPLATES, renderTemplate } from '@utils/templates';
import {
  createRollDialog,
  localize,
  createDialogParameters,
  dialogActions,
  getInt,
} from '@utils/dialog';
import {
  HEALING_CONDITIONS,
  MAX_ASSISTANTS,
  healingPoolParts,
  situationModifier,
  sumPoolParts,
} from '../natural-healing.js';

const DEFAULT_CONDITION = 'AVERAGE';

/**
 * @param {HTMLElement} dialog
 * @returns {number}
 */
function dialogSituationModifier(dialog) {
  const select = /** @type {HTMLSelectElement | null} */ (
    dialog.querySelector('#healingCondition')
  );
  return situationModifier({
    condition: select?.value ?? DEFAULT_CONDITION,
    medkitRating: getInt(dialog, 'medkitRating'),
    assistants: getInt(dialog, 'assistants'),
  });
}

/**
 * @param {import('@documents/index').SR4Actor} actor
 * @param {string} track
 * @param {{ slowerHealing: boolean }} options
 * @returns {Promise<{ hits: number, messageId: string | null } | null>}
 */
export async function openRestDialog(actor, track, { slowerHealing }) {
  const parts = healingPoolParts(actor, track, { slowerHealing });
  const pool = sumPoolParts(parts);
  const params = createDialogParameters(actor, pool, undefined, {
    ignoreModifiers: !slowerHealing,
  });
  const title = localize('sr4.healing.title');
  const content = await renderTemplate(TEMPLATES.healing.restDialog, {
    ...params,
    parts,
    conditions: Object.entries(HEALING_CONDITIONS).map(([key, value]) => ({
      key,
      label: `sr4.healing.condition.${key}`,
      value,
    })),
    selectedCondition: DEFAULT_CONDITION,
    maxAssistants: MAX_ASSISTANTS,
    slowerHealing,
  });

  const result = await createRollDialog({
    title,
    content,
    dice: pool,
    poolModifier: dialogSituationModifier,
    onRoll: async (dialog) =>
      dialogActions(
        dialog,
        actor,
        title,
        pool + dialogSituationModifier(dialog),
        undefined,
        { edgeAvailableOverride: false }
      ),
  });

  if (!result) return null;
  return { hits: result.successes, messageId: result.messageId };
}
