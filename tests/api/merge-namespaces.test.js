import { describe, it, expect } from 'vitest';
import { mergeNamespaces } from '@api/merge-namespaces.js';

const a = () => 'a';
const b = () => 'b';

describe('mergeNamespaces', () => {
  it('joins namespaces of the same name and freezes them', () => {
    const merged = mergeNamespaces(
      { actors: Object.freeze({ a }), rolls: Object.freeze({ a }) },
      { actors: Object.freeze({ b }) }
    );
    expect(merged).toEqual({ actors: { a, b }, rolls: { a } });
    expect(Object.isFrozen(merged.actors)).toBe(true);
    expect(Object.isFrozen(merged.rolls)).toBe(true);
  });

  it('refuses an entry that two groups define', () => {
    expect(() =>
      mergeNamespaces({ actors: { a } }, { items: { b } }, { actors: { a: b } })
    ).toThrow('Duplicate API entry: actors.a');
  });
});
