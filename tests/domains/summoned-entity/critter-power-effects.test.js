import { describe, it, expect, vi, beforeEach } from 'vitest';
import { critterPowerEffects } from '@domains/summoned-entity/critter-power-effects.js';
import { buildCritterActorData } from '@domains/summoned-entity/build-critter.js';

const immunity = {
  key: 'system.modifiers.immunityNormalWeapons',
  type: 'override',
  value: '1',
};

describe('critterPowerEffects', () => {
  it.each([
    'Immunity (Normal Weapons)',
    'Immunity (Age, Normal Weapons)',
    'Immunität (normale Waffen)',
    'Materialization',
    'Materialisierung',
    ' Materialization ',
    'Immunity(Normal Weapons)',
    ' Immunity (Normal Weapons) ',
  ])('grants immunity to normal weapons for %j', (name) => {
    const [effect] = critterPowerEffects(name);
    expect(effect.changes).toEqual([immunity]);
    expect(effect.transfer).toBe(true);
    expect(effect.disabled).toBe(false);
    expect(effect.name).toBe('sr4.effect.templates.immunityNormalWeapons');
  });

  it.each([
    'Hardened Armor (6)',
    'Gehärtete Panzerung (6)',
    'Hardened Armor(6)',
    ' Hardened Armor ( 6 ) ',
  ])('takes the rating of %s', (name) => {
    const [effect] = critterPowerEffects(name);
    expect(effect.changes).toEqual([
      { key: 'system.modifiers.hardenedArmor', type: 'add', value: '6' },
    ]);
    expect(effect.name).toBe('sr4.effect.templates.hardenedArmor');
  });

  it.each([
    'Hardened Armor (Test Detail, 6)',
    'Gehärtete Panzerung (Testdetail, 6)',
    'Hardened Armor (Test Detail,6)',
  ])('takes the rating after the selection of %j', (name) => {
    const [effect] = critterPowerEffects(name);
    expect(effect.changes[0].value).toBe('6');
  });

  it('keeps a rating with several digits', () => {
    const [effect] = critterPowerEffects('Hardened Armor (12)');
    expect(effect.changes[0].value).toBe('12');
  });

  it.each([
    'Immunity',
    'Immunity (Fire)',
    'Hardened Armor',
    'Accident',
    'Test Power (Normal Weapons)',
    'Hardened Armor (6x)',
    'Hardened Armor (F)',
    'Hardened Armor (6, Test Detail)',
    'Hardened Armor (Test Detail, )',
    'Hardened Armor (6) Plus',
    'Super Hardened Armor (6)',
    'Not Immunity (Normal Weapons)',
    'Immunity (Normal Weapons) Plus',
    'Immunity (Abnormal Weapons)',
    'Immunity (Normal Weapons Only)',
    'Partial Materialization',
    'Materialization Plus',
  ])('grants nothing for %j', (name) => {
    expect(critterPowerEffects(name)).toEqual([]);
  });
});

describe('buildCritterActorData — power effects', () => {
  it('attaches the effects to the matching critter powers', async () => {
    const data = await buildCritterActorData(
      {
        actorType: 'spirit',
        attributes: {},
        powers: ['Accident', 'Materialization', 'Hardened Armor (4)'],
      },
      'Test Spirit',
      3
    );

    const effects = Object.fromEntries(
      data.items.map((item) => [item.name, item.effects ?? []])
    );
    expect(effects.Accident).toEqual([]);
    expect(effects.Materialization[0].changes).toEqual([immunity]);
    expect(effects['Hardened Armor (4)'][0].changes[0].value).toBe('4');
    expect(data.items.map((item) => item.system)).toEqual([
      { description: '' },
      { description: '' },
      { description: '' },
    ]);
  });

  it('builds no powers for a template without powers', async () => {
    const data = await buildCritterActorData(
      { actorType: 'npc', attributes: {} },
      'Test Critter',
      3
    );
    expect(data.items.filter((item) => item.type === 'CritterPower')).toEqual(
      []
    );
  });
});

describe('buildCritterActorData — hardened armor without rating', () => {
  beforeEach(() => {
    globalThis.ui = { notifications: { warn: vi.fn() } };
  });

  it.each([
    'Hardened Armor',
    'Hardened Armor (x)',
    'Hardened Armor (6x)',
    'Hardened Armor (F)',
    'Hardened Armor (F*2)',
    'Hardened Armor (Test Detail)',
  ])('warns about %s', async (power) => {
    const data = await buildCritterActorData(
      { actorType: 'npc', attributes: {}, powers: [power] },
      'Test Critter',
      3
    );

    expect(data.items[0].effects).toBeUndefined();
    expect(ui.notifications.warn).toHaveBeenCalledWith(
      'sr4.critter.hardenedArmorWithoutRating:' +
        JSON.stringify({ critter: 'Test Critter', power })
    );
  });

  it('does not warn about a rated hardened armor', async () => {
    await buildCritterActorData(
      { actorType: 'npc', attributes: {}, powers: ['Hardened Armor (6)'] },
      'Test Critter',
      3
    );
    expect(ui.notifications.warn).not.toHaveBeenCalled();
  });
});
