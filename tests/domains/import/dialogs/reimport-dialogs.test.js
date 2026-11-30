import { describe, it, expect, vi, beforeEach, afterAll } from 'vitest';

vi.mock('@utils/dialog', () => ({
  confirmDialog: vi.fn(),
  promptChecklistDialog: vi.fn(),
}));

import { confirmDialog, promptChecklistDialog } from '@utils/dialog';
import {
  askAdoptUnflaggedLinkedActors,
  askKeepDescriptionFields,
  askKeepRemovedConnections,
  askKeepRemovedLinkedActors,
} from '@domains/import/dialogs/reimport-dialogs.js';

const originalEscape = globalThis.foundry.utils.escapeHTML;

const removed = [
  { key: 'a', name: 'Test Fence', notes: 'shady' },
  { key: 'b', name: '<Test>', notes: 'a & b' },
  { key: 'c', name: 'Test Bartender', notes: '' },
];

beforeEach(() => {
  confirmDialog.mockReset();
  promptChecklistDialog.mockReset();
  globalThis.foundry.utils.escapeHTML = (s) =>
    String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
});

afterAll(() => {
  globalThis.foundry.utils.escapeHTML = originalEscape;
});

describe('askKeepRemovedConnections', () => {
  it('does not ask when no contact is removed', async () => {
    expect(await askKeepRemovedConnections([])).toEqual([]);
    expect(confirmDialog).not.toHaveBeenCalled();
  });

  it('keeps nothing when the user confirms the removal', async () => {
    confirmDialog.mockResolvedValue(true);

    expect(await askKeepRemovedConnections(removed)).toEqual([]);
  });

  it('keeps all listed contacts when the user declines', async () => {
    confirmDialog.mockResolvedValue(false);

    expect(await askKeepRemovedConnections(removed)).toEqual(['a', 'b', 'c']);
  });

  it('cancels the re-import when the dialog is closed', async () => {
    confirmDialog.mockResolvedValue(null);

    expect(await askKeepRemovedConnections(removed)).toBeNull();
  });

  it('cancels the re-import for any non-boolean dialog result', async () => {
    confirmDialog.mockResolvedValue('cancel');

    expect(await askKeepRemovedConnections(removed)).toBeNull();
  });

  it('lists every contact escaped, with notes where present', async () => {
    confirmDialog.mockResolvedValue(true);

    await askKeepRemovedConnections(removed);

    const [{ content, window }] = confirmDialog.mock.calls[0];
    expect(window.title).toBe('sr4.reimport.removedContactsTitle');
    expect(content).toBe(
      '<p>sr4.reimport.removedContactsHint</p><ul>' +
        '<li><strong>Test Fence</strong>: shady</li>' +
        '<li><strong>&lt;Test&gt;</strong>: a &amp; b</li>' +
        '<li><strong>Test Bartender</strong></li></ul>'
    );
  });

  it('labels the buttons and makes keeping the default', async () => {
    confirmDialog.mockResolvedValue(true);

    await askKeepRemovedConnections(removed);

    const [{ yes, no, buttons }] = confirmDialog.mock.calls[0];
    expect(buttons).toBeUndefined();
    expect(yes).toEqual({
      label: 'sr4.reimport.removedContactsConfirm',
    });
    expect(no).toEqual({
      label: 'sr4.reimport.removedContactsKeep',
      default: true,
    });
  });
});

