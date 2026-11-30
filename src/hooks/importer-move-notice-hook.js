import { SYSTEM_ID } from '@utils/game/system-id.js';
import { isImporterModuleActive } from '@utils/game/importer-module.js';
import { TEMPLATES, renderTemplate } from '@utils/templates';

export const IMPORTER_MODULE_URL =
  'https://github.com/Tarislowatsch/fvtt-sr4-chummer-import';
const SHOWN_KEY = 'importerMoveNoticeShown';

export class ImporterMoveNoticeHook {
  constructor() {
    Hooks.once('ready', () => this._run());
  }

  /**
   * @returns {Promise<void>}
   */
  async _run() {
    if (!game.users?.activeGM?.isSelf) return;
    if (isImporterModuleActive()) return;
    if (game.settings.get(SYSTEM_ID, SHOWN_KEY)) return;

    await game.settings.set(SYSTEM_ID, SHOWN_KEY, true);

    const content = await renderTemplate(TEMPLATES.ui.importerMoveNotice, {
      url: IMPORTER_MODULE_URL,
    });
    await ChatMessage.create({
      content,
      speaker: { alias: game.system.title },
      whisper: game.users.filter((user) => user.isGM).map((user) => user.id),
    });
  }
}
