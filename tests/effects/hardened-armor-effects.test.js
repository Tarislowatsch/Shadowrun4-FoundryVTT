import { describe, it, expect } from 'vitest';
import { EFFECT_TEMPLATES } from '@effects/effect.templates.js';
import { SR4EffectTargets } from '@effects/SR4EffectTargets.js';
import { modifiersField, genericWeaponSchema } from '@models/shared/fields.js';

describe('hardened armor effect templates', () => {
  it('offers hardened armor with a rating to fill in', () => {
    expect(EFFECT_TEMPLATES.hardenedArmor).toEqual({
      name: 'sr4.effect.templates.hardenedArmor',
      img: 'icons/svg/shield.svg',
      changes: [
        { key: 'system.modifiers.hardenedArmor', type: 'add', value: '0' },
      ],
    });
  });

  it('offers immunity to normal weapons', () => {
    expect(EFFECT_TEMPLATES.immunityNormalWeapons).toEqual({
      name: 'sr4.effect.templates.immunityNormalWeapons',
      img: 'icons/svg/shield.svg',
      changes: [
        {
          key: 'system.modifiers.immunityNormalWeapons',
          type: 'override',
          value: '1',
        },
      ],
    });
  });
});

describe('hardened armor effect targets', () => {
  it.each([
    ['system.modifiers.hardenedArmor', 'sr4.bonus.hardenedArmor'],
    [
      'system.modifiers.immunityNormalWeapons',
      'sr4.bonus.immunityNormalWeapons',
    ],
  ])('labels %s', (key, label) => {
    expect(SR4EffectTargets[key]).toBe(label);
  });
});

describe('hardened armor schema', () => {
  it.each(['hardenedArmor', 'immunityNormalWeapons'])(
    'stores %s as an integer starting at 0',
    (key) => {
      const field = modifiersField();
      expect(field.clean(undefined)[key]).toBe(0);
      expect(field.clean({ [key]: 2.6 })[key]).toBe(3);
    }
  );

  it('marks weapons as mundane by default', () => {
    const { magical } = genericWeaponSchema();
    expect(magical.initial).toBe(false);
    expect(magical.clean(undefined)).toBe(false);
  });
});
