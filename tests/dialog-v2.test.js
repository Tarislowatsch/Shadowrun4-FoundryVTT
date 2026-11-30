import { describe, it, expect, vi, beforeEach, afterAll } from 'vitest';
import {
  promptDialog,
  waitDialog,
  confirmDialog,
  promptChecklistDialog,
} from '../src/utils/dialog/dialog-v2.js';

const promptMock = vi.fn();
const waitMock = vi.fn();
const confirmMock = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  globalThis.foundry.applications = {
    api: {
      DialogV2: {
        prompt: (...args) => promptMock(...args),
        wait: (...args) => waitMock(...args),
        confirm: (...args) => confirmMock(...args),
      },
    },
  };
});

describe.each([
  ['promptDialog', () => promptDialog, () => promptMock],
  ['waitDialog', () => waitDialog, () => waitMock],
  ['confirmDialog', () => confirmDialog, () => confirmMock],
])('%s', (_name, getFn, getMock) => {
  it('resolves a dismissed dialog to null instead of rejecting', async () => {
    await getFn()({ content: 'x' });

    expect(getMock()).toHaveBeenCalledWith(
      expect.objectContaining({ rejectClose: false, content: 'x' })
    );
  });

  it('lets a caller opt back into rejecting', async () => {
    await getFn()({ content: 'x', rejectClose: true });

    expect(getMock()).toHaveBeenCalledWith(
      expect.objectContaining({ rejectClose: true })
    );
  });
});

describe('promptChecklistDialog', () => {
  const originalEscape = globalThis.foundry.utils.escapeHTML;

  beforeEach(() => {
    globalThis.foundry.utils.escapeHTML = (s) =>
      String(s)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
  });

  afterAll(() => {
    globalThis.foundry.utils.escapeHTML = originalEscape;
  });

  const options = [
    { value: 'a1', label: 'Testgeist' },
    { value: '"b"', label: '<Testdrohne>' },
  ];

  /**
   * @param {string[]} checked
   * @returns {{ form: { querySelectorAll: Function } }}
   */
  const buttonWith = (checked) => ({
    form: {
      querySelectorAll: vi.fn(() => checked.map((value) => ({ value }))),
    },
  });

  it('lists every option as an unchecked, escaped checkbox under the escaped hint', async () => {
    await promptChecklistDialog({
      title: 'Titel',
      hint: 'Hinweis <b>',
      okLabel: 'OK',
      options,
    });

    const [{ window, content, ok }] = promptMock.mock.calls[0];
    expect(window.title).toBe('Titel');
    expect(ok.label).toBe('OK');
    expect(content).toBe(
      '<p>Hinweis &lt;b&gt;</p><fieldset>' +
        '<label style="display:block"><input type="checkbox" name="selection" value="a1"> Testgeist</label>' +
        '<label style="display:block"><input type="checkbox" name="selection" value="&quot;b&quot;"> &lt;Testdrohne&gt;</label>' +
        '</fieldset>'
    );
  });

  it('returns the checked values, also when none is checked', async () => {
    await promptChecklistDialog({ title: '', hint: '', okLabel: '', options });
    const [{ ok }] = promptMock.mock.calls[0];
    const button = buttonWith(['a1']);

    expect(ok.callback(undefined, button)).toEqual(['a1']);
    expect(button.form.querySelectorAll).toHaveBeenCalledWith(
      'input[name="selection"]:checked'
    );
    expect(ok.callback(undefined, buttonWith([]))).toEqual([]);
  });

  it('resolves the selection, or null when closed', async () => {
    promptMock.mockResolvedValueOnce(['a1']).mockResolvedValueOnce(null);
    const config = { title: '', hint: '', okLabel: '', options };

    expect(await promptChecklistDialog(config)).toEqual(['a1']);
    expect(await promptChecklistDialog(config)).toBeNull();
  });
});
