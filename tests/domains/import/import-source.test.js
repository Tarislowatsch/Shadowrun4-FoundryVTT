import { describe, it, expect } from 'vitest';
import { importId, readImportId } from '@domains/import/import-source.js';
import { ImportValidationError } from '@domains/import/import-validation-error.js';

describe('importId', () => {
  it.each([
    [{ key: 'guid-1' }, 'guid-1'],
    [{ key: ' guid-1 ' }, 'guid-1'],
    [{ key: 12345 }, '12345'],
    [{ key: 0 }, '0'],
    [{ key: '' }, ''],
    [{ key: null }, ''],
    [{}, ''],
    [null, ''],
    ['text', ''],
    [['guid-1'], ''],
  ])('importId(%j, "key") -> %j', (entry, expected) => {
    expect(importId(entry, 'key')).toBe(expected);
  });

  it('reads the field it is given', () => {
    expect(importId({ key: 'a', ref: ' b ' }, 'ref')).toBe('b');
  });

  it.each([
    [{ id: 1 }, 'object'],
    [['a'], 'object'],
    [true, 'boolean'],
    [Number.NaN, 'number'],
    [Infinity, 'number'],
  ])('rejects %j', (value, type) => {
    expect(() => importId({ name: 'Testweste', key: value }, 'key')).toThrow(
      new ImportValidationError(
        'Testweste',
        `key must be a string or number, got ${type}`
      )
    );
    expect(readImportId({ key: value }, 'key')).toBeNull();
  });

  it('names the entry as it is told to', () => {
    expect(() =>
      importId({ name: ' Testweste ', ref: {} }, 'ref', 'Testweste')
    ).toThrow(
      new ImportValidationError(
        'Testweste',
        'ref must be a string or number, got object'
      )
    );
  });
});

describe('readImportId', () => {
  it.each([
    [{ key: ' guid-1 ' }, 'guid-1'],
    [{ key: 7 }, '7'],
    [{}, ''],
    [null, ''],
  ])('readImportId(%j, "key") -> %j', (entry, expected) => {
    expect(readImportId(entry, 'key')).toBe(expected);
  });
});
