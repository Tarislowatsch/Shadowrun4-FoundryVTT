import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const renderTemplateMock = vi.fn();

vi.mock('@utils/templates', async (importOriginal) => ({
  ...(await importOriginal()),
  renderTemplate: (...args) => renderTemplateMock(...args),
}));

import { TEMPLATES } from '@utils/templates';
import { ImportReport } from '@importer/character/import-report.js';
import { whisperImportReport } from '@sheets/importer/import-report-message.js';

beforeEach(() => {
  renderTemplateMock.mockReset().mockResolvedValue('<div>report</div>');
  globalThis.ChatMessage = { create: vi.fn() };
  Object.assign(globalThis.game, {
    user: { id: 'gm1', isGM: true },
    users: [
      { id: 'gm1', isGM: true },
      { id: 'player', isGM: false },
      { id: 'gm2', isGM: true },
    ],
  });
});

afterEach(() => {
  delete globalThis.ChatMessage;
  delete globalThis.game.user;
});

describe('whisperImportReport', () => {
  it('posts nothing for an empty report', async () => {
    await whisperImportReport('Test Runner', new ImportReport());

    expect(renderTemplateMock).not.toHaveBeenCalled();
    expect(ChatMessage.create).not.toHaveBeenCalled();
  });

  it('renders the grouped problems with localized headings', async () => {
    const report = new ImportReport();
    report.add('linkedActorFailed', 'Testdrohne', 'locked');
    report.add('invalidItem', 'Testwaffe');

    await whisperImportReport('Test Runner', report);

    expect(renderTemplateMock).toHaveBeenCalledWith(
      TEMPLATES.sheets.importer.importReport,
      {
        title: 'sr4.characterImporter.report.title:{"name":"Test Runner"}',
        groups: [
          {
            heading: 'sr4.characterImporter.report.invalidItem',
            entries: [{ name: 'Testwaffe', message: '' }],
          },
          {
            heading: 'sr4.characterImporter.report.linkedActorFailed',
            entries: [{ name: 'Testdrohne', message: 'locked' }],
          },
        ],
      }
    );
  });

  it('whispers the rendered report to all GMs', async () => {
    const report = new ImportReport();
    report.add('invalidItem', 'Testwaffe');

    await whisperImportReport('Test Runner', report);

    expect(ChatMessage.create).toHaveBeenCalledWith({
      content: '<div>report</div>',
      whisper: ['gm1', 'gm2'],
    });
  });

  it('also whispers to a player who ran the import', async () => {
    game.user = { id: 'player', isGM: false };
    const report = new ImportReport();
    report.add('invalidItem', 'Testwaffe');

    await whisperImportReport('Test Runner', report);

    const [[{ whisper }]] = ChatMessage.create.mock.calls;
    expect(whisper).toEqual(['gm1', 'gm2', 'player']);
  });
});
