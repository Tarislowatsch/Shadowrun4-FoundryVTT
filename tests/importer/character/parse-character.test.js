// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import { extractCharacter } from '@importer/character/parse-character.js';

/**
 * @param {string} body
 * @returns {import('@importer/character/parse-character.js').ParsedCharacter}
 */
const parse = (body) =>
  extractCharacter(`<?xml version="1.0"?><character>${body}</character>`);

const SAMPLE = `
  <alias>Razor</alias>
  <name>Test Runner</name>
  <nuyen>5000</nuyen>
  <metatype>Human</metatype>
  <attributes>
    <attribute><name> BOD </name><base> 3 </base><total>4</total><min> 1 </min><max> 6 </max><aug> 9 </aug></attribute>
    <attribute><name>AGI</name><total> 5 </total></attribute>
  </attributes>
  <weapons>
    <weapon><name>Unarmed</name></weapon>
    <weapon>
      <name>Test Pistol</name>
      <clips><clip><id> ammo-guid-1 </id><count> 15 </count></clip></clips>
      <mods><weaponmod><name>Test Smartgun</name></weaponmod></mods>
      <accessories><accessory><name>Test Silencer</name></accessory></accessories>
    </weapon>
  </weapons>
  <gears>
    <gear><name>Test Commlink</name><children><gear><name>Test Module</name><children><gear><name>Test Submodule</name></gear></children></gear></children></gear>
  </gears>
  <mentorspirits>
    <mentorspirit><name>Test Mentor</name><bonus><damageresistance>2</damageresistance></bonus></mentorspirit>
  </mentorspirits>
  <skills><skill><name>Pistols</name><rating>4</rating></skill></skills>
  <contacts><contact><name>Test Fixer</name><connection>3</connection></contact></contacts>
  <spirits><spirit><name>Test Spirit</name><type>spirit</type></spirit></spirits>
  <vehicles><vehicle><name>Test Bike</name><mods><mod><name>Test Nitro</name></mod></mods></vehicle></vehicles>
`;

