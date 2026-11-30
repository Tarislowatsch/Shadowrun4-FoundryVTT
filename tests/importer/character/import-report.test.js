import { describe, it, expect } from 'vitest';
import { ImportReport } from '@importer/character/import-report.js';

describe('ImportReport', () => {
  it('starts empty', () => {
    const report = new ImportReport();

    expect(report.size).toBe(0);
    expect(report.groups()).toEqual([]);
  });

  it('counts every added problem', () => {
    const report = new ImportReport();
    report.add('invalidItem', 'Testwaffe');
    report.add('linkedActorFailed', 'Testdrohne', 'locked');

    expect(report.size).toBe(2);
  });

  it('groups problems by kind in a fixed order, keeping import order within a group', () => {
    const report = new ImportReport();
    report.add('linkedStepFailed', '', 'offline');
    report.add('invalidItem', 'Testwaffe');
    report.add('linkFailed', '', 'no ammo');
    report.add('invalidItem', 'Testjacke');
    report.add('ownershipFailed', 'Testgeist', 'denied');
    report.add('linkedActorFailed', 'Testdrohne', 'locked');

    expect(report.groups()).toEqual([
      {
        kind: 'invalidItem',
        entries: [
          { name: 'Testwaffe', message: '' },
          { name: 'Testjacke', message: '' },
        ],
      },
      { kind: 'linkFailed', entries: [{ name: '', message: 'no ammo' }] },
      {
        kind: 'linkedActorFailed',
        entries: [{ name: 'Testdrohne', message: 'locked' }],
      },
      {
        kind: 'ownershipFailed',
        entries: [{ name: 'Testgeist', message: 'denied' }],
      },
      {
        kind: 'linkedStepFailed',
        entries: [{ name: '', message: 'offline' }],
      },
    ]);
  });

  it('rejects an unknown kind', () => {
    const report = new ImportReport();

    expect(() => report.add('typo', 'Testwaffe')).toThrow(/typo/);
  });
});
