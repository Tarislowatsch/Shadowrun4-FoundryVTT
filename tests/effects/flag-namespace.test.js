import { describe, it, expect } from 'vitest';
import {
  LEGACY_FLAG_SCOPE,
  mergeLegacyFlags,
} from '../../src/effects/flag-namespace.js';
import { SYSTEM_ID } from '../../src/utils/game/system-id.js';

describe('mergeLegacyFlags', () => {
  it('carries legacy-only flags into the system scope', () => {
    const flags = { [LEGACY_FLAG_SCOPE]: { showOnToken: true } };

    expect(mergeLegacyFlags(flags)).toEqual({ showOnToken: true });
  });

  it('lets the system scope win over the legacy scope', () => {
    const flags = {
      [LEGACY_FLAG_SCOPE]: { showOnToken: true, isEffectTemplate: true },
      [SYSTEM_ID]: { showOnToken: false },
    };

    expect(mergeLegacyFlags(flags)).toEqual({
      showOnToken: false,
      isEffectTemplate: true,
    });
  });

  it('is idempotent, so a second pass cannot resurrect a legacy value', () => {
    const flags = {
      [LEGACY_FLAG_SCOPE]: { showOnToken: true },
      [SYSTEM_ID]: { showOnToken: false },
    };

    const once = mergeLegacyFlags(flags);
    const twice = mergeLegacyFlags({ ...flags, [SYSTEM_ID]: once });

    expect(twice).toEqual(once);
  });

  it.each([[undefined], [{}], [{ core: { statusId: 'dead' } }]])(
    'yields an empty object for %j',
    (flags) => {
      expect(mergeLegacyFlags(flags)).toEqual({});
    }
  );

  it('ignores scopes it does not own', () => {
    const flags = {
      [LEGACY_FLAG_SCOPE]: { showOnToken: true },
      core: { statusId: 'dead' },
    };

    expect(mergeLegacyFlags(flags)).toEqual({ showOnToken: true });
  });
});
