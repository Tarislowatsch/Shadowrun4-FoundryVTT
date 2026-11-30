// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import { extractRecords } from '@importer/xml/parse-xml.js';

/**
 * @param {string} body
 * @returns {string}
 */
const xml = (body) => `<?xml version="1.0"?><chummer>${body}</chummer>`;

describe('extractRecords', () => {
  it('throws on malformed XML', () => {
    expect(() => extractRecords('<chummer><weapons>')).toThrow();
  });

  it('returns an empty result when no known tag is present', () => {
    expect(extractRecords(xml('<unknowns><unknown/></unknowns>'))).toEqual({});
  });

  it('collects records of known tags from any container', () => {
    const result = extractRecords(
      xml(
        '<weapons><weapon><name>Test Pistol</name></weapon>' +
          '<weapon><name>Test Rifle</name></weapon></weapons>' +
          '<stuff><armor><name>Test Vest</name></armor></stuff>'
      )
    );
    expect(result).toEqual({
      weapon: [{ name: 'Test Pistol' }, { name: 'Test Rifle' }],
      armor: [{ name: 'Test Vest' }],
    });
  });

  it('ignores known tags that are not exactly two levels below the root', () => {
    const result = extractRecords(
      xml(
        '<weapon><name>Top Level</name></weapon>' +
          '<a><b><weapon><name>Too Deep</name></weapon></b></a>'
      )
    );
    expect(result).toEqual({});
  });

  it('splits metatypes from critters by category', () => {
    const result = extractRecords(
      xml(
        '<metatypes>' +
          '<metatype><name>Test Folk</name><category>Metahuman</category></metatype>' +
          '<metatype><name>Test Beast</name><category> Mundane Critters </category></metatype>' +
          '</metatypes>'
      )
    );
    expect(result.metatype).toEqual([
      { name: 'Test Folk', category: 'Metahuman' },
    ]);
    expect(result.critter).toEqual([
      { name: 'Test Beast', category: 'Mundane Critters' },
    ]);
  });

  it('omits the metatype key when only critters are present', () => {
    const result = extractRecords(
      xml(
        '<metatypes><metatype><name>Test Spirit</name><category>Spirits</category></metatype></metatypes>'
      )
    );
    expect(Object.keys(result)).toEqual(['critter']);
  });

  it('treats a metatype without category as a metatype', () => {
    const result = extractRecords(
      xml('<metatypes><metatype><name>Test Folk</name></metatype></metatypes>')
    );
    expect(result).toEqual({ metatype: [{ name: 'Test Folk' }] });
  });

  it('emits metavariants after their base with a parent link', () => {
    const result = extractRecords(
      xml(
        '<metatypes><metatype><name>Test Folk</name><category>Metahuman</category>' +
          '<metavariants><metavariant><name>Test Variant</name></metavariant>' +
          '<metavariant><name>Test Other Variant</name></metavariant></metavariants>' +
          '</metatype></metatypes>'
      )
    );
    const [base, variant, other] = result.metatype;
    expect(base).toEqual({ name: 'Test Folk', category: 'Metahuman' });
    expect(variant.name).toBe('Test Variant');
    expect(variant._parentRecord).toBe(base);
    expect(other.name).toBe('Test Other Variant');
    expect(other._parentRecord).toBe(base);
  });

  it('classifies metavariants by the category of their base', () => {
    const result = extractRecords(
      xml(
        '<metatypes><metatype><name>Test Beast</name><category>Mundane Critters</category>' +
          '<metavariants><metavariant><name>Test Cub</name><category>Metahuman</category></metavariant></metavariants>' +
          '</metatype></metatypes>'
      )
    );
    expect(result.metatype).toBeUndefined();
    expect(result.critter.map((r) => r.name)).toEqual([
      'Test Beast',
      'Test Cub',
    ]);
  });

  it('reads mentors only from the mentors container with bonus and choices', () => {
    const result = extractRecords(
      xml(
        '<mentors><mentor><name>Test Mentor</name>' +
          '<bonus><skill><name>Dodge</name><val>2</val></skill></bonus>' +
          '<choices><choice set="2"><name>Test Choice</name></choice></choices>' +
          '</mentor></mentors>' +
          '<others><mentor><name>Elsewhere</name></mentor></others>'
      )
    );
    expect(result.mentor).toHaveLength(1);
    const [mentor] = result.mentor;
    expect(mentor.name).toBe('Test Mentor');
    expect(mentor).not.toHaveProperty('bonus');
    expect(mentor).not.toHaveProperty('choices');
    expect(mentor._bonus).not.toHaveLength(0);
    expect(mentor._choices).toEqual([
      expect.objectContaining({ set: '2', name: 'Test Choice' }),
    ]);
  });

  it('omits the mentor key when the mentors container is empty', () => {
    expect(extractRecords(xml('<mentors/>'))).toEqual({});
  });
});
