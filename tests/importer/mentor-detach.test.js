// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import { detachMentorBonusAndChoices } from '@importer/mappers/mentors.js';

/**
 * @param {string} body
 * @returns {Element}
 */
function mentor(body) {
  return new DOMParser().parseFromString(
    `<mentor><name>Test Mentor</name>${body}</mentor>`,
    'application/xml'
  ).documentElement;
}

describe('detachMentorBonusAndChoices', () => {
  it('returns empty lists for a mentor without bonus and choices', () => {
    const el = mentor('');
    expect(detachMentorBonusAndChoices(el)).toEqual({ bonus: [], choices: [] });
    expect(el.children).toHaveLength(1);
  });

  it('parses and removes bonus and choices', () => {
    const el = mentor(
      '<bonus><damageresistance>1</damageresistance></bonus>' +
        '<choices><choice set="2"><name> Test Choice </name>' +
        '<bonus><selecttext/></bonus></choice></choices>'
    );
    expect(detachMentorBonusAndChoices(el)).toEqual({
      bonus: [{ kind: 'damageresistance', value: 1 }],
      choices: [
        { set: '2', name: 'Test Choice', bonus: [{ kind: 'selecttext' }] },
      ],
    });
    expect([...el.children].map((c) => c.tagName)).toEqual(['name']);
  });

  it('defaults a choice without set, name and bonus', () => {
    const el = mentor('<choices><choice/></choices>');
    expect(detachMentorBonusAndChoices(el).choices).toEqual([
      { set: '1', name: '', bonus: [] },
    ]);
  });
});
