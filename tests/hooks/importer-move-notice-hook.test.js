import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  IMPORTER_MODULE_URL,
  ImporterMoveNoticeHook,
} from '../../src/hooks/importer-move-notice-hook.js';

describe('ImporterMoveNoticeHook', () => {
  let readyHandler;
  let settings;
  let importerModule;

  beforeEach(() => {
    settings = new Map();
    importerModule = undefined;
    vi.stubGlobal('Hooks', {
      once: (event, handler) => {
        if (event === 'ready') readyHandler = handler;
      },
    });
    vi.stubGlobal('ChatMessage', { create: vi.fn() });
    vi.stubGlobal('foundry', {
      ...foundry,
      applications: {
        handlebars: {
          renderTemplate: vi.fn(async (_path, data) => JSON.stringify(data)),
        },
      },
    });
    vi.stubGlobal('game', {
      users: Object.assign(
        [
          { id: 'gm1', isGM: true },
          { id: 'player', isGM: false },
          { id: 'gm2', isGM: true },
        ],
        { activeGM: { isSelf: true } }
      ),
      modules: { get: vi.fn(() => importerModule) },
      system: { title: 'Shadowrun 4th Edition' },
      settings: {
        get: (_namespace, key) => settings.get(key) ?? false,
        set: vi.fn(async (_namespace, key, value) => settings.set(key, value)),
      },
    });
    new ImporterMoveNoticeHook();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('whispers the notice with the module link to all GMs once', async () => {
    await readyHandler();

    expect(ChatMessage.create).toHaveBeenCalledTimes(1);
    const { content, speaker, whisper } = ChatMessage.create.mock.calls[0][0];
    expect(JSON.parse(content)).toEqual({ url: IMPORTER_MODULE_URL });
    expect(speaker).toEqual({ alias: 'Shadowrun 4th Edition' });
    expect(whisper).toEqual(['gm1', 'gm2']);
    expect(game.settings.set).toHaveBeenCalledWith(
      'shadowrun4e',
      'importerMoveNoticeShown',
      true
    );

    await readyHandler();
    expect(ChatMessage.create).toHaveBeenCalledTimes(1);
  });

  it('links the public module repository', () => {
    expect(IMPORTER_MODULE_URL).toBe(
      'https://github.com/Tarislowatsch/fvtt-sr4-chummer-import'
    );
  });

  it('stays silent while the importer module is active', async () => {
    importerModule = { active: true };

    await readyHandler();

    expect(ChatMessage.create).not.toHaveBeenCalled();
    expect(game.settings.set).not.toHaveBeenCalled();
  });

  it('posts when the importer module is installed but inactive', async () => {
    importerModule = { active: false };

    await readyHandler();

    expect(ChatMessage.create).toHaveBeenCalledTimes(1);
  });

  it('only posts from the active GM', async () => {
    game.users.activeGM.isSelf = false;

    await readyHandler();

    expect(ChatMessage.create).not.toHaveBeenCalled();
    expect(game.settings.set).not.toHaveBeenCalled();
  });

  it('stays silent without an active GM', async () => {
    game.users.activeGM = null;

    await readyHandler();

    expect(ChatMessage.create).not.toHaveBeenCalled();
  });
});
