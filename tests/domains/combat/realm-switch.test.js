import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  findActiveCombatant,
  switchRealm,
} from '@domains/combat/realm-switch.js';

/**
 * @param {Record<string, any>} [system]
 * @returns {any}
 */
function makeActor(system = {}) {
  return {
    uuid: 'Actor.decker',
    system: { realm: 'physical', matrix: { jammedBy: '' }, ...system },
    update: vi.fn(async () => {}),
  };
}

/**
 * @param {any} actor
 * @param {{ realm?: string, initiative?: number | null }} [options]
 * @returns {any}
 */
function makeCombatant(actor, { realm, initiative = null } = {}) {
  const combatant = {
    id: 'c1',
    actor,
    initiative,
    getFlag: vi.fn(() => realm),
    setFlag: vi.fn(async () => {}),
    combat: { rollInitiative: vi.fn(async () => {}) },
  };
  return combatant;
}

beforeEach(() => {
  globalThis.ui = { notifications: { warn: vi.fn() } };
});

afterEach(() => {
  delete globalThis.ui;
  delete game.combat;
});

describe('findActiveCombatant', () => {
  it('finds the combatant of the actor in the active combat', () => {
    const actor = makeActor();
    const other = makeCombatant({ uuid: 'Actor.other' });
    const own = makeCombatant({ uuid: 'Actor.decker' });
    game.combat = { combatants: [other, own] };
    expect(findActiveCombatant(actor)).toBe(own);
  });

  it('finds none without an active combat or matching combatant', () => {
    expect(findActiveCombatant(makeActor())).toBeNull();
    game.combat = { combatants: [makeCombatant(null)] };
    expect(findActiveCombatant(makeActor())).toBeNull();
  });
});

describe('switchRealm', () => {
  it('sets the realm of an actor outside combat', async () => {
    const actor = makeActor();
    await expect(switchRealm(actor, 'astral')).resolves.toBe(true);
    expect(actor.update).toHaveBeenCalledWith({ 'system.realm': 'astral' });
  });

  it('finds the combatant itself and flags it instead of the actor', async () => {
    const actor = makeActor();
    const combatant = makeCombatant(actor);
    game.combat = { combatants: [combatant] };
    await switchRealm(actor, 'matrix');
    expect(combatant.setFlag).toHaveBeenCalledWith(
      'shadowrun4e',
      'realm',
      'matrix'
    );
    expect(actor.update).not.toHaveBeenCalled();
    expect(combatant.combat.rollInitiative).not.toHaveBeenCalled();
  });

  it('rerolls the initiative of a combatant that has rolled', async () => {
    const actor = makeActor();
    const combatant = makeCombatant(actor, { initiative: 12 });
    await switchRealm(actor, 'astral', combatant);
    expect(combatant.combat.rollInitiative).toHaveBeenCalledWith(['c1']);
  });

  it('rerolls an initiative of zero', async () => {
    const actor = makeActor();
    const combatant = makeCombatant(actor, { initiative: 0 });
    await switchRealm(actor, 'astral', combatant);
    expect(combatant.combat.rollInitiative).toHaveBeenCalled();
  });

  it('keeps a jammed actor in the matrix and warns', async () => {
    const actor = makeActor({ realm: 'matrix', matrix: { jammedBy: 'ic' } });
    await expect(switchRealm(actor, 'physical')).resolves.toBe(false);
    expect(actor.update).not.toHaveBeenCalled();
    expect(ui.notifications.warn).toHaveBeenCalledWith(
      'sr4.matrix.cybercombat.jammedBlock'
    );
  });

  it('reads the current realm of a jammed combatant from its flag', async () => {
    const actor = makeActor({ realm: 'physical', matrix: { jammedBy: 'ic' } });
    const combatant = makeCombatant(actor, { realm: 'matrix' });
    await expect(switchRealm(actor, 'astral', combatant)).resolves.toBe(false);
    expect(combatant.setFlag).not.toHaveBeenCalled();
  });

  it('lets a jammed actor enter the matrix', async () => {
    const actor = makeActor({ matrix: { jammedBy: 'ic' } });
    await expect(switchRealm(actor, 'matrix')).resolves.toBe(true);
    expect(actor.update).toHaveBeenCalled();
  });

  it('lets an actor without matrix data leave the matrix', async () => {
    const actor = makeActor({ realm: 'matrix', matrix: undefined });
    await expect(switchRealm(actor, 'astral')).resolves.toBe(true);
  });

  it('changes nothing when the realm stays the same', async () => {
    const actor = makeActor({ realm: 'astral' });
    const combatant = makeCombatant(actor, { initiative: 10 });
    await expect(switchRealm(actor, 'astral', combatant)).resolves.toBe(true);
    expect(combatant.setFlag).not.toHaveBeenCalled();
    expect(combatant.combat.rollInitiative).not.toHaveBeenCalled();
  });

  it('falls back to the physical realm for an actor without one', async () => {
    const actor = makeActor({ realm: '' });
    await expect(switchRealm(actor, 'physical')).resolves.toBe(true);
    expect(actor.update).not.toHaveBeenCalled();
  });
});
