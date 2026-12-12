import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@domains/combat/dialogs/skills.js', () => ({
  handleSkillRoll: vi.fn(async () => {}),
}));

vi.mock('@domains/combat/dialogs/attack.js', () => ({
  handleAttackRoll: vi.fn(async () => {}),
}));

vi.mock('@domains/healing/flow/natural-healing-flow.js', () => ({
  rest: vi.fn(async () => 'rested'),
  canRest: vi.fn(() => true),
}));

import { buildSystemApi } from '@api/system-api.js';
import { handleAttackRoll } from '@domains/combat/dialogs/attack.js';
import { handleSkillRoll } from '@domains/combat/dialogs/skills.js';
import {
  handleFreeRoll,
  openActionDialog,
  openMatrixActionDialog,
} from '@utils/dialog/standard-dialogs.js';
import { reloadWeapon } from '@domains/combat/weapons.js';
import { SpellcastingFlow } from '@domains/magic/flow/spellcasting-flow.js';
import { SummoningFlow } from '@domains/summoned-entity/flow/summoning-flow.js';
import { BindingFlow } from '@domains/summoned-entity/flow/binding-flow.js';
import { DismissalFlow } from '@domains/summoned-entity/flow/dismissal-flow.js';
import { ThreadingFlow } from '@domains/resonance/threading-flow.js';
import { CybercombatFlow } from '@domains/matrix/flow/cybercombat-flow.js';
import { openDroneAttackDialog } from '@domains/rigging/drone-attack.js';
import { openDroneRollDialog } from '@domains/rigging/drone-roll-dialog.js';
import {
  getAvailableRealms,
  getCombatantRealm,
} from '@domains/combat/initiative.js';
import { findLinkedActors } from '@domains/summoned-entity/owner-link.js';
import { confirmAndUnlink } from '@domains/summoned-entity/dialogs/unlink.js';
import { getAllEffectTemplates } from '@effects/world-effect-templates.js';
import { canRest, rest } from '@domains/healing/flow/natural-healing-flow.js';

const actor = { id: 'actor' };
const target = { id: 'target' };

beforeEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe('system API action namespaces', () => {
  it('hands out the roll dialogs', () => {
    const { rolls } = buildSystemApi();
    expect(rolls.free).toBe(handleFreeRoll);
    expect(rolls.action).toBe(openActionDialog);
    expect(rolls.matrixAction).toBe(openMatrixActionDialog);
    expect(rolls.ACTION_CATEGORIES).toEqual(['MATRIX', 'RIGGING']);
  });

  it('rolls a skill without passing further arguments on', async () => {
    await buildSystemApi().rolls.skill(actor, 'Pistols', { id: 'weapon' });
    expect(handleSkillRoll).toHaveBeenCalledWith(actor, 'Pistols');
    expect(vi.mocked(handleSkillRoll).mock.calls[0]).toHaveLength(2);
  });

  it('rolls an attack with the skill the weapon names', async () => {
    const skill = { name: 'Pistols' };
    const shooter = { findByAttackSkill: vi.fn(() => skill) };
    const weapon = { system: { attackSkill: 'PISTOLS' } };

    await expect(buildSystemApi().combat.attack(shooter, weapon)).resolves.toBe(
      true
    );
    expect(shooter.findByAttackSkill).toHaveBeenCalledWith('PISTOLS');
    expect(handleAttackRoll).toHaveBeenCalledWith(shooter, 'Pistols', weapon);
  });

  it('reports an attack without a matching skill', async () => {
    const shooter = { findByAttackSkill: () => undefined };

    await expect(
      buildSystemApi().combat.attack(shooter, { system: { attackSkill: 'X' } })
    ).resolves.toBe(false);
    expect(handleAttackRoll).not.toHaveBeenCalled();
  });

  it('hands out reloading', () => {
    expect(buildSystemApi().combat.reload).toBe(reloadWeapon);
  });

  it.each([
    ['magic', 'castSpell', SpellcastingFlow, 'start', [actor, target]],
    ['summoning', 'summon', SummoningFlow, 'start', [actor, 'spirit']],
    ['summoning', 'summonWatcher', SummoningFlow, 'startWatcher', [actor]],
    ['summoning', 'bind', BindingFlow, 'start', [actor, target]],
    [
      'summoning',
      'bindTargeted',
      BindingFlow,
      'startTargeted',
      [actor, 'sprite'],
    ],
    ['summoning', 'dismiss', DismissalFlow, 'start', [actor, 'spirit']],
    ['resonance', 'thread', ThreadingFlow, 'start', [actor]],
    ['matrix', 'attack', CybercombatFlow, 'start', [actor]],
    ['matrix', 'jackOut', CybercombatFlow, 'jackOut', [actor]],
  ])('%s.%s starts the flow', async (ns, fn, flow, method, args) => {
    const start = vi.spyOn(flow, method).mockResolvedValue('done');
    await expect(buildSystemApi()[ns][fn](...args)).resolves.toBe('done');
    expect(start).toHaveBeenCalledWith(...args);
    expect(start.mock.contexts[0]).toBe(flow);
  });

  it('hands out rigging', () => {
    const { rigging } = buildSystemApi();
    expect(rigging.CONTROL_MODES).toEqual(['autonomous', 'remote', 'jumped']);
    expect(rigging.openDroneAttack).toBe(openDroneAttackDialog);
    expect(rigging.openDroneRoll).toBe(openDroneRollDialog);
  });

  it('hands out initiative realms', () => {
    const { initiative } = buildSystemApi();
    expect(initiative.REALMS).toEqual(['physical', 'matrix', 'astral']);
    expect(initiative.availableRealms).toBe(getAvailableRealms);
    expect(initiative.combatantRealm).toBe(getCombatantRealm);
  });

  it('hands out linked actors', () => {
    const { linkedActors } = buildSystemApi();
    expect(linkedActors.find).toBe(findLinkedActors);
    expect(linkedActors.confirmAndUnlink).toBe(confirmAndUnlink);
  });

  it.each([
    ['spirit', 'ownerUuid'],
    ['sprite', 'ownerUuid'],
    ['vehicle', 'riggerUuid'],
    ['character', undefined],
  ])('names the owner link field of a %s', (type, field) => {
    expect(buildSystemApi().linkedActors.ownerLinkField(type)).toBe(field);
  });

  it('hands out effect templates', () => {
    expect(buildSystemApi().effects.templates).toBe(getAllEffectTemplates);
  });

  it('hands out natural healing', async () => {
    const { healing } = buildSystemApi();
    const character = { type: 'npc' };
    expect(healing.TRACKS).toEqual(['stun', 'physical']);
    await expect(healing.rest(character, 'stun')).resolves.toBe('rested');
    expect(rest).toHaveBeenCalledWith(character, 'stun');
    expect(healing.canRest(character, 'physical')).toBe(true);
    expect(canRest).toHaveBeenCalledWith(character, 'physical');
  });

  it.each([
    [{ type: 'spirit' }, 'stun', 'spirit cannot heal by resting'],
    [{ type: 'character' }, 'matrix', 'Not a healing track: matrix'],
  ])('rejects resting for %j on %s', async (healer, track, message) => {
    const { healing } = buildSystemApi();
    await expect(healing.rest(healer, track)).rejects.toThrow(
      new TypeError(message)
    );
    expect(() => healing.canRest(healer, track)).toThrow(
      new TypeError(message)
    );
  });

  it('freezes the action namespaces', () => {
    const api = buildSystemApi();
    for (const ns of [
      'rolls',
      'combat',
      'magic',
      'summoning',
      'resonance',
      'matrix',
      'rigging',
      'initiative',
      'linkedActors',
      'effects',
      'healing',
    ]) {
      expect(Object.isFrozen(api[ns]), ns).toBe(true);
    }
    expect(Object.isFrozen(api.rolls.ACTION_CATEGORIES)).toBe(true);
    expect(Object.isFrozen(api.rigging.CONTROL_MODES)).toBe(true);
    expect(Object.isFrozen(api.initiative.REALMS)).toBe(true);
    expect(Object.isFrozen(api.healing.TRACKS)).toBe(true);
  });
});
