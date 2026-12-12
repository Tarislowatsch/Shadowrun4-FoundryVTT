import { describe, it, expect } from 'vitest';
import { API_VERSION, buildSystemApi } from '@api/system-api.js';
import {
  registerItemNameTranslations,
  resolveItemNameTranslation,
} from '@utils/item-name-translations.js';
import { confirmDialog } from '@utils/dialog';
import { setButtonBusy } from '@sheets/shared/busy-state.js';
import { SYSTEM_ID } from '@utils/game/system-id.js';
import { toItemData } from '@domains/import/to-item-data.js';
import { toActorData } from '@domains/import/to-actor-data.js';
import { createActor } from '@domains/import/create-actor.js';
import { syncActor } from '@domains/import/sync-actor.js';
import { importToPack } from '@domains/import/import-to-pack.js';
import { ImportValidationError } from '@domains/import/import-validation-error.js';
import { parseTranslationData } from '@domains/translation/parse-name-translations.js';
import {
  detectLanguageFromFilename,
  normalizeLangCode,
} from '@domains/translation/detect-language.js';
import { buildGuidTranslationMap } from '@domains/translation/reference-pack-translation.js';
import { openTranslatePackDialog } from '@domains/translation/dialogs/translate-pack-dialog.js';

/**
 * @param {object} node
 * @param {string} [prefix]
 * @returns {Record<string, string>}
 */
function surface(node, prefix = '') {
  return Object.fromEntries(
    Object.entries(node).flatMap(([key, value]) =>
      Array.isArray(value)
        ? [[`${prefix}${key}`, 'array']]
        : value && typeof value === 'object'
          ? Object.entries(surface(value, `${prefix}${key}.`))
          : [[`${prefix}${key}`, typeof value]]
    )
  );
}

