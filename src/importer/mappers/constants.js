/** @type {Readonly<Record<string, string>>} */
export const dt = Object.freeze({
  PHYSICAL: 'PHYSICAL',
  STUN: 'STUN',
  ELECTRICITY: 'ELECTRICITY',
  FIRE: 'FIRE',
  LASER: 'LASER',
  ACID: 'ACID',
  ICE: 'ICE',
});

/** @type {ReadonlyArray<[xmlCategory: string, category: string]>} */
const WEAPON_CATEGORIES = [
  ['Blades', 'BLADES'],
  ['Clubs', 'CLUBS'],
  ['Exotic Melee Weapons', 'EXOTIC_MELEE_WEAPONS'],
  ['Exotic Ranged Weapons', 'EXOTIC_RANGED_WEAPONS'],
  ['Unarmed', 'UNARMED'],
  ['Bows', 'BOWS'],
  ['Crossbows', 'CROSSBOWS'],
  ['Throwing Weapons', 'THROWING_WEAPONS'],
  ['Tasers', 'TASERS'],
  ['Holdouts', 'HOLDOUTS'],
  ['Light Pistols', 'LIGHT_PISTOLS'],
  ['Heavy Pistols', 'HEAVY_PISTOLS'],
  ['Machine Pistols', 'MACHINE_PISTOLS'],
  ['Submachine Guns', 'SUBMACHINE_GUNS'],
  ['Assault Rifles', 'ASSAULT_RIFLES'],
  ['Battle Rifles', 'BATTLE_RIFLES'],
  ['Sports Rifles', 'SPORTS_RIFLES'],
  ['Sniper Rifles', 'SNIPER_RIFLES'],
  ['Shotguns', 'SHOTGUNS'],
  ['Special Weapons', 'SPECIAL_WEAPONS'],
  ['Light Machine Guns', 'LIGHT_MACHINE_GUNS'],
  ['Medium Machine Guns', 'MEDIUM_MACHINE_GUNS'],
  ['Heavy Machine Guns', 'HEAVY_MACHINE_GUNS'],
  ['Assault Cannons', 'ASSAULT_CANNONS'],
  ['Flamethrowers', 'FLAMETHROWERS'],
  ['Laser Weapons', 'LASER_WEAPONS'],
  ['Grenade Launchers', 'GRENADE_LAUNCHERS'],
  ['Mortar Launchers', 'MORTAR_LAUNCHERS'],
  ['Missile Launchers', 'MISSILE_LAUNCHERS'],
  ['Vehicle Weapons', 'VEHICLE_WEAPONS'],
  ['Gear', 'GEAR'],
  ['Underbarrel Weapons', 'UNDERBARREL_WEAPONS'],
  ['Cyberware', 'CYBERWARE'],
];

/**
 * @type {Record<string, string>}
 */
export const XML_CATEGORY_TO_ENUM = Object.fromEntries(
  WEAPON_CATEGORIES.map(([xml, category]) => [xml, category])
);

/**
 * @type {Record<string, string>}
 */
export const CATEGORY_TO_DAMAGETYPE = {
  'Laser Weapons': dt.LASER,
  Flamethrowers: dt.FIRE,
};

/**
 * @type {Record<string, string>}
 */
export const ATTRIBUTE_ABBR_TO_KEY = {
  BOD: 'BODY',
  AGI: 'AGILITY',
  REA: 'REACTION',
  STR: 'STRENGTH',
  WIL: 'WILLPOWER',
  LOG: 'LOGIC',
  INT: 'INTUITION',
  CHA: 'CHARISMA',
  EDG: 'EDGE',
  ESS: 'ESSENCE',
  MAG: 'MAGIC',
  RES: 'RESONANCE',
  KON: 'BODY',
  GES: 'AGILITY',
};

/** @type {Array<[string, string]>} [xmlPrefix, attrKey] */
export const ATTRIBUTE_MAP = [
  ['bod', 'BODY'],
  ['agi', 'AGILITY'],
  ['rea', 'REACTION'],
  ['str', 'STRENGTH'],
  ['cha', 'CHARISMA'],
  ['int', 'INTUITION'],
  ['log', 'LOGIC'],
  ['wil', 'WILLPOWER'],
  ['ini', 'INITIATIVE'],
  ['edg', 'EDGE'],
  ['mag', 'MAGIC'],
  ['res', 'RESONANCE'],
  ['ess', 'ESSENCE'],
];

/** @type {Set<string>} */
export const FORCE_SPIRIT_CATEGORIES = new Set([
  'Spirits',
  'Toxic Spirits',
  'Insect Spirits',
  'Shadow Spirits',
  'Primordial Spirits',
  'Fey',
  'Ghosts and Haunts',
  'Harbingers',
  'Shedim',
  'Imps',
]);

/** @type {Set<string>} */
export const FORCE_SPRITE_CATEGORIES = new Set([
  'Sprites',
  'Entropic Sprites',
  'Technocritters',
  'Protosapients',
  'A.I.s',
]);

/** @type {Set<string>} */
export const FIXED_CRITTER_CATEGORIES = new Set([
  'Mundane Critters',
  'Paranormal Critters',
  'Dracoforms',
  'Infected',
  'Mutant Critters',
  'Toxic Critters',
]);

/** @type {Set<string>} */
export const ALL_CRITTER_CATEGORIES = new Set([
  ...FORCE_SPIRIT_CATEGORIES,
  ...FORCE_SPRITE_CATEGORIES,
  ...FIXED_CRITTER_CATEGORIES,
]);

/**
 * @param {string} category
 * @returns {'npc'|'spirit'|'sprite'}
 */
export function critterActorType(category) {
  if (FORCE_SPIRIT_CATEGORIES.has(category)) return 'spirit';
  if (FORCE_SPRITE_CATEGORIES.has(category)) return 'sprite';
  return 'npc';
}
