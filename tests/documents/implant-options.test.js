import { describe, it, expect, vi } from 'vitest';
import {
  deleteInstalledImplantOptions,
  implantOptionIdsToDelete,
} from '../../src/documents/implant-options.js';
import { SYSTEM_ID } from '@utils/game/system-id.js';

const implant = (
  id,
  { installedModIds = [], essence = 0, imported = true } = {}
) => ({
  id,
  type: 'Implant',
  system: { installedModIds, essence },
  flags: imported ? { [SYSTEM_ID]: { importedBy: { key: `g-${id}` } } } : {},
});

describe('implantOptionIdsToDelete', () => {
  it('deletes the imported options of a deleted implant', () => {
    const deleted = [implant('eyes', { installedModIds: ['optic', 'zoom'] })];
    const remaining = [implant('optic'), implant('zoom'), implant('ears')];

    expect(implantOptionIdsToDelete(deleted, remaining)).toEqual([
      'optic',
      'zoom',
    ]);
  });

  it('frees options that cost essence of their own', () => {
    const deleted = [implant('arm', { installedModIds: ['plating', 'tone'] })];
    const remaining = [implant('plating'), implant('tone', { essence: 0.2 })];

    expect(implantOptionIdsToDelete(deleted, remaining)).toEqual(['plating']);
  });

  it('frees options that exist only in Foundry', () => {
    const deleted = [implant('eyes', { installedModIds: ['optic', 'custom'] })];
    const remaining = [
      implant('optic'),
      implant('custom', { imported: false }),
    ];

    expect(implantOptionIdsToDelete(deleted, remaining)).toEqual(['optic']);
  });

  it('frees options with other system flags but no import origin', () => {
    const deleted = [implant('eyes', { installedModIds: ['custom'] })];
    const custom = {
      ...implant('custom', { imported: false }),
      flags: { [SYSTEM_ID]: { hasCustomName: true } },
    };

    expect(implantOptionIdsToDelete(deleted, [custom])).toEqual([]);
  });

  it('never deletes installed items that are no implant', () => {
    const deleted = [implant('eyes', { installedModIds: ['sight'] })];
    const sight = { ...implant('sight'), type: 'Weapon Mod' };

    expect(implantOptionIdsToDelete(deleted, [sight])).toEqual([]);
  });

  it('follows options of deleted options only', () => {
    const deleted = [implant('arm', { installedModIds: ['hand', 'tone'] })];
    const remaining = [
      implant('hand', { installedModIds: ['blade'] }),
      implant('blade'),
      implant('tone', { essence: 0.2, installedModIds: ['booster'] }),
      implant('booster'),
    ];

    expect(implantOptionIdsToDelete(deleted, remaining)).toEqual([
      'hand',
      'blade',
    ]);
  });

  it('skips ids that are gone or no implant', () => {
    const deleted = [
      implant('eyes', { installedModIds: ['optic', 'gone', 'lining'] }),
    ];
    const remaining = [
      implant('optic'),
      { id: 'lining', type: 'Armor Mod', system: {} },
    ];

    expect(implantOptionIdsToDelete(deleted, remaining)).toEqual(['optic']);
  });

  it('ignores mods installed on other item types', () => {
    const deleted = [
      { id: 'coat', type: 'Armor', system: { installedModIds: ['lining'] } },
    ];
    const remaining = [{ id: 'lining', type: 'Armor Mod', system: {} }];

    expect(implantOptionIdsToDelete(deleted, remaining)).toEqual([]);
  });

  it('ignores items without installed mods', () => {
    const deleted = [{ id: 'gear', type: 'Gear', system: {} }];

    expect(implantOptionIdsToDelete(deleted, [implant('optic')])).toEqual([]);
  });

  it('lists an option claimed twice only once', () => {
    const deleted = [
      implant('eyes', { installedModIds: ['optic'] }),
      implant('ears', { installedModIds: ['optic'] }),
    ];
    const remaining = [implant('optic', { installedModIds: ['optic'] })];

    expect(implantOptionIdsToDelete(deleted, remaining)).toEqual(['optic']);
  });
});

describe('deleteInstalledImplantOptions', () => {
  const actorWith = (contents) => ({
    items: { contents },
    deleteEmbeddedDocuments: vi.fn(async () => []),
  });
  const eyes = () => implant('eyes', { installedModIds: ['optic'] });

  it('deletes the remaining options of deleted implants', async () => {
    const actor = actorWith([implant('optic'), implant('ears')]);

    await deleteInstalledImplantOptions(actor, [eyes()], {});

    expect(actor.deleteEmbeddedDocuments).toHaveBeenCalledWith('Item', [
      'optic',
    ]);
  });

  it('does not call delete when nothing is left to remove', async () => {
    const actor = actorWith([implant('ears')]);

    await deleteInstalledImplantOptions(actor, [eyes()], {});

    expect(actor.deleteEmbeddedDocuments).not.toHaveBeenCalled();
  });

  it('keeps all options when the deletion asks for it', async () => {
    const actor = actorWith([implant('optic')]);

    await deleteInstalledImplantOptions(actor, [eyes()], {
      keepImplantOptions: true,
    });

    expect(actor.deleteEmbeddedDocuments).not.toHaveBeenCalled();
  });
});
