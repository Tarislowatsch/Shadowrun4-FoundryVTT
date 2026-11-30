import { describe, it, expect } from 'vitest';
import { useFakeSystemApi } from '../../helpers/fake-system-api.js';
import {
  NAME_VISION_PATTERNS,
  visionFromNames,
} from '@importer/character/vision-from-names.js';

describe('visionFromNames', () => {
  it('returns no modes for missing names', () => {
    expect(visionFromNames(undefined)).toEqual({});
  });

  it('ignores names without a vision hint', () => {
    expect(visionFromNames(['Testlink Mk1', ''])).toEqual({});
  });

  it.each([
    ['Lowlight Testlens', 'lowLight'],
    ['Low Light Testlens', 'lowLight'],
    ['Low-Light Testlens', 'lowLight'],
    ['Restlicht-Testlinse', 'lowLight'],
    ['Cats Eyes Testmod', 'lowLight'],
    ["cat's eyes testmod", 'lowLight'],
    ['Katzenaugen-Testmod', 'lowLight'],
    ['Cats  Eyes Testmod', 'lowLight'],
    ['Thermographic Testlens', 'thermographic'],
    ['Thermografie-Testlinse', 'thermographic'],
    ['Infrared Testlens', 'thermographic'],
    ['Infrarot-Testlinse', 'thermographic'],
    ['Ultrasound Testsensor', 'ultrasound'],
    ['Ultraschall-Testsensor', 'ultrasound'],
    ['Sonar Testsensor', 'ultrasound'],
    ['Flare Compensation Testmod', 'flareCompensation'],
    ['Flare  Compensation Testmod', 'flareCompensation'],
    ['Blitzkompensation-Testmod', 'flareCompensation'],
    ['Blendschutz-Testmod', 'flareCompensation'],
  ])('maps %s to %s', (name, mode) => {
    expect(visionFromNames([name])).toEqual({ [mode]: true });
  });

  it('collects modes across several names', () => {
    expect(visionFromNames(['Infrarot-Testlinse', 'Sonar Testsensor'])).toEqual(
      { thermographic: true, ultrasound: true }
    );
  });

  it('stringifies non-string names', () => {
    expect(visionFromNames([/** @type {any} */ (null)])).toEqual({});
  });

  describe('with the system vocabulary', () => {
    useFakeSystemApi();

    it('only yields vocabulary vision modes', () => {
      for (const [mode] of NAME_VISION_PATTERNS) {
        expect(game.system.api.import.vocabulary.visionModes).toContain(mode);
      }
    });
  });
});
