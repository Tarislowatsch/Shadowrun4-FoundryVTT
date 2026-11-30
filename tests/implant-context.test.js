import { describe, it, expect } from 'vitest';
import { buildImplantContext } from '../src/sheets/characters/implant-context.js';

function makeImplant(id, overrides = {}) {
  return {
    _id: id,
    name: `Implant ${id}`,
    type: 'Implant',
    system: {
      type: 'CYBERWARE',
      grade: 'STANDARD',
      installedModIds: [],
      ...overrides,
    },
  };
}

describe('buildImplantContext', () => {
  it('groups implants by type and drops empty groups', () => {
    const implants = [makeImplant('i1', { type: 'CYBERWARE' })];
    const ctx = buildImplantContext(implants, {
      derivedStats: {},
      sheetStats: {},
    });
    expect(ctx.implantsByType).toHaveLength(1);
    expect(ctx.implantsByType[0].items).toHaveLength(1);
  });

  it('sets displayType/displayGrade on each implant', () => {
    const implants = [makeImplant('i1', { type: 'CYBERWARE', grade: 'ALPHA' })];
    buildImplantContext(implants, { derivedStats: {}, sheetStats: {} });
    expect(implants[0].displayType).toBe('sr4.implant.type.cyberware');
    expect(implants[0].displayGrade).toBe('sr4.implant.grade.alpha');
  });

  it('computes essence loss when bio dominates', () => {
    const sys = {
      derivedStats: { essenceLossCyber: 1, essenceLossBio: 2 },
      sheetStats: { ESSENCE: 6 },
    };
    const ctx = buildImplantContext([], sys);
    expect(ctx.essenceLoss).toBe('2.50');
    expect(ctx.essenceHalvedLabel).toBe('cyber');
    expect(ctx.essenceHalved).toBe('0.50');
    expect(ctx.currentEssence).toBe('3.50');
  });

  it('computes essence loss when cyber dominates', () => {
    const sys = {
      derivedStats: { essenceLossCyber: 3, essenceLossBio: 1 },
      sheetStats: { ESSENCE: 6 },
    };
    const ctx = buildImplantContext([], sys);
    expect(ctx.essenceLoss).toBe('3.50');
    expect(ctx.essenceHalvedLabel).toBe('bio');
    expect(ctx.essenceHalved).toBe('0.50');
  });

  it('defaults ESSENCE to 6 when sheetStats is missing it', () => {
    const sys = { derivedStats: {}, sheetStats: {} };
    const ctx = buildImplantContext([], sys);
    expect(ctx.currentEssence).toBe('6.00');
  });

  it('applies biocompatibility to the affected item essenceActualEffective', () => {
    const implants = [
      makeImplant('i1', { type: 'CYBERWARE', essenceActual: 2 }),
      makeImplant('i2', { type: 'GENEWARE', essenceActual: 1 }),
    ];
    buildImplantContext(implants, {
      derivedStats: {},
      sheetStats: {},
      biocompatibility: 'CYBERWARE',
    });
    expect(implants[0].essenceActualEffective).toBe('1.80');
    expect(implants[1].essenceActualEffective).toBe('1.00');
  });

  it('doubles cyberware essenceActualEffective for sensitive system', () => {
    const implants = [
      makeImplant('i1', { type: 'CYBERWARE', essenceActual: 2 }),
    ];
    buildImplantContext(implants, {
      derivedStats: {},
      sheetStats: {},
      sensitiveSystem: true,
    });
    expect(implants[0].essenceActualEffective).toBe('4.00');
  });

  describe('installed options', () => {
    const sys = { derivedStats: {}, sheetStats: {} };
    const ids = (list) => list.map((i) => i._id ?? i.id);

    it('lists options inside their parent instead of the top level', () => {
      const implants = [
        makeImplant('eyes', { installedModIds: ['optic', 'missing'] }),
        makeImplant('optic'),
        makeImplant('ears'),
      ];
      const ctx = buildImplantContext(implants, sys);

      expect(ids(ctx.implantsByType[0].items)).toEqual(['eyes', 'ears']);
      expect(ids(implants[0].installedMods)).toEqual(['optic']);
      expect(implants[0].installedMods[0].name).toBe('Implant optic');
    });

    it('offers only free implants that have no options of their own', () => {
      const implants = [
        makeImplant('eyes', { installedModIds: ['optic'] }),
        makeImplant('optic'),
        makeImplant('arm', { installedModIds: [] }),
        makeImplant('ears'),
        makeImplant('legs', { installedModIds: ['plating'] }),
        makeImplant('plating'),
      ];
      buildImplantContext(implants, sys);

      expect(ids(implants[0].availableMods)).toEqual(['arm', 'ears']);
      expect(ids(implants[3].availableMods)).toEqual(['arm']);
      expect(implants[1].availableMods).toEqual([]);
    });

    it('offers only implants of the same kind', () => {
      const implants = [
        makeImplant('eyes'),
        makeImplant('optic'),
        makeImplant('tone', { type: 'BIOWARE' }),
      ];
      buildImplantContext(implants, sys);

      expect(ids(implants[0].availableMods)).toEqual(['optic']);
      expect(implants[2].availableMods).toEqual([]);
    });

    it('offers implants again whose only option was deleted', () => {
      const implants = [
        makeImplant('eyes'),
        makeImplant('arm', { installedModIds: ['gone'] }),
      ];
      buildImplantContext(implants, sys);

      expect(ids(implants[0].availableMods)).toEqual(['arm']);
    });
  });

  it('leaves essenceActualEffective unchanged without modifiers', () => {
    const implants = [
      makeImplant('i1', { type: 'CYBERWARE', essenceActual: 0.3 }),
    ];
    buildImplantContext(implants, { derivedStats: {}, sheetStats: {} });
    expect(implants[0].essenceActualEffective).toBe('0.30');
  });
});
