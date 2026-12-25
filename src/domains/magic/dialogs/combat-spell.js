import { TEMPLATES, renderTemplate } from '@utils/templates';
import {
  buildSkillOptions,
  createRollDialog,
  localize,
  createDialogParameters,
  dialogActions,
  getChecked,
  getInt,
  promptDialog,
  waitDialog,
} from '@utils/dialog';
import {
  openSoakDialog,
  defaultSoakPool,
} from '@domains/combat/dialogs/soak.js';
import { ApplyDamageFlow } from '@domains/combat/flow/apply-damage-flow.js';
import {
  requestReactiveDecision,
  DecisionCategory,
  DecisionKind,
  DecisionRouting,
  resolveEdgeForRoll,
} from '@utils/rolls';
import {
  resolveAndEmitSpellResist,
  spellResistPool,
  directSpellResistAttribute,
  localizeResistAttribute,
} from './resist-actions.js';
import {
  computeElementArmorRules,
  getElementResistance,
  buildElementOnApply,
  hardenedArmorRating,
  isDeflectedByHardenedArmor,
  resolveIndirectSpellDamageType,
} from '@models/index';
import { isPhysicalDamageType } from '@models/items/weapons.model.js';
import {
  getSpellEffectData,
  sendEffectDecisionMessage,
} from '../flow/apply-effects-flow.js';
import { SR4 } from '@config';

const SPELL_DODGE_SKILLS = ['dodge', 'gymnastics'];

/**
 * @param {number} force
 * @param {number} netHits
 * @param {number} dvBonus
 * @returns {number}
 */
function indirectSpellDamage(force, netHits, dvBonus) {
  return force + Math.min(force, netHits) + dvBonus;
}

/**
 * @param {import('@documents/index').SR4Actor} defender
 * @param {string} spellName
 * @param {number} castingHits
 * @param {number} force
 * @param {boolean} isMana
 * @param {string} casterUuid
 * @returns {Promise<void>}
 */
export async function openDirectSpellResistDialog(
  defender,
  spellName,
  castingHits,
  force,
  isMana,
  casterUuid
) {
  const attr = directSpellResistAttribute(isMana);
  const baseResist = defender.getAttribute(attr) ?? 0;
  const counterspelling =
    defender.getSkill('counterspelling')?.system?.rating ?? 0;
  const resistPool = spellResistPool(defender, attr);
  const resistAttrLabel = localizeResistAttribute(attr);
  const params = createDialogParameters(defender, resistPool);

  const content = await renderTemplate(TEMPLATES.magic.spellResist, {
    ...params,
    spellName,
    castingHits,
    force,
    baseResist,
    resistAttrLabel,
    counterspelling,
  });

  const result = await createRollDialog({
    title: `${localize('sr4.spell.combatTypes.direct')} — ${spellName}`,
    content,
    dice: resistPool,
    onRoll: (dialog) =>
      dialogActions(dialog, defender, resistAttrLabel, resistPool),
    autoRoll: true,
  });

  await resolveAndEmitSpellResist({
    defender,
    result,
    rolledDice: resistPool,
    castingHits,
    socketAction: 'directSpellResisted',
    casterUuid,
  });
}

/**
 * @param {string} spellName
 * @param {number} force
 * @param {number} netHits
 * @param {string} [defenderName]
 * @returns {Promise<number>}
 */
export async function openDirectSpellAllocationDialog(
  spellName,
  force,
  netHits,
  defenderName
) {
  const bonusHits = Math.min(force, Math.max(0, netHits - 1));
  if (bonusHits === 0) return 0;

  const content = await renderTemplate(TEMPLATES.magic.directSpellAllocation, {
    spellName,
    force,
    netHits,
    bonusHits,
    defenderName,
  });

  const result = await promptDialog({
    window: {
      title: `${localize('sr4.spell.combatTypes.direct')} — ${spellName}`,
    },
    content,
    ok: {
      label: localize('sr4.roll.rollButton'),
      callback: (_event, button) => {
        const dialog = button.closest('dialog');
        if (!dialog) return 0;
        return Math.min(
          bonusHits,
          Math.max(
            0,
            parseInt(dialog.querySelector('#applyHits')?.value ?? '0') || 0
          )
        );
      },
    },
  });

  return result ?? 0;
}