describe('askKeepDescriptionFields', () => {
  it('does not ask when nothing differs', async () => {
    expect(await askKeepDescriptionFields([])).toEqual([]);
    expect(confirmDialog).not.toHaveBeenCalled();
  });

  it('keeps nothing when the user takes the Chummer texts', async () => {
    confirmDialog.mockResolvedValue(true);

    expect(await askKeepDescriptionFields(['bio', 'notes'])).toEqual([]);
  });

  it('keeps the changed fields when the user keeps the Foundry texts', async () => {
    confirmDialog.mockResolvedValue(false);

    expect(await askKeepDescriptionFields(['bio', 'notes'])).toEqual([
      'bio',
      'notes',
    ]);
  });

  it('cancels the re-import when the dialog is closed', async () => {
    confirmDialog.mockResolvedValue(null);

    expect(await askKeepDescriptionFields(['bio'])).toBeNull();
  });

  it('cancels the re-import when the cancel button is used', async () => {
    confirmDialog.mockResolvedValue('cancel');

    expect(await askKeepDescriptionFields(['bio'])).toBeNull();
  });

  it('lists the conflicting fields and makes cancelling the default', async () => {
    confirmDialog.mockResolvedValue(true);

    await askKeepDescriptionFields(['bio', 'notes']);

    const [{ content, window, yes, no, buttons }] = confirmDialog.mock.calls[0];
    expect(buttons).toHaveLength(1);
    expect(buttons[0]).toEqual({
      action: 'cancel',
      label: 'sr4.reimport.conflictingDescriptionCancel',
      default: true,
    });
    expect(window.title).toBe('sr4.reimport.conflictingDescriptionTitle');
    expect(content).toBe(
      '<p>sr4.reimport.conflictingDescriptionHint</p>' +
        '<ul><li>sr4.bio.bio</li><li>sr4.bio.notes</li></ul>'
    );
    expect(yes).toEqual({
      label: 'sr4.reimport.conflictingDescriptionConfirm',
    });
    expect(no).toEqual({
      label: 'sr4.reimport.conflictingDescriptionKeep',
      default: false,
    });
  });
});

describe('askKeepRemovedLinkedActors', () => {
  const actors = [
    { id: 's1', name: 'Testgeist' },
    { id: 'v1', name: '<Testdrohne>' },
  ];

  it('does not ask when no linked actor is removed', async () => {
    expect(await askKeepRemovedLinkedActors([])).toEqual([]);
    expect(confirmDialog).not.toHaveBeenCalled();
  });

  it.each([
    [true, []],
    [false, ['s1', 'v1']],
    [null, null],
  ])('answers %j with %j', async (answer, kept) => {
    confirmDialog.mockResolvedValue(answer);

    expect(await askKeepRemovedLinkedActors(actors)).toEqual(kept);
  });

  it('lists the actors escaped and makes keeping the default', async () => {
    confirmDialog.mockResolvedValue(true);

    await askKeepRemovedLinkedActors(actors);

    const [{ content, window, yes, no }] = confirmDialog.mock.calls[0];
    expect(window.title).toBe('sr4.reimport.removedLinkedActorsTitle');
    expect(content).toBe(
      '<p>sr4.reimport.removedLinkedActorsHint</p><ul>' +
        '<li>Testgeist</li><li>&lt;Testdrohne&gt;</li></ul>'
    );
    expect(yes).toEqual({ label: 'sr4.reimport.removedLinkedActorsConfirm' });
    expect(no).toEqual({
      label: 'sr4.reimport.removedLinkedActorsKeep',
      default: true,
    });
  });
});

describe('askAdoptUnflaggedLinkedActors', () => {
  const actors = [
    { id: 's1', type: 'spirit', name: 'Testgeist', system: { force: 4 } },
    { id: 'p1', type: 'sprite', name: 'Testsprite', system: { rating: 3 } },
    { id: 'v1', type: 'vehicle', name: 'Testdrohne', system: {} },
  ];

  it('does not ask when no linked actor matches by name only', async () => {
    expect(await askAdoptUnflaggedLinkedActors([])).toEqual([]);
    expect(promptChecklistDialog).not.toHaveBeenCalled();
  });

  it('offers each actor on its own, labelled with its type and force or rating', async () => {
    promptChecklistDialog.mockResolvedValue(['v1']);

    expect(await askAdoptUnflaggedLinkedActors(actors)).toEqual(['v1']);
    expect(promptChecklistDialog).toHaveBeenCalledWith({
      title: 'sr4.reimport.unflaggedLinkedActorsTitle',
      hint: 'sr4.reimport.unflaggedLinkedActorsHint',
      okLabel: 'sr4.reimport.unflaggedLinkedActorsConfirm',
      options: [
        {
          value: 's1',
          label: 'Testgeist (TYPES.Actor.spirit, sr4.spirit.force 4)',
        },
        {
          value: 'p1',
          label: 'Testsprite (TYPES.Actor.sprite, sr4.sprite.rating 3)',
        },
        { value: 'v1', label: 'Testdrohne (TYPES.Actor.vehicle)' },
      ],
    });
  });

  it('cancels when the dialog is closed', async () => {
    promptChecklistDialog.mockResolvedValue(null);

    expect(await askAdoptUnflaggedLinkedActors(actors)).toBeNull();
  });
});
