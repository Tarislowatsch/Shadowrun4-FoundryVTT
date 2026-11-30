import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

/**
 * @param {string} template
 * @param {string} name
 * @returns {string[]}
 */
function selectBlocks(template, name) {
  const source = fs.readFileSync(
    path.resolve('src/templates', template),
    'utf8'
  );
  const pattern = new RegExp(
    `<select[^>]*name="${name.replaceAll('.', '\\.')}"[^>]*>([\\s\\S]*?)</select>`,
    'g'
  );
  return [...source.matchAll(pattern)].map((match) => match[1]);
}

describe('selects of fields that default to an empty value', () => {
  it.each([
    ['sheets/items/rangedweapon.sheet.hbs', 'system.damageType'],
    ['sheets/items/rangedweapon.sheet.hbs', 'system.mode'],
    ['sheets/items/meleeweapon.sheet.hbs', 'system.damageType'],
    ['sheets/items/spell.sheet.hbs', 'system.element'],
    ['sheets/characters/tabs/matrix.tab.hbs', 'system.technomancy.stream'],
  ])('%s offers an empty option for %s', (template, name) => {
    const blocks = selectBlocks(template, name);

    expect(blocks).not.toHaveLength(0);
    for (const block of blocks) expect(block).toMatch(/<option value=""/);
  });
});

describe('attack skill selects', () => {
  it.each([
    ['sheets/items/rangedweapon.sheet.hbs'],
    ['sheets/items/meleeweapon.sheet.hbs'],
  ])('%s relies on NONE instead of an empty option', (template) => {
    const blocks = selectBlocks(template, 'system.attackSkill');

    expect(blocks).toHaveLength(1);
    expect(blocks[0]).not.toMatch(/<option value=""/);
  });
});
