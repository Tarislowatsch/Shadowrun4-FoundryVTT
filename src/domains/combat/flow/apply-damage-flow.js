import { getGame } from '@utils/index';
import {
  applyKnockdown,
  KNOCKDOWN_CONTEXTS,
} from '@models/shared/knockdown-rules.js';
import { createDecisionRegistry } from '@utils/decision-registry.js';
import { SYSTEM_ID } from '@utils/game/system-id.js';
import { SR4 } from '@config';

/** @typedef {import('@models/shared/knockdown-rules.js').SR4AttackContext} SR4AttackContext */

/**
 * @typedef {object} DamageDecisionEntry
 * @property {import('@documents/index').SR4Actor} actor
 * @property {number} amount
 * @property {boolean} isPhysical
 * @property {string} context
 * @property {string | undefined} hint
 * @property {(() => Promise<void>) | undefined} onApply
 * @property {SR4AttackContext | undefined} attack
 */

/** @type {ReturnType<typeof createDecisionRegistry<DamageDecisionEntry>>} */
const damageDecisionRegistry = createDecisionRegistry('damageDecision');

/**
 * @param {string} messageId
 * @returns {DamageDecisionEntry | undefined}
 */
export function getDamageDecisionEntry(messageId) {
  return damageDecisionRegistry.get(messageId);
}

/**
 * @param {string} messageId
 * @returns {Promise<void>}
 */
export async function resolveDamageDecision(messageId) {
  await damageDecisionRegistry.resolve(messageId);
}

/**
 * @param {boolean} isPhysical
 * @returns {string}
 */
function localizeDamageType(isPhysical) {
  const i18n = getGame().i18n;
  return isPhysical
    ? i18n.localize('sr4.damage.physical')
    : i18n.localize('sr4.damage.stun');
}

export class ApplyDamageFlow {
  /**
   * @param {number} unresisted
   * @param {boolean} isPhysical
   * @param {import('@documents/index').SR4Actor} actor
   * @param {string} reason
   * @returns {Promise<Array<{ type: string, content: string }>>}
   */
  static async apply(unresisted, isPhysical, actor, reason) {
    const actorName =
      foundry.utils.getProperty(actor, 'name') ?? 'Unknown Actor';
    /** @type {import('@models/index').SR4BaseCharacterSystem} */
    const sys = /** @type {any} */ (actor).system;
    const effectiveIsPhysical = sys.simpleHp ? true : isPhysical;
    if (unresisted > 0) {
      const cm = foundry.utils.deepClone(sys.conditionMonitor);
      const overflow = foundry.utils.deepClone(sys.derivedStats.overflow);
      const { conditionMonitor: updatedMonitor, messages } =
        ApplyDamageFlow.applyDamage(
          cm,
          unresisted,
          effectiveIsPhysical,
          actorName,
          overflow,
          reason
        );
      await actor.update({ 'system.conditionMonitor': updatedMonitor });
      return messages;
    }
    return [
      {
        type: 'EMOTE',
        content: getGame().i18n.format('sr4.damage.resisted', {
          name: actorName,
        }),
      },
    ];
  }

  /**
   * @param {import('@models/index').SR4ConditionMonitor} conditionMonitor
   * @param {number} unresisted
   * @param {boolean} isPhysical
   * @param {string} actorName
   * @param {number} overflow
   * @param {string} reason
   * @returns {{
   *   conditionMonitor: import('@models/index').SR4ConditionMonitor,
   *   messages: Array<{ type: string, content: string }>
   * }}
   */
  static applyDamage(
    conditionMonitor,
    unresisted,
    isPhysical,
    actorName,
    overflow,
    reason
  ) {
    const messages = [];
    if (isPhysical) {
      ApplyDamageFlow.applyPhysicalDamage(
        conditionMonitor,
        unresisted,
        messages,
        actorName,
        overflow,
        reason
      );
    } else {
      ApplyDamageFlow.applyStunDamage(
        conditionMonitor,
        unresisted,
        messages,
        actorName,
        overflow,
        reason
      );
    }
    return { conditionMonitor, messages };
  }

