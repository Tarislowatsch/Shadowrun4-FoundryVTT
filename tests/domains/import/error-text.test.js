import { describe, it, expect } from 'vitest';
import { errorText } from '@domains/import/error-text.js';

describe('errorText', () => {
  it.each([
    [new Error('kaputt'), 'kaputt'],
    [{ message: 'abgelehnt' }, 'abgelehnt'],
    [{ message: 5 }, '[object Object]'],
    ['nur Text', 'nur Text'],
    [undefined, 'undefined'],
  ])('describes %j as %j', (err, text) => {
    expect(errorText(err)).toBe(text);
  });
});
