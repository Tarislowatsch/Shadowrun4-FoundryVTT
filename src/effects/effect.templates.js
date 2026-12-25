import {
  ASTRAL_PERCEPTION_STATUS,
  ASTRAL_PERCEPTION_TEMPLATE,
} from '@models/shared/visibility-rules.js';

/**
 * Predefined ActiveEffect templates for common SR4 situations.
 * Each entry matches the data shape expected by ActiveEffect.create().
 */
export const EFFECT_TEMPLATES = Object.freeze({
  /** Sustaining (spell or complex form): -2 to all dice pools */
  sustain: {
    name: 'sr4.effect.templates.sustain',
    img: 'icons/svg/aura.svg',
    statuses: ['sr4-sustain'],
    changes: [
      {
        key: 'system.modifiers.generalModifier',
        type: 'add',
        value: '-2',
      },
    ],
  },
  /** Disoriented by electricity: -2 to all dice pools for 2 + net hits Combat Turns */
  disoriented: {
    name: 'sr4.effect.templates.disoriented',
    img: 'icons/svg/stoned.svg',
    statuses: ['sr4-disoriented'],
    changes: [
      {
        key: 'system.modifiers.generalModifier',
        type: 'add',
        value: '-2',
      },
    ],
    duration: { turns: 2 },
  },
  /** Blinded (e.g. Flash-Pak): -4 to attack rolls for net hits Combat Turns */
  blind: {
    name: 'sr4.effect.templates.blind',
    img: 'icons/svg/blind.svg',
    statuses: ['sr4-blind'],
    changes: [
      {
        key: 'system.modifiers.attackModifier',
        type: 'add',
        value: '-4',
      },
    ],
    duration: { turns: 1 },
  },
  /** Blinded with flare compensation: -2 to attack rolls for net hits Combat Turns */
  blindFlareComp: {
    name: 'sr4.effect.templates.blindFlareComp',
    img: 'icons/svg/blind.svg',
    statuses: ['sr4-blind-flare-comp'],
    changes: [
      {
        key: 'system.modifiers.attackModifier',
        type: 'add',
        value: '-2',
      },
    ],
    duration: { turns: 1 },
  },
  /** Dumpshock disorientation: -2 to all dice pools for (10 − Willpower) minutes */
  dumpshocked: {
    name: 'sr4.effect.templates.dumpshocked',
    img: 'icons/svg/stoned.svg',
    statuses: ['sr4-dumpshocked'],
    changes: [
      {
        key: 'system.modifiers.generalModifier',
        type: 'add',
        value: '-2',
      },
    ],
  },
  /** Knocked down: -2 to all dice pools until standing up */
  knockedDown: {
    name: 'sr4.effect.templates.knockedDown',
    img: 'icons/svg/falling.svg',
    statuses: ['sr4-knocked-down'],
    changes: [
      {
        key: 'system.modifiers.generalModifier',
        type: 'add',
        value: '-2',
      },
    ],
  },
  /** Hardened Armor (critter power): set the rating as value */
  hardenedArmor: {
    name: 'sr4.effect.templates.hardenedArmor',
    img: 'icons/svg/shield.svg',
    changes: [
      {
        key: 'system.modifiers.hardenedArmor',
        type: 'add',
        value: '0',
      },
    ],
  },
  /** Immunity to Normal Weapons (critter power): hardened armor of twice the Magic */
  immunityNormalWeapons: {
    name: 'sr4.effect.templates.immunityNormalWeapons',
    img: 'icons/svg/shield.svg',
    changes: [
      {
        key: 'system.modifiers.immunityNormalWeapons',
        type: 'override',
        value: '1',
      },
    ],
  },
  /** Astral perception: suppresses physical visibility modifiers */
  [ASTRAL_PERCEPTION_TEMPLATE]: {
    name: 'sr4.effect.templates.astralPerception',
    img: 'icons/svg/eye.svg',
    statuses: [ASTRAL_PERCEPTION_STATUS],
    changes: [],
  },
});
