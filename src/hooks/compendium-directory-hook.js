// @ts-nocheck
import { XmlImporterApp } from '@sheets/importer/importer-app.js';
import { openTranslatePackDialog } from '@domains/translation/dialogs/translate-pack-dialog.js';
import { purgeWorldCompendia } from '@utils/compendium-purge.js';
import { isImporterModuleActive } from '@utils/game/importer-module.js';

/**
 * @returns {HTMLButtonElement}
 */
function xmlImportButton() {
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.sr4XmlImport = '';
  button.innerHTML = `<i class="fas fa-file-import"></i> ${game.i18n.localize(
    'sr4.importer.button'
  )}`;
  button.addEventListener('click', () => new XmlImporterApp().render(true));
  return button;
}

export class CompendiumDirectoryHook {
  constructor() {
    Hooks.on('renderCompendiumDirectory', this.#onRender.bind(this));
  }

  /**
   * @param {Application} app
   * @param {HTMLElement | JQuery} html
   * @returns {void}
   */
  #onRender(app, html) {
    if (!game.user?.isGM) return;

    const root = html instanceof HTMLElement ? html : html?.[0];
    if (!root || root.querySelector('[data-sr4-translate-pack]')) return;

    const header =
      root.querySelector('.header-actions') ??
      root.querySelector('.directory-header') ??
      root;

    const importButton = isImporterModuleActive() ? null : xmlImportButton();

    const translateButton = document.createElement('button');
    translateButton.type = 'button';
    translateButton.dataset.sr4TranslatePack = '';
    translateButton.classList.add('flex0');
    translateButton.title = game.i18n.localize('sr4.translation.button');
    translateButton.setAttribute(
      'aria-label',
      game.i18n.localize('sr4.translation.button')
    );
    translateButton.innerHTML = '<i class="fas fa-language"></i>';
    translateButton.addEventListener('click', () => openTranslatePackDialog());

    const purgeButton = document.createElement('button');
    purgeButton.type = 'button';
    purgeButton.dataset.sr4PurgePacks = '';
    purgeButton.classList.add('flex0');
    purgeButton.title = game.i18n.localize('sr4.compendium.purge.button');
    purgeButton.setAttribute(
      'aria-label',
      game.i18n.localize('sr4.compendium.purge.button')
    );
    purgeButton.innerHTML = '<i class="fas fa-trash"></i>';
    purgeButton.addEventListener('click', () => purgeWorldCompendia());

    const buttons = [importButton, translateButton, purgeButton].filter(
      Boolean
    );
    if (header === root) root.prepend(...buttons);
    else header.append(...buttons);
  }
}
