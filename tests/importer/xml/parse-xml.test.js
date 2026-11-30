import { describe, it, expect, afterEach, vi } from 'vitest';
import { elementToRecord, parseXmlDocument } from '@importer/xml/parse-xml.js';
import { node } from '../../helpers/xml-node.js';

describe('elementToRecord', () => {
  it('reads leaf children as strings', () => {
    const el = node('weapon', [
      node('name', 'Ares Predator'),
      node('ap', '-1'),
    ]);
    expect(elementToRecord(el)).toEqual({ name: 'Ares Predator', ap: '-1' });
  });

  it('reads repeated same-tag children as an array', () => {
    const el = node('skill', [
      node('specs', [node('spec', 'Pistols'), node('spec', 'Rifles')]),
    ]);
    expect(elementToRecord(el)).toEqual({ specs: ['Pistols', 'Rifles'] });
  });

  it('reads a single-child block as a nested object, not an array', () => {
    const el = node('gear', [
      node('name', 'Ammo: APDS'),
      node('weaponbonus', [node('ap', '-4')]),
    ]);
    expect(elementToRecord(el)).toEqual({
      name: 'Ammo: APDS',
      weaponbonus: { ap: '-4' },
    });
  });

  it('reads a multi-child block with distinct tags as a nested object', () => {
    const el = node('gear', [
      node('weaponbonus', [
        node('ap', '2'),
        node('damage', '-1'),
        node('damagetype', 'S'),
      ]),
    ]);
    expect(elementToRecord(el)).toEqual({
      weaponbonus: { ap: '2', damage: '-1', damagetype: 'S' },
    });
  });

  it('keeps XML attributes on leaf children as #text objects', () => {
    const el = node('critter', [
      node('skills', [
        node('skill', 'Assensing', { rating: 'F' }),
        node('skill', 'Unarmed Combat', { rating: 'F', spec: 'Grapple' }),
      ]),
    ]);
    expect(elementToRecord(el)).toEqual({
      skills: [
        { '#text': 'Assensing', rating: 'F' },
        { '#text': 'Unarmed Combat', rating: 'F', spec: 'Grapple' },
      ],
    });
  });

  it('accumulates repeated tags among mixed siblings into arrays', () => {
    const el = node('critter', [
      node('skills', [
        node('skill', 'Assensing'),
        node('skill', 'Dodge'),
        node('group', 'Influence'),
      ]),
    ]);
    expect(elementToRecord(el)).toEqual({
      skills: { skill: ['Assensing', 'Dodge'], group: 'Influence' },
    });
  });

  it('appends further repeated tags to an existing array', () => {
    const el = node('critter', [
      node('skills', [
        node('skill', 'Assensing'),
        node('skill', 'Dodge'),
        node('skill', 'Perception'),
        node('group', 'Influence'),
      ]),
    ]);
    expect(elementToRecord(el)).toEqual({
      skills: {
        skill: ['Assensing', 'Dodge', 'Perception'],
        group: 'Influence',
      },
    });
  });
});

describe('parseXmlDocument', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  /**
   * @param {object | null} parserError
   * @returns {object}
   */
  function stubParser(parserError) {
    const doc = {
      querySelector: (selector) =>
        selector === 'parsererror' ? parserError : null,
    };
    vi.stubGlobal(
      'DOMParser',
      class {
        parseFromString(xml, type) {
          doc.args = [xml, type];
          return doc;
        }
      }
    );
    return doc;
  }

  it('returns the parsed XML document', () => {
    const doc = stubParser(null);
    expect(parseXmlDocument('<root/>')).toBe(doc);
    expect(doc.args).toEqual(['<root/>', 'application/xml']);
  });

  it('throws the trimmed parser error text', () => {
    stubParser({ textContent: '  Test parse error  ' });
    expect(() => parseXmlDocument('<root')).toThrow(/^Test parse error$/);
  });

  it.each([[''], [null]])(
    'falls back to a generic message for parser error text %j',
    (textContent) => {
      stubParser({ textContent });
      expect(() => parseXmlDocument('<root')).toThrow('Invalid XML document.');
    }
  );
});
