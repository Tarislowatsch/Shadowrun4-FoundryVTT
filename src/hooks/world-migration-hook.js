import { migrateWorldFlagNamespace } from '@effects/flag-namespace-migration.js';
import { rewriteWorldSystemData } from '@models/shared/legacy-system-data-migration.js';
import { resetWorldEssenceBase } from '@models/actor/essence-base-migration.js';
import { isPrimaryGM } from '@utils/actor-ownership.js';
import { SYSTEM_ID } from '@utils/game/system-id.js';
import { warnAboutLockedWorldPacks } from '@utils/game/world-packs.js';

/** @typedef {{ key: string, setting: string, version: number, run: () => Promise<number> }} WorldMigration */

/** @type {WorldMigration[]} */
export const WORLD_MIGRATIONS = [
  {
    key: 'flagNamespace',
    setting: 'flagMigrationVersion',
    version: 1,
    run: migrateWorldFlagNamespace,
  },
  {
    key: 'systemData',
    setting: 'systemDataMigrationVersion',
    version: 1,
    run: rewriteWorldSystemData,
  },
  {
    key: 'essenceBase',
    setting: 'essenceBaseMigrationVersion',
    version: 1,
    run: resetWorldEssenceBase,
  },
];

/**
 * @param {WorldMigration} migration
 * @returns {boolean}
 */
function isPending({ setting, version }) {
  return (game.settings.get(SYSTEM_ID, setting) ?? 0) < version;
}

/**
 * @param {WorldMigration} migration
 * @returns {Promise<void>}
 */
async function runMigration({ key, setting, version, run }) {
  let migrated = 0;
  try {
    migrated = await run();
  } catch (error) {
    console.error(`SR4 | ${key} migration failed`, error);
    ui.notifications?.error(game.i18n.localize(`sr4.migration.${key}.failed`));
    return;
  }

  await game.settings.set(SYSTEM_ID, setting, version);
  if (migrated > 0) {
    ui.notifications?.info(
      game.i18n.format(`sr4.migration.${key}.done`, { count: migrated })
    );
  }
}

export class WorldMigrationHook {
  constructor() {
    Hooks.once('ready', () => this._run());
  }

  /**
   * @returns {Promise<void>}
   */
  async _run() {
    if (!isPrimaryGM()) return;
    const pending = WORLD_MIGRATIONS.filter(isPending);
    if (pending.length === 0) return;
    warnAboutLockedWorldPacks();
    for (const migration of pending) await runMigration(migration);
  }
}
