import { registerImporterUi } from '@sheets/importer/register.js';
import { isImporterModuleActive } from '@utils/game/importer-module.js';

export class ImporterUiHook {
  constructor() {
    Hooks.once('init', () => {
      if (!isImporterModuleActive()) registerImporterUi();
    });
  }
}
