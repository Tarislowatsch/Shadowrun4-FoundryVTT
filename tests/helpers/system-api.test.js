import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { useSystemApi } from './system-api.js';

const original = { id: 'shadowrun4e', version: '9.9.9' };

beforeAll(() => {
  globalThis.game.system = original;
});

afterAll(() => {
  delete globalThis.game.system;
});

describe('useSystemApi', () => {
  useSystemApi();

  it('adds the API and keeps the other system fields', () => {
    expect(game.system.api.version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(game.system.version).toBe('9.9.9');
  });

  it('restores the previous system object after each test', () => {
    expect(game.system).not.toBe(original);
  });
});

describe('after useSystemApi', () => {
  it('sees the original system object again', () => {
    expect(game.system).toBe(original);
  });
});