describe('system API', () => {
  it('keeps its public surface stable', () => {
    expect(surface(buildSystemApi())).toEqual({
      version: 'string',
      SYSTEM_ID: 'string',
      'import.FORMAT_VERSION': 'number',
      'import.toItemData': 'function',
      'import.toActorData': 'function',
      'import.createActor': 'function',
      'import.syncActor': 'function',
      'import.importToPack': 'function',
      'import.ImportValidationError': 'function',
      'import.vocabulary.weaponCategories': 'array',
      'import.vocabulary.attackSkills': 'array',
      'import.vocabulary.damageTypes': 'array',
      'import.vocabulary.shootingModes': 'array',
      'import.vocabulary.ammoCategories': 'array',
      'import.vocabulary.weaponMounts': 'array',
      'import.vocabulary.armorStackingTypes': 'array',
      'import.vocabulary.implantGrades': 'array',
      'import.vocabulary.implantTypes': 'array',
      'import.vocabulary.spellCategories': 'array',
      'import.vocabulary.spellTypes': 'array',
      'import.vocabulary.spellCombatTypes': 'array',
      'import.vocabulary.spellRanges': 'array',
      'import.vocabulary.spellElements': 'array',
      'import.vocabulary.spellDurations': 'array',
      'import.vocabulary.powerRatingModes': 'array',
      'import.vocabulary.qualityCategories': 'array',
      'import.vocabulary.skillTypes': 'array',
      'import.vocabulary.skillCategories': 'array',
      'import.vocabulary.attributes': 'array',
      'import.vocabulary.modifierTargets': 'array',
      'import.vocabulary.mentorCategories': 'array',
      'import.vocabulary.paragonCategories': 'array',
      'import.vocabulary.skills': 'array',
      'import.vocabulary.templateAttributes': 'array',
      'import.vocabulary.critterActorTypes': 'array',
      'import.vocabulary.traditions': 'array',
      'import.vocabulary.drainAttributes': 'array',
      'import.vocabulary.connectionTypes': 'array',
      'import.vocabulary.visionModes': 'array',
      'import.vocabulary.biocompatibilityTypes': 'array',
      'itemNames.register': 'function',
      'itemNames.resolve': 'function',
      'translation.parse': 'function',
      'translation.detectLanguage': 'function',
      'translation.normalizeLang': 'function',
      'translation.loadReferencePack': 'function',
      'translation.openTranslateDialog': 'function',
      'ui.confirmDialog': 'function',
      'ui.setButtonBusy': 'function',
      'rolls.ACTION_CATEGORIES': 'array',
      'rolls.skill': 'function',
      'rolls.free': 'function',
      'rolls.action': 'function',
      'rolls.matrixAction': 'function',
      'combat.attack': 'function',
      'combat.reload': 'function',
      'magic.castSpell': 'function',
      'summoning.summon': 'function',
      'summoning.summonWatcher': 'function',
      'summoning.bind': 'function',
      'summoning.bindTargeted': 'function',
      'summoning.dismiss': 'function',
      'resonance.thread': 'function',
      'matrix.attack': 'function',
      'matrix.jackOut': 'function',
      'rigging.CONTROL_MODES': 'array',
      'rigging.openDroneAttack': 'function',
      'rigging.openDroneRoll': 'function',
      'initiative.REALMS': 'array',
      'initiative.availableRealms': 'function',
      'initiative.combatantRealm': 'function',
      'linkedActors.find': 'function',
      'linkedActors.confirmAndUnlink': 'function',
      'linkedActors.ownerLinkField': 'function',
      'effects.templates': 'function',
      'healing.TRACKS': 'array',
      'healing.rest': 'function',
      'healing.canRest': 'function',
      'actors.status': 'function',
      'actors.vehicle': 'function',
      'actors.attribute': 'function',
      'items.weapon': 'function',
      'items.skill': 'function',
      'items.spell': 'function',
      'items.program': 'function',
      'items.action': 'function',
      'items.info': 'function',
      'actors.setControlMode': 'function',
      'actors.setRealm': 'function',
      'actors.adjustEdge': 'function',
      'actors.dealDamage': 'function',
      'actors.resetMonitor': 'function',
      'items.setEquipped': 'function',
      'effects.toggle': 'function',
      'effects.applyTemplate': 'function',
      'linkedActors.isLinkChange': 'function',
      'rolls.pools.soak': 'function',
      'rolls.pools.autosoft': 'function',
      'rigging.dronePool': 'function',
    });
  });

  it('exposes the import format', () => {
    const api = buildSystemApi();
    expect(api.import.FORMAT_VERSION).toBe(1);
    expect(api.import.toItemData).toBe(toItemData);
    expect(api.import.toActorData).toBe(toActorData);
    expect(api.import.createActor).toBe(createActor);
    expect(api.import.syncActor).toBe(syncActor);
    expect(api.import.importToPack).toBe(importToPack);
    expect(api.import.ImportValidationError).toBe(ImportValidationError);
    expect(api.import.vocabulary.weaponCategories).toContain('HEAVY_PISTOLS');
    expect(api.import.vocabulary.weaponMounts).toEqual([
      'top',
      'barrel',
      'under',
      'internal',
    ]);
  });

  it('reports a semver version', () => {
    expect(buildSystemApi().version).toBe(API_VERSION);
    expect(API_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it('delegates to the system implementations', () => {
    const api = buildSystemApi();
    expect(api.SYSTEM_ID).toBe(SYSTEM_ID);
    expect(api.itemNames.register).toBe(registerItemNameTranslations);
    expect(api.itemNames.resolve).toBe(resolveItemNameTranslation);
    expect(api.translation.parse).toBe(parseTranslationData);
    expect(api.translation.detectLanguage).toBe(detectLanguageFromFilename);
    expect(api.translation.normalizeLang).toBe(normalizeLangCode);
    expect(api.translation.loadReferencePack).toBe(buildGuidTranslationMap);
    expect(api.translation.openTranslateDialog).toBe(openTranslatePackDialog);
    expect(api.ui.confirmDialog).toBe(confirmDialog);
    expect(api.ui.setButtonBusy).toBe(setButtonBusy);
  });

  it('is frozen at every level', () => {
    const api = buildSystemApi();
    expect(Object.isFrozen(api)).toBe(true);
    expect(Object.isFrozen(api.import)).toBe(true);
    expect(Object.isFrozen(api.import.vocabulary)).toBe(true);
    expect(Object.isFrozen(api.import.vocabulary.damageTypes)).toBe(true);
    expect(Object.isFrozen(api.itemNames)).toBe(true);
    expect(Object.isFrozen(api.translation)).toBe(true);
    expect(Object.isFrozen(api.ui)).toBe(true);
  });
});
