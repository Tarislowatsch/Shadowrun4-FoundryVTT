import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

await vi.hoisted(async () => {
  const { installApplicationV2Stub } = await import(
    '../../helpers/application-v2.js'
  );
  installApplicationV2Stub();
});

const { NpcSkillsMenu } = await import('@sheets/settings/npc-skills-menu.js');

/**
 * @param {string} name
 * @param {string} [category]
 * @returns {object}
 */
function skillEntry(name, category) {
  return { type: 'Skill', name, system: category ? { category } : {} };
}

const getIndex = vi.fn();

/**
 * @param {object[]} index
 */
function installPack(index) {
  getIndex.mockResolvedValue(index);
  globalThis.game = {
    packs: { get: vi.fn(() => ({ getIndex })) },
    settings: { get: vi.fn(() => JSON.stringify(['pistols'])) },
  };
}

describe('NpcSkillsMenu context', () => {
  beforeEach(() => {
    installPack([
      skillEntry('Pistols', 'COMBAT'),
      skillEntry('Blades', 'COMBAT'),
      skillEntry('Test Lore', 'STREET'),
      skillEntry('Test Oddity'),
      { type: 'Skill', name: 'Test Bare' },
      { type: 'Spell', name: 'Test Spell', system: { category: 'COMBAT' } },
    ]);
  });

  it('reads the category index of the skill compendium and the saved skills', async () => {
    await new NpcSkillsMenu()._prepareContext();

    expect(game.packs.get).toHaveBeenCalledWith('shadowrun4e.skills');
    expect(getIndex).toHaveBeenCalledWith({ fields: ['system.category'] });
    expect(game.settings.get).toHaveBeenCalledWith(
      'shadowrun4e',
      'npcDefaultSkills'
    );
  });

  it('puts skills without a category into MISC', async () => {
    const { categories } = await new NpcSkillsMenu()._prepareContext();

    expect(
      categories.find(({ key }) => key === 'MISC').skills.map((s) => s.name)
    ).toEqual(['Test Bare', 'Test Oddity']);
  });

  afterEach(() => {
    delete globalThis.game;
  });

  it('groups compendium skills by their category key with its label', async () => {
    const { categories } = await new NpcSkillsMenu()._prepareContext();

    expect(categories.map(({ key, label }) => [key, label])).toEqual([
      ['COMBAT', 'sr4.skills.categories.combat'],
      ['MISC', 'sr4.skills.categories.misc'],
      ['STREET', 'sr4.skills.categories.street'],
    ]);
  });

  it('sorts the skills of a category and marks the saved ones', async () => {
    const { categories } = await new NpcSkillsMenu()._prepareContext();

    expect(categories[0].skills).toEqual([
      { id: 'blades', name: 'Blades', checked: false },
      { id: 'pistols', name: 'Pistols', checked: true },
    ]);
  });

  it('has no categories without the skill compendium', async () => {
    globalThis.game.packs.get = () => undefined;

    expect(await new NpcSkillsMenu()._prepareContext()).toEqual({
      categories: [],
    });
  });
});
