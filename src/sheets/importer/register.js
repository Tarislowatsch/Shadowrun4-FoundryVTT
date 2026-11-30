import { CharacterImporterApp } from '@sheets/importer/character-importer-app.js';

/**
 * @param {{ actor: Actor }} sheet
 * @param {HTMLElement} header
 * @returns {void}
 */
function addUpdateButton(sheet, header) {
  const button = document.createElement('a');
  button.classList.add('import-update-button');
  button.dataset.tooltip = game.i18n.localize(
    'sr4.characterImporter.updateTooltip'
  );
  button.innerHTML = '<i class="fas fa-file-import"></i>';
  button.addEventListener('click', () => {
    new CharacterImporterApp({ actor: sheet.actor }).render(true);
  });
  header.prepend(button);
}

/**
 * @returns {void}
 */
export function registerImporterUi() {
  Hooks.on('sr4.renderCharacterSheetHeader', addUpdateButton);
}