  /**
   * @param {import('@models/index').SR4ConditionMonitor} cm
   * @param {number} damage
   * @param {Array<{ type: string, content: string }>} messages
   * @param {string} actorName
   * @param {number} overflow
   * @param {string} reason
   * @returns {void}
   */
  static applyPhysicalDamage(
    cm,
    damage,
    messages,
    actorName,
    overflow,
    reason
  ) {
    const phys = cm.physical;
    const afterPhys = phys.value + damage;
    const max = phys.max;
    const cap = phys.max + (overflow ?? 0);

    phys.value = Math.min(afterPhys, cap);

    if (afterPhys >= cap) {
      messages.push({
        type: 'EMOTE',
        content: getGame().i18n.format('sr4.damage.actordead', {
          name: actorName,
        }),
      });
    } else if (afterPhys >= max) {
      messages.push({
        type: 'EMOTE',
        content: getGame().i18n.format('sr4.damage.actoroverflow', {
          name: actorName,
        }),
      });
    }

    messages.push(
      ApplyDamageFlow.createDamageMessage(actorName, damage, true, reason)
    );
  }

  /**
   * @param {import('@models/index').SR4ConditionMonitor} cm
   * @param {number} damage
   * @param {Array<{ type: string, content: string }>} messages
   * @param {string} name
   * @param {number} overflow
   * @param {string} reason
   * @returns {void}
   */
  static applyStunDamage(cm, damage, messages, name, overflow, reason) {
    const stun = cm.stun;
    const afterStun = stun.value + damage;
    const spillover = afterStun - stun.max;
    if (spillover > 0) {
      damage = damage - spillover;
    }

    messages.push(
      ApplyDamageFlow.createDamageMessage(name, damage, false, reason)
    );

    if (afterStun < stun.max) {
      stun.value = afterStun;
      return;
    }

    stun.value = stun.max;

    messages.push({
      type: 'unconscious',
      content: getGame().i18n.format('sr4.damage.actorunconscious', { name }),
    });

    if (spillover > 0) {
      ApplyDamageFlow.applyPhysicalDamage(
        cm,
        spillover,
        messages,
        name,
        overflow,
        reason
      );
    }
  }

  /**
   * @param {string} actorName
   * @param {number} damage
   * @param {boolean} isPhysical
   * @param {string} reason
   * @returns {{ type: string, content: string }}
   */
  static createDamageMessage(actorName, damage, isPhysical, reason) {
    const damageReason = getGame().i18n.localize(`sr4.damage.reason.${reason}`);
    const damageType = localizeDamageType(isPhysical);

    return {
      content: getGame().i18n.format('sr4.damage.damagesummary', {
        name: actorName,
        amount: damage,
        type: damageType,
        reason: damageReason,
      }),
      type: 'EMOTE',
    };
  }

  /**
   * @param {import('@documents/index').SR4Actor} actor
   * @param {number} amount
   * @param {boolean} isPhysical
   * @param {string} context
   * @param {{ edgeOfferIds?: string[], hint?: string, onApply?: () => Promise<void>, attack?: SR4AttackContext }} [options]
   * @returns {Promise<string | null>} the ChatMessage id, or null when the workflow is disabled
   */
  static async sendDecisionMessage(
    actor,
    amount,
    isPhysical,
    context,
    { hint, onApply, attack } = {}
  ) {
    if (!getGame().settings.get(SR4.namespace, 'applyDamageWorkflow')) {
      await ApplyDamageFlow.applyAndSend(amount, isPhysical, actor, context, {
        onApply,
        attack,
      });
      return null;
    }

    const damageType = localizeDamageType(isPhysical);
    const hintHtml = hint ? `<p><em>${hint}</em></p>` : '';
    const content = `<div class="damage-decision-card"><p>${getGame().i18n.format(
      'sr4.damage.pendingChat',
      {
        name: actor.name,
        amount,
        type: damageType,
      }
    )}</p>${hintHtml}</div>`;
    const message = await ChatMessage.create({
      content,
      speaker: ChatMessage.getSpeaker({ actor }),
      flags: {
        [SYSTEM_ID]: {
          damageDecision: {
            actorId: actor.id,
            amount,
            isPhysical,
            context,
            resolved: false,
          },
        },
      },
    });

    if (!message) {
      console.error(
        `SR4 | damage decision card could not be created for ${actor.name}, applying damage directly`
      );
      await ApplyDamageFlow.applyAndSend(amount, isPhysical, actor, context, {
        onApply,
        attack,
      });
      return null;
    }

    damageDecisionRegistry.set(message.id, {
      actor,
      amount,
      isPhysical,
      context,
      hint,
      onApply,
      attack,
    });

    return message.id;
  }

