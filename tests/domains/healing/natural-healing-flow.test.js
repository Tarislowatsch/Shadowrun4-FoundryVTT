import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const openRestDialogMock = vi.fn();
const renderTemplateMock = vi.fn();
const settingsGetMock = vi.fn();
const warnMock = vi.fn();
const createMock = vi.fn();

vi.mock('@domains/healing/dialogs/rest-dialog.js', () => ({
  openRestDialog: (...args) => openRestDialogMock(...args),
}));

vi.mock('@utils/templates', () => ({
  TEMPLATES: { healing: { restSummary: 'summary.hbs' } },
  renderTemplate: (...args) => renderTemplateMock(...args),
}));

vi.mock('@utils/game/game.js', () => ({
  getGame: () => ({
    settings: { get: (...args) => settingsGetMock(...args) },
    i18n: {
      lang: 'en',
      localize: (key) => key,
      format: (key, data) => `${key}:${JSON.stringify(data)}`,
    },
  }),
}));

const { rest, canRest } = await import(
  '@domains/healing/flow/natural-healing-flow.js'
);

/**
 * @param {{ stun?: number, physical?: number }} [damage]
 * @returns {any}
 */
function makeActor({ stun = 4, physical = 0 } = {}) {
  return {
    name: 'Runner',
    type: 'character',
    system: {
      conditionMonitor: {
        stun: { value: stun, max: 10 },
        physical: { value: physical, max: 10 },
      },
    },
    dealMonitorDamage: vi.fn(),
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  settingsGetMock.mockReturnValue(false);
  renderTemplateMock.mockResolvedValue('<div>summary</div>');
  globalThis.ui = { notifications: { warn: warnMock } };
  globalThis.ChatMessage = {
    create: createMock,
    getSpeaker: vi.fn(() => ({ alias: 'Runner' })),
  };
});

afterEach(() => {
  delete globalThis.ui;
  delete globalThis.ChatMessage;
});

describe('canRest', () => {
  it('is true for a track with damage that rest can heal', () => {
    expect(canRest(makeActor({ stun: 2 }), 'stun')).toBe(true);
  });

  it('is false while rest cannot heal the track', () => {
    expect(canRest(makeActor({ stun: 2, physical: 3 }), 'physical')).toBe(
      false
    );
  });
});

describe('rest', () => {
  it('warns and rolls nothing when rest cannot heal the track', async () => {
    const actor = makeActor({ stun: 0 });

    await expect(rest(actor, 'stun')).resolves.toBeNull();
    expect(warnMock).toHaveBeenCalledWith(
      'sr4.healing.blocked.noDamage:{"name":"Runner"}'
    );
    expect(openRestDialogMock).not.toHaveBeenCalled();
  });

  it('passes the slower healing setting to the dialog', async () => {
    settingsGetMock.mockReturnValue(true);
    const actor = makeActor();

    await rest(actor, 'stun');

    expect(settingsGetMock).toHaveBeenCalledWith(
      'shadowrun4e',
      'slowerHealing'
    );
    expect(openRestDialogMock).toHaveBeenCalledWith(actor, 'stun', {
      slowerHealing: true,
    });
  });

  it('changes nothing when the dialog is closed', async () => {
    openRestDialogMock.mockResolvedValue(null);
    const actor = makeActor();

    await expect(rest(actor, 'stun')).resolves.toBeNull();
    expect(actor.dealMonitorDamage).not.toHaveBeenCalled();
    expect(createMock).not.toHaveBeenCalled();
  });

  it('heals one box per hit and reports the resting interval', async () => {
    openRestDialogMock.mockResolvedValue({ hits: 3 });
    const actor = makeActor();

    await expect(rest(actor, 'stun')).resolves.toEqual({
      track: 'stun',
      healed: 3,
      interval: 'hour',
    });
    expect(actor.dealMonitorDamage).toHaveBeenCalledWith('stun', -3);
    expect(renderTemplateMock).toHaveBeenCalledWith('summary.hbs', {
      title: 'sr4.healing.title: sr4.conditionMonitor.stun',
      lines: [
        'sr4.healing.summary.healed:{"boxes":3}',
        'sr4.healing.summary.restTime:{"time":"sr4.healing.interval.hour"}',
      ],
    });
    expect(createMock).toHaveBeenCalledWith({
      speaker: { alias: 'Runner' },
      content: '<div>summary</div>',
    });
  });

  it('heals no more than the damage on the track', async () => {
    openRestDialogMock.mockResolvedValue({ hits: 4 });
    const actor = makeActor({ stun: 0, physical: 2 });

    await expect(rest(actor, 'physical')).resolves.toEqual({
      track: 'physical',
      healed: 2,
      interval: 'day',
    });
    expect(actor.dealMonitorDamage).toHaveBeenCalledWith('physical', -2);
  });

  it('ignores glitches', async () => {
    openRestDialogMock.mockResolvedValue({ hits: 0, isGlitch: true });
    const actor = makeActor();

    await expect(rest(actor, 'stun')).resolves.toEqual({
      track: 'stun',
      healed: 0,
      interval: 'hour',
    });
    expect(actor.dealMonitorDamage).not.toHaveBeenCalled();
    expect(renderTemplateMock.mock.calls[0][1].lines).toHaveLength(2);
    expect(createMock).toHaveBeenCalled();
  });
});
