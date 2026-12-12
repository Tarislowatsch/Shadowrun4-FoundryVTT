import { SR4 } from '@config';
import { getGame } from '@utils/game/game.js';
import { TEMPLATES, renderTemplate } from '@utils/templates';
import { openRestDialog } from '../dialogs/rest-dialog.js';
import { HEALING_INTERVALS, restBlocker } from '../natural-healing.js';

/**
 * @typedef {{
 *   track: string,
 *   healed: number,
 *   interval: string,
 * }} RestResult
 */

/**
 * @param {any} actor
 * @param {string} track
 * @returns {boolean}
 */
export function canRest(actor, track) {
  return restBlocker(actor, track) === null;
}

/**
 * @param {RestResult} result
 * @returns {string[]}
 */
function summaryLines(result) {
  const i18n = getGame().i18n;
  return [
    i18n.format('sr4.healing.summary.healed', { boxes: result.healed }),
    i18n.format('sr4.healing.summary.restTime', {
      time: i18n.localize(`sr4.healing.interval.${result.interval}`),
    }),
  ];
}

/**
 * @param {any} actor
 * @param {RestResult} result
 * @returns {Promise<void>}
 */
async function sendSummary(actor, result) {
  const i18n = getGame().i18n;
  const content = await renderTemplate(TEMPLATES.healing.restSummary, {
    title: `${i18n.localize('sr4.healing.title')}: ${i18n.localize(`sr4.conditionMonitor.${result.track}`)}`,
    lines: summaryLines(result),
  });
  await ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor }),
    content,
  });
}

/**
 * @param {any} actor
 * @param {string} track
 * @returns {Promise<RestResult | null>}
 */
export async function rest(actor, track) {
  const blocker = restBlocker(actor, track);
  if (blocker) {
    ui.notifications.warn(
      getGame().i18n.format(`sr4.healing.blocked.${blocker}`, {
        name: actor.name,
      })
    );
    return null;
  }

  const slowerHealing = Boolean(
    getGame().settings.get(SR4.namespace, 'slowerHealing')
  );
  const roll = await openRestDialog(actor, track, { slowerHealing });
  if (!roll) return null;

  const healed = Math.min(
    roll.hits,
    actor.system.conditionMonitor[track].value
  );
  if (healed > 0) await actor.dealMonitorDamage(track, -healed);

  const result = { track, healed, interval: HEALING_INTERVALS[track] };
  await sendSummary(actor, result);
  return result;
}