  /**
   * @param {number} amount
   * @param {boolean} isPhysical
   * @param {import('@documents/index').SR4Actor} actor
   * @param {string} context
   * @param {{ onApply?: () => Promise<void>, attack?: SR4AttackContext }} [options]
   * @returns {Promise<void>}
   */
  static async applyAndSend(
    amount,
    isPhysical,
    actor,
    context,
    { onApply, attack } = {}
  ) {
    const messages = await ApplyDamageFlow.apply(
      amount,
      isPhysical,
      actor,
      context
    );
    if (messages.length > 0)
      await ApplyDamageFlow.sendMessages(messages, actor);
    if (KNOCKDOWN_CONTEXTS.has(context)) {
      try {
        await applyKnockdown(actor, amount, attack);
      } catch (error) {
        console.error(`SR4 | knockdown check failed for ${actor.name}`, error);
      }
    }
    if (onApply) await onApply();
  }

  /**
   * @param {string} attackerName
   * @param {string} defenderName
   * @param {'potential'|'result'|'directSpell'|'evaded'|'deflected'|'spellNoEffect'|'missed'} mode
   * @param {{ hits?: number, defense?: number, damage?: number, armor?: number, base?: number, soaked?: number, final?: number, spell?: string, isPhysical?: boolean }} params
   */
  static async sendCombatSummary(attackerName, defenderName, mode, params) {
    const i18n = getGame().i18n;
    const type = localizeDamageType(params.isPhysical ?? false);

    let content;
    if (mode === 'missed') {
      content = defenderName
        ? i18n.format('sr4.damage.chatMissed', {
            attacker: attackerName,
            defender: defenderName,
          })
        : i18n.format('sr4.damage.chatMissedNoTarget', {
            attacker: attackerName,
          });
    } else if (mode === 'evaded') {
      content = i18n.format('sr4.damage.chatEvaded', {
        attacker: attackerName,
        defender: defenderName,
        hits: params.hits,
        defense: params.defense,
      });
    } else if (mode === 'deflected') {
      content = i18n.format('sr4.damage.chatDeflected', {
        attacker: attackerName,
        defender: defenderName,
        damage: params.damage,
        armor: params.armor,
      });
    } else if (mode === 'spellNoEffect') {
      content = i18n.format('sr4.damage.chatSpellNoEffect', {
        attacker: attackerName,
        defender: defenderName,
        spell: params.spell,
      });
    } else if (mode === 'potential') {
      content = i18n.format('sr4.damage.chatPotential', {
        attacker: attackerName,
        defender: defenderName,
        hits: params.hits,
        damage: params.damage,
        type,
      });
    } else if (mode === 'result') {
      content = i18n.format('sr4.damage.chatResult', {
        attacker: attackerName,
        defender: defenderName,
        base: params.base,
        soaked: params.soaked,
        final: params.final,
        type,
      });
    } else {
      content = i18n.format('sr4.damage.chatDirectSpell', {
        attacker: attackerName,
        defender: defenderName,
        spell: params.spell,
        damage: params.damage,
        type,
      });
    }
    if (content) await ChatMessage.create({ content });
  }

  /**
   * @param {Array<{ type: string, content: string }>} messages
   * @param {import('@documents/index').SR4Actor} actor
   * @returns {Promise<void>}
   */
  static async sendMessages(messages, actor) {
    const speaker = ChatMessage.getSpeaker({ actor });
    for (const msg of messages) {
      await ChatMessage.create({ content: msg.content, speaker });
    }
  }
}
