import { describe, it, expect } from 'vitest';
import { withoutCurrentEdge } from '@domains/import/sheet-stats.js';

describe('withoutCurrentEdge', () => {
  it('drops the current Edge and leaves the input alone', () => {
    const stats = { EDGE: 3, CURRENTEDGE: 1, BODY: 4 };

    expect(withoutCurrentEdge(stats)).toEqual({ EDGE: 3, BODY: 4 });
    expect(stats.CURRENTEDGE).toBe(1);
  });

  it('keeps missing stats missing', () => {
    expect(withoutCurrentEdge(undefined)).toBeUndefined();
  });
});