describe('extractCharacter', () => {
  it('throws on malformed XML', () => {
    expect(() => extractCharacter('<character><name>')).toThrow();
  });

  it('throws when there is no <character> element', () => {
    expect(() => extractCharacter('<chummer/>')).toThrow(/No <character>/);
  });

  it('finds the character element below a wrapper', () => {
    const { character } = extractCharacter(
      '<chummer><character><alias>Test</alias></character></chummer>'
    );
    expect(character.alias).toBe('Test');
  });

  it('reads trimmed leaf fields off the character element', () => {
    const { character } = parse(SAMPLE);
    expect(character).toMatchObject({
      alias: 'Razor',
      name: 'Test Runner',
      nuyen: '5000',
      metatype: 'Human',
    });
    expect(character).not.toHaveProperty('weapons');
    expect(parse('<alias>  Test  </alias>').character.alias).toBe('Test');
  });

  it('parses attributes (base preferred, total fallback) and limits', () => {
    const { character } = parse(SAMPLE);
    expect(character.attributes).toEqual({ BOD: '3', AGI: '5' });
    expect(character.attributeLimits).toEqual({
      BOD: { min: '1', max: '6', aug: '9' },
    });
  });

  it('defaults missing attribute values and limits to 0', () => {
    const { character } = parse(
      '<attributes>' +
        '<attribute><name>STR</name><max>6</max></attribute>' +
        '<attribute><name>LOG</name><min>2</min></attribute>' +
        '<attribute><name>WIL</name><aug>8</aug></attribute>' +
        '<attribute><base>3</base><min>1</min></attribute>' +
        '</attributes>'
    );
    expect(character.attributes).toEqual({ STR: '0', LOG: '0', WIL: '0' });
    expect(character.attributeLimits).toEqual({
      STR: { min: '0', max: '6', aug: '0' },
      LOG: { min: '2', max: '0', aug: '0' },
      WIL: { min: '0', max: '0', aug: '8' },
    });
  });

  it('returns empty collections for a bare character', () => {
    expect(parse('')).toEqual({
      character: { attributes: {}, attributeLimits: {}, contacts: [] },
      items: {},
      skills: [],
      spirits: [],
      vehicles: [],
    });
  });

  it('flattens nested <children> gear into items.gear', () => {
    const { items } = parse(SAMPLE);
    expect(items.gear.map((g) => g.name)).toEqual([
      'Test Commlink',
      'Test Module',
      'Test Submodule',
    ]);
  });

  it('flattens nested cyberware options into child records', () => {
    const option = (name, children = '') =>
      `<cyberware><name>${name}</name><guid>g-${name}</guid><children>${children}</children></cyberware>`;
    const { items } = parse(
      `<cyberwares>${option(
        'Test Eyes',
        option('Test Option') +
          option('Test Enhancement', option('Test Nested Option'))
      )}</cyberwares>`
    );
    expect(items.cyberware[0]._children.map((c) => [c.name, c.guid])).toEqual([
      ['Test Option', 'g-Test Option'],
      ['Test Enhancement', 'g-Test Enhancement'],
      ['Test Nested Option', 'g-Test Nested Option'],
    ]);
  });

  it('keeps the English name of nested cyberware options', () => {
    const { items } = parse(
      '<cyberwares><cyberware><name>Testaugen</name><children>' +
        '<cyberware><name> Testsicht </name><name_english> Test Vision </name_english></cyberware>' +
        '</children></cyberware></cyberwares>'
    );
    expect(items.cyberware[0]._children).toEqual([
      expect.objectContaining({
        name: 'Testsicht',
        name_english: 'Test Vision',
      }),
    ]);
  });

  it('leaves cyberware without options unmarked', () => {
    const { items } = parse(
      '<cyberwares><cyberware><name>Test Arm</name></cyberware></cyberwares>'
    );
    expect(items.cyberware[0]).not.toHaveProperty('_children');
  });

  it('reads armor mods as separate records', () => {
    const { items } = parse(
      '<armors><armor><name>Test Coat</name><b>6</b><i>4</i><armormods>' +
        '<armormod><name>Test Lining</name><b>1</b><i>2</i><guid>g-lining</guid></armormod>' +
        '<armormod><name>Test Padding</name><b>0</b><i>1</i><guid>g-padding</guid></armormod>' +
        '</armormods></armor><armor><name>Test Vest</name></armor></armors>'
    );
    expect(items.armor[0]._armorMods).toEqual([
      expect.objectContaining({
        name: 'Test Lining',
        b: '1',
        i: '2',
        guid: 'g-lining',
      }),
      expect.objectContaining({
        name: 'Test Padding',
        b: '0',
        i: '1',
        guid: 'g-padding',
      }),
    ]);
    expect(items.armor[1]).not.toHaveProperty('_armorMods');
  });

  it('attaches mods to the correct weapon record', () => {
    const { items } = parse(SAMPLE);
    expect(items.weapon).toHaveLength(2);

    expect(items.weapon[0].name).toBe('Unarmed');
    expect(items.weapon[0]).not.toHaveProperty('_weaponMods');

    expect(items.weapon[1].name).toBe('Test Pistol');
    expect(items.weapon[1]).not.toHaveProperty('_clips');
    expect(items.weapon[1]._weaponMods.map((m) => m.name)).toEqual([
      'Test Smartgun',
      'Test Silencer',
    ]);
  });

  it('reads the remaining item collections from their containers', () => {
    const { items } = parse(
      '<armors><armor><name>Test Vest</name></armor></armors>' +
        '<spells><spell><name>Test Bolt</name></spell></spells>' +
        '<qualities><quality><name>Test Quality</name></quality></qualities>' +
        '<powers><power><name>Test Power</name></power></powers>' +
        '<biowares><bioware><name>Test Gland</name></bioware></biowares>' +
        '<techprograms><program><name>Test Program</name></program></techprograms>'
    );
    expect(
      Object.fromEntries(
        Object.entries(items).map(([k, v]) => [k, v.map((r) => r.name)])
      )
    ).toEqual({
      armor: ['Test Vest'],
      spell: ['Test Bolt'],
      quality: ['Test Quality'],
      power: ['Test Power'],
      bioware: ['Test Gland'],
      program: ['Test Program'],
    });
  });

  it('detaches mentor bonus into _bonus/_choices', () => {
    const { items } = parse(SAMPLE);
    expect(items.mentorspirit).toHaveLength(1);
    expect(items.mentorspirit[0].name).toBe('Test Mentor');
    expect(items.mentorspirit[0]).not.toHaveProperty('bonus');
    expect(items.mentorspirit[0]._bonus).toEqual([
      { kind: 'damageresistance', value: 2 },
    ]);
    expect(items.mentorspirit[0]._choices).toEqual([]);
  });

  it('parses skills, contacts, spirits and vehicle mods', () => {
    const { character, skills, spirits, vehicles } = parse(SAMPLE);
    expect(skills.map((s) => s.name)).toEqual(['Pistols']);
    expect(character.contacts.map((c) => c.name)).toEqual(['Test Fixer']);
    expect(spirits.map((s) => s.name)).toEqual(['Test Spirit']);
    expect(vehicles).toHaveLength(1);
    expect(vehicles[0]._mods.map((m) => m.name)).toEqual(['Test Nitro']);
  });

  it('gives vehicles without mods an empty mod list', () => {
    const { vehicles } = parse(
      '<vehicles><vehicle><name>Test Car</name></vehicle></vehicles>'
    );
    expect(vehicles[0]._mods).toEqual([]);
  });
});