/**
 * @param {import('@documents/index').SR4Actor} defender
 * @param {import('@documents/index').SR4Actor} attacker
 * @param {import('@models/index').SR4Spell} spell
 * @param {number} castingHits
 * @param {number} force
 * @returns {Promise<void>}
 */
export async function openIndirectSpellDefenseDialog(
  defender,
  attacker,
  spell,
  castingHits,
  force
) {
  const element = spell.system?.element || undefined;
  /** @type {any} */
  const sys = defender.system;
  const hardenedArmor = hardenedArmorRating(defender, { magical: true });
  const rawArmor = (sys.armor?.impact ?? 0) + hardenedArmor;
  const elementRules = computeElementArmorRules(element, rawArmor);

  if (!game.settings.get(SR4.namespace, 'combatDefenseWorkflow')) {
    await ApplyDamageFlow.sendCombatSummary(
      attacker.name,
      defender.name,
      'potential',
      {
        hits: castingHits,
        damage: indirectSpellDamage(force, castingHits, elementRules.dvBonus),
        isPhysical: isPhysicalDamageType(resolveIndirectSpellDamageType(spell)),
      }
    );
    return;
  }

  const reaction = defender.getAttribute('REACTION') ?? 0;
  const counterspelling =
    defender.getSkill('counterspelling')?.system?.rating ?? 0;
  const basePool = reaction + counterspelling;
  const params = createDialogParameters(defender, basePool);
  const rangedSkills = buildSkillOptions(defender, SPELL_DODGE_SKILLS);

  const elementKey = spell.system?.element
    ? localize(`sr4.spell.elements.${spell.system.element}`)
    : '';

  const content = await renderTemplate(TEMPLATES.magic.indirectSpellDefense, {
    ...params,
    spellName: spell.name,
    force,
    castingHits,
    reaction,
    counterspelling,
    element: elementKey,
    rangedSkills,
  });

  const maxEdge = defender.getAttribute('EDGE') ?? 0;

  const resolvePool = (dialog, fullDefense) => {
    if (!fullDefense) return basePool;
    const skillRating =
      parseInt(
        dialog.querySelector('#skill1')?.selectedOptions[0]?.dataset.rating
      ) || 0;
    return basePool + skillRating;
  };

  const makeCallback = (fullDefense) => async (_event, button) => {
    const dialog = button.closest('dialog');
    if (!dialog) return null;
    const numDice = resolvePool(dialog, fullDefense);
    return dialogActions(dialog, defender, 'REACTION', numDice);
  };

  const buttons = [
    {
      label: localize('sr4.defense.defend'),
      action: 'dodge',
      callback: makeCallback(false),
    },
  ];
  if (rangedSkills.length > 0) {
    buttons.push({
      label: localize('sr4.defense.fullDefense'),
      action: 'fullDefense',
      callback: makeCallback(true),
    });
  }

  const dodgeResult = await waitDialog({
    window: {
      title: `${localize('sr4.spell.combatTypes.indirect')} — ${attacker.name}: ${spell.name}`,
    },
    content,
    render: (event) => {
      const html = event.target.element;
      const updateLabels = () => {
        const bonus = getInt(html, 'bonus');
        const malus = getInt(html, 'malus');
        const edgeDice = getChecked(html, 'edge') ? maxEdge : 0;
        const mod = bonus - malus + edgeDice;
        const dodgeBtn = html.querySelector('button[data-action="dodge"]');
        const fullDefBtn = html.querySelector(
          'button[data-action="fullDefense"]'
        );
        if (dodgeBtn)
          dodgeBtn.textContent = `${localize('sr4.defense.defend')} (${basePool + mod})`;
        if (fullDefBtn) {
          const skillRating =
            parseInt(
              html.querySelector('#skill1')?.selectedOptions[0]?.dataset.rating
            ) || 0;
          fullDefBtn.textContent = `${localize('sr4.defense.fullDefense')} (${basePool + skillRating + mod})`;
        }
      };
      html.querySelectorAll('input, select').forEach((el) => {
        const evt =
          el.tagName === 'SELECT' ||
          /** @type {HTMLInputElement} */ (el).type === 'checkbox'
            ? 'change'
            : 'input';
        el.addEventListener(evt, updateLabels);
      });
      updateLabels();
    },
    buttons,
  });

  if (!dodgeResult) return;

  const dodgeHits = await resolveEdgeForRoll(
    defender,
    dodgeResult,
    castingHits
  );

  const netHits = Math.max(0, castingHits - dodgeHits);
  if (netHits < 1) {
    await ApplyDamageFlow.sendCombatSummary(
      attacker.name,
      defender.name,
      'spellNoEffect',
      { spell: spell.name }
    );
    return;
  }

  const effectiveArmor = elementRules.noArmor ? 0 : elementRules.effectiveArmor;

  const baseDamage = indirectSpellDamage(force, netHits, elementRules.dvBonus);
  if (isDeflectedByHardenedArmor(hardenedArmor, baseDamage, effectiveArmor)) {
    await ApplyDamageFlow.sendCombatSummary(
      attacker.name,
      defender.name,
      'deflected',
      { damage: baseDamage, armor: effectiveArmor }
    );
    return;
  }

  const spellEffects = getSpellEffectData(spell);
  if (spellEffects.length > 0) {
    await sendEffectDecisionMessage(defender, spellEffects, spell.name);
  }

  let isPhysical = isPhysicalDamageType(resolveIndirectSpellDamageType(spell));
  if (isPhysical && baseDamage <= effectiveArmor) isPhysical = false;

  const elementResistance = getElementResistance(defender, element);
  const hint = elementRules.hint;
  const onApply = buildElementOnApply(element, defender, netHits);

  if (!game.settings.get(SR4.namespace, 'combatSoakWorkflow')) {
    await ApplyDamageFlow.sendDecisionMessage(
      defender,
      baseDamage,
      isPhysical,
      'spell',
      { hint, onApply }
    );
    return;
  }

  const soakResult = await requestReactiveDecision({
    actor: defender,
    category: DecisionCategory.COMBAT,
    dialogKind: DecisionKind.SOAK,
    routing: DecisionRouting.OWNER,
    chatModeSupported: true,
    standardPool: defaultSoakPool(
      defender,
      effectiveArmor,
      isPhysical,
      elementResistance
    ),
    openDialog: () =>
      openSoakDialog(defender, baseDamage, isPhysical, effectiveArmor, {
        rawArmor,
        hardenedArmor,
        apHalf: elementRules.apHalf,
        elementResistance,
      }),
  });
  if (!soakResult) return;

  const soakHits = await resolveEdgeForRoll(
    defender,
    {
      successes: soakResult.hits,
      rolledDice: soakResult.rolledDice,
      isGlitch: soakResult.isGlitch,
      edgeUsed: soakResult.edgeUsed,
      messageId: soakResult.messageId,
    },
    baseDamage
  );

  const finalDamage = Math.max(baseDamage - soakHits, 0);
  await ApplyDamageFlow.sendCombatSummary(
    attacker.name,
    defender.name,
    'result',
    {
      base: baseDamage,
      soaked: soakHits,
      final: finalDamage,
      isPhysical,
    }
  );

  await ApplyDamageFlow.sendDecisionMessage(
    defender,
    finalDamage,
    isPhysical,
    'spell',
    { hint, onApply }
  );
}
