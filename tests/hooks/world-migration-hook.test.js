import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

vi.mock('@effects/flag-namespace-migration.js', () => ({
  migrateWorldFlagNamespace: vi.fn(async () => 0),
}));
vi.mock('@models/shared/legacy-system-data-migration.js', () => ({
  rewriteWorldSystemData: vi.fn(async () => 0),
}));
vi.mock('@models/actor/essence-base-migration.js', () => ({
  resetWorldEssenceBase: vi.fn(async () => 0),
}));

const { migrateWorldFlagNamespace } = await import(
  '@effects/flag-namespace-migration.js'
);
const { rewriteWorldSystemData } = await import(
  '@models/shared/legacy-system-data-migration.js'
);
const { resetWorldEssenceBase } = await import(
  '@models/actor/essence-base-migration.js'
);
const { WorldMigrationHook } = await import(
  '../../src/hooks/world-migration-hook.js'
);

const PRIMARY_GM = { id: 'gm1', isGM: true, active: true };
const SECOND_GM = { id: 'gm2', isGM: true, active: true };

let settings;
let errorLog;
let warn;

/**
 * @returns {Promise<void>}
 */
async function runHook() {
  await new WorldMigrationHook()._run();
}

beforeEach(() => {
  settings = {
    flagMigrationVersion: 0,
    systemDataMigrationVersion: 0,
    essenceBaseMigrationVersion: 0,
  };
  errorLog = vi.spyOn(console, 'error').mockImplementation(() => {});
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  globalThis.Hooks = { once: vi.fn() };
  globalThis.ui = { notifications: { info: vi.fn(), error: vi.fn() } };
  game.user = PRIMARY_GM;
  game.users = [PRIMARY_GM, SECOND_GM];
  game.packs = [];
  game.settings = {
    get: vi.fn((_scope, key) => settings[key]),
    set: vi.fn(async (_scope, key, value) => {
      settings[key] = value;
    }),
  };
  migrateWorldFlagNamespace.mockReset().mockResolvedValue(0);
  rewriteWorldSystemData.mockReset().mockResolvedValue(0);
  resetWorldEssenceBase.mockReset().mockResolvedValue(0);
});

afterEach(() => {
  errorLog.mockRestore();
  warn.mockRestore();
  delete globalThis.Hooks;
  delete globalThis.ui;
  delete game.user;
  delete game.users;
  delete game.packs;
  delete game.settings;
});

describe('WorldMigrationHook', () => {
  it('runs every pending migration once and records its version', async () => {
    await runHook();

    expect(migrateWorldFlagNamespace).toHaveBeenCalledOnce();
    expect(rewriteWorldSystemData).toHaveBeenCalledOnce();
    expect(resetWorldEssenceBase).toHaveBeenCalledOnce();
    expect(settings).toEqual({
      flagMigrationVersion: 1,
      systemDataMigrationVersion: 1,
      essenceBaseMigrationVersion: 1,
    });
  });

  it('skips migrations whose version is already recorded', async () => {
    settings.flagMigrationVersion = 1;

    await runHook();

    expect(migrateWorldFlagNamespace).not.toHaveBeenCalled();
    expect(rewriteWorldSystemData).toHaveBeenCalledOnce();
  });

  it.each([
    ['players', { id: 'p1', isGM: false, active: true }],
    ['every GM but the primary one', SECOND_GM],
  ])('does nothing for %s', async (_label, user) => {
    game.user = user;

    await runHook();

    expect(migrateWorldFlagNamespace).not.toHaveBeenCalled();
    expect(rewriteWorldSystemData).not.toHaveBeenCalled();
    expect(resetWorldEssenceBase).not.toHaveBeenCalled();
  });

  it('warns about a locked world pack once, not once per migration', async () => {
    game.packs = [
      {
        collection: 'world.locked',
        locked: true,
        metadata: { packageType: 'world', type: 'Item' },
      },
    ];

    await runHook();

    expect(warn).toHaveBeenCalledOnce();
  });

  it('does not warn once every migration is done', async () => {
    settings = {
      flagMigrationVersion: 1,
      systemDataMigrationVersion: 1,
      essenceBaseMigrationVersion: 1,
    };
    game.packs = [
      {
        collection: 'world.locked',
        locked: true,
        metadata: { packageType: 'world', type: 'Item' },
      },
    ];

    await runHook();

    expect(warn).not.toHaveBeenCalled();
  });

  it.each([
    ['flagNamespace', () => migrateWorldFlagNamespace],
    ['systemData', () => rewriteWorldSystemData],
    ['essenceBase', () => resetWorldEssenceBase],
  ])(
    'reports how many documents the %s migration changed',
    async (key, migration) => {
      migration().mockResolvedValue(3);

      await runHook();

      expect(ui.notifications.info).toHaveBeenCalledOnce();
      expect(ui.notifications.info).toHaveBeenCalledWith(
        expect.stringContaining(`sr4.migration.${key}.done`)
      );
    }
  );

  it('stays quiet when nothing needed migrating', async () => {
    await runHook();

    expect(ui.notifications.info).not.toHaveBeenCalled();
  });

  it('keeps a failed migration pending and still runs the others', async () => {
    migrateWorldFlagNamespace.mockRejectedValue(new Error('boom'));

    await runHook();

    expect(ui.notifications.error).toHaveBeenCalledWith(
      'sr4.migration.flagNamespace.failed'
    );
    expect(settings.flagMigrationVersion).toBe(0);
    expect(settings.systemDataMigrationVersion).toBe(1);
  });
});
