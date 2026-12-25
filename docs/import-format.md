# Import format

Importer modules convert their source data into this format and pass it to `game.system.api.import.toItemData` or, for actors, `toActorData` (see [api.md](api.md)). Parsing and heuristics are the module's job. The system validates the data, fills in defaults and maps it onto its item and actor data models.

Version 1 covers the item types listed under [Common fields](#common-fields) and the actor types `character`, `spirit`, `sprite` and `vehicle` (see [Actors](#actors)). Other item and actor types will be added in later minor versions of the API.

## Common fields

| Field             | Type      | Required | Default | Description                                                                                                                                                                                                                    |
| ----------------- | --------- | -------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `formatVersion`   | `integer` | no       | `1`     | Format version the data was written for.                                                                                                                                                                                       |
| `itemType`        | `string`  | yes      |         | Selects the item type: `weapon`, `weaponMod`, `armor`, `armorMod`, `vehicleMod`, `ammo`, `gear`, `commlink`, `focus`, `fetish`, `program`, `implant`, `spell`, `power`, `quality`, `skill`, `mentor`, `metatype` or `critter`. |
| `name`            | `string`  | yes      |         | Item name. Must not be empty.                                                                                                                                                                                                  |
| `source.book`     | `string`  | no       | `''`    | Source book code, e.g. `SR4`.                                                                                                                                                                                                  |
| `source.page`     | `string`  | no       | `''`    | Page in the source book. `'0'` counts as no page.                                                                                                                                                                              |
| `source.sourceId` | `string`  | no       | `''`    | Catalog key from the extended Chummer export (`<collection>\|<item-tag>\|<category>\|<name>`). Leave it empty if the source has no such key. This is not the Chummer GUID.                                                     |

## `weapon`

| Field                  | Type                       | Required | Default      | Description                                                                                                            |
| ---------------------- | -------------------------- | -------- | ------------ | ---------------------------------------------------------------------------------------------------------------------- |
| `kind`                 | `'melee' \| 'ranged'`      | yes      |              | Melee or ranged weapon.                                                                                                |
| `category`             | `weaponCategories` or `''` | no       | `''`         | Weapon category.                                                                                                       |
| `attackSkill`          | `attackSkills` or `''`     | no       | `''`         | Skill used for the attack. If empty, the system derives it from `category`. Categories without a skill get `NONE`.     |
| `damage.value`         | `integer`                  | no       | `0`          | Damage value. For strength-based damage, this is the modifier added to STR/2.                                          |
| `damage.type`          | `damageTypes`              | no       | `'PHYSICAL'` | Damage type, including elements such as `ELECTRICITY` or `FIRE`.                                                       |
| `damage.strengthBased` | `boolean`                  | no       | `false`      | Damage is based on STR/2.                                                                                              |
| `ap`                   | `integer`                  | no       | `0`          | Armor penetration.                                                                                                     |
| `builtInMods`          | `Array<{ name, rating }>`  | no       | `[]`         | Mods that are part of the weapon and are not separate items. `name` is required. `rating` is an integer (default `0`). |
| `melee.reach`          | `integer`                  | no       | `0`          | Reach. Melee only.                                                                                                     |
| `ranged.mode`          | `shootingModes` or `''`    | no       | `''`         | Firing modes. Ranged only.                                                                                             |
| `ranged.rc`            | `integer`                  | no       | `0`          | Recoil compensation.                                                                                                   |
| `ranged.ammo.capacity` | `integer`                  | no       | `0`          | Ammo capacity. The weapon is imported fully loaded.                                                                    |
| `ranged.ammo.feed`     | `string`                   | no       | `''`         | Feed type, e.g. `c` for clip.                                                                                          |
| `ranged.ammoCategory`  | `ammoCategories` or `''`   | no       | `''`         | Ammunition category if it differs from the weapon category, e.g. an assault rifle with a grenade launcher.             |

## `weaponMod`

| Field                   | Type           | Required | Default      | Description                                          |
| ----------------------- | -------------- | -------- | ------------ | ---------------------------------------------------- |
| `rating`                | `integer`      | no       | `0`          | Rating.                                              |
| `commerce.cost`         | `integer`      | no       | `0`          | Cost in nuyen.                                       |
| `commerce.avail`        | `integer`      | no       | `0`          | Availability as a number.                            |
| `commerce.availability` | `string`       | no       | `''`         | Availability as written in the source, e.g. `6R`.    |
| `bonuses.damage`        | `integer`      | no       | `0`          | Damage bonus.                                        |
| `bonuses.ap`            | `integer`      | no       | `0`          | AP bonus.                                            |
| `bonuses.rc`            | `integer`      | no       | `0`          | Recoil compensation bonus.                           |
| `grantsSmartlink`       | `boolean`      | no       | `false`      | The mod adds a smartlink.                            |
| `mount`                 | `weaponMounts` | no       | `'internal'` | Mount point: `top`, `barrel`, `under` or `internal`. |
| `slotCost`              | `integer`      | no       | `1`          | Number of mod slots the mod uses.                    |

## Commerce fields

`weaponMod` and all item types below share these fields.

| Field                   | Type      | Required | Default | Description                                       |
| ----------------------- | --------- | -------- | ------- | ------------------------------------------------- |
| `commerce.cost`         | `integer` | no       | `0`     | Cost in nuyen.                                    |
| `commerce.avail`        | `integer` | no       | `0`     | Availability as a number.                         |
| `commerce.availability` | `string`  | no       | `''`    | Availability as written in the source, e.g. `6R`. |

## `armor`

| Field             | Type                 | Required | Default      | Description                                                                                                     |
| ----------------- | -------------------- | -------- | ------------ | --------------------------------------------------------------------------------------------------------------- |
| `armor.ballistic` | `integer`            | no       | `0`          | Ballistic armor.                                                                                                |
| `armor.impact`    | `integer`            | no       | `0`          | Impact armor.                                                                                                   |
| `stackingType`    | `armorStackingTypes` | no       | `'standard'` | How the armor stacks: `standard`, `accessory` (e.g. helmets and shields, adds to other armor) or `formFitting`. |
| `capacity`        | `integer`            | no       | `0`          | Capacity for armor mods.                                                                                        |

## `armorMod`

| Field               | Type      | Required | Default | Description                  |
| ------------------- | --------- | -------- | ------- | ---------------------------- |
| `rating`            | `integer` | no       | `0`     | Rating.                      |
| `bonuses.ballistic` | `integer` | no       | `0`     | Ballistic armor bonus.       |
| `bonuses.impact`    | `integer` | no       | `0`     | Impact armor bonus.          |
| `capacityCost`      | `integer` | no       | `1`     | Armor capacity the mod uses. |

## `vehicleMod`

| Field              | Type      | Required | Default | Description                       |
| ------------------ | --------- | -------- | ------- | --------------------------------- |
| `rating`           | `integer` | no       | `0`     | Rating.                           |
| `bonuses.handling` | `integer` | no       | `0`     | Handling bonus.                   |
| `bonuses.speed`    | `integer` | no       | `0`     | Speed bonus.                      |
| `bonuses.accel`    | `integer` | no       | `0`     | Acceleration bonus.               |
| `bonuses.armor`    | `integer` | no       | `0`     | Armor bonus.                      |
| `bonuses.sensor`   | `integer` | no       | `0`     | Sensor bonus.                     |
| `bonuses.body`     | `integer` | no       | `0`     | Body bonus.                       |
| `bonuses.pilot`    | `integer` | no       | `0`     | Pilot bonus.                      |
| `slotCost`         | `integer` | no       | `1`     | Number of mod slots the mod uses. |

## `gear`, `fetish`, `focus`, `commlink`

`gear` becomes a plain item. All four types share these fields:

| Field      | Type      | Required | Default | Description       |
| ---------- | --------- | -------- | ------- | ----------------- |
| `rating`   | `integer` | no       | `0`     | Rating.           |
| `quantity` | `integer` | no       | `0`     | Number of pieces. |

`focus` adds:

| Field      | Type      | Required | Default | Description          |
| ---------- | --------- | -------- | ------- | -------------------- |
| `equipped` | `boolean` | no       | `false` | The focus is active. |

`commlink` adds:

| Field             | Type      | Required | Default | Description             |
| ----------------- | --------- | -------- | ------- | ----------------------- |
| `matrix.response` | `integer` | no       | `1`     | Response, at least `0`. |
| `matrix.signal`   | `integer` | no       | `1`     | Signal, at least `0`.   |
| `matrix.firewall` | `integer` | no       | `1`     | Firewall, at least `0`. |
| `matrix.system`   | `integer` | no       | `1`     | System, at least `0`.   |

## `ammo`

| Field                  | Type                       | Required | Default | Description                                                                            |
| ---------------------- | -------------------------- | -------- | ------- | -------------------------------------------------------------------------------------- |
| `rating`               | `integer`                  | no       | `0`     | Rating.                                                                                |
| `quantity`             | `integer`                  | no       | `0`     | Number of rounds.                                                                      |
| `weaponCategory`       | `weaponCategories` or `''` | no       | `''`    | Weapon category the ammo fits. `''` fits every weapon.                                 |
| `bonuses.damage`       | `integer`                  | no       | `0`     | Damage bonus.                                                                          |
| `bonuses.ap`           | `integer`                  | no       | `0`     | AP bonus.                                                                              |
| `damageOverride.value` | `integer` or `null`        | no       | `null`  | Replaces the weapon's damage value. `null` keeps it.                                   |
| `damageOverride.type`  | `damageTypes` or `''`      | no       | `''`    | Replaces the weapon's damage type, e.g. `ELECTRICITY` for taser rounds. `''` keeps it. |
| `gelRounds`            | `boolean`                  | no       | `false` | Gel rounds (knockdown rules).                                                          |

## `program`

| Field         | Type                | Required | Default | Description                                     |
| ------------- | ------------------- | -------- | ------- | ----------------------------------------------- |
| `rating`      | `integer`           | no       | `0`     | Rating.                                         |
| `category`    | `string`            | no       | `''`    | Program category as written in the source.      |
| `complexForm` | `boolean`           | no       | `false` | The program is a technomancer complex form.     |
| `maxRating`   | `integer` or `null` | no       | `null`  | Maximum rating. `null` or `0` means no maximum. |

## `implant`

| Field         | Type            | Required | Default       | Description                                                                                                   |
| ------------- | --------------- | -------- | ------------- | ------------------------------------------------------------------------------------------------------------- |
| `implantType` | `implantTypes`  | no       | `'CYBERWARE'` | Implant type, e.g. `CYBERWARE` or `BIOWARE`.                                                                  |
| `grade`       | `implantGrades` | no       | `'STANDARD'`  | Grade, e.g. `ALPHA` or `SECOND_HAND`.                                                                         |
| `adapsin`     | `boolean`       | no       | `false`       | The implant was installed with Adapsin. Only applies to `CYBERWARE`; for other types it is stored as `false`. |
| `essence`     | `number`        | no       | `0`           | Final essence cost as the character shows it, including grade, Adapsin and essence qualities. At least `0`.   |
| `rating`      | `integer`       | no       | `0`           | Rating.                                                                                                       |
| `capacity`    | `integer`       | no       | `0`           | Capacity for implant options.                                                                                 |
| `vision`      | `visionModes[]` | no       | `[]`          | Vision modes the implant gives, e.g. `lowLight`. Only used by [`createActor`](#creating-an-actor).            |

The system stores the base essence and applies grade and qualities itself. `toItemData` therefore divides `essence` by the grade multiplier (including Adapsin) and by the multiplier of the character's essence qualities, and rounds to three decimals. Pass the qualities as the second argument:

```js
toItemData(implant, {
  essenceModifiers: { biocompatibility: 'CYBERWARE', sensitiveSystem: false },
});
```

`essenceModifiers` is an object or `null`. `biocompatibility` is `''`, `CYBERWARE` or `BIOWARE` (default `''`), `sensitiveSystem` a boolean (default `false`). Other values throw `ImportValidationError` for that implant. Without `essenceModifiers`, or with `null`, no quality multiplier is removed. For a compendium entry, pass the listed essence and leave `essenceModifiers` out.

## `spell`

| Field           | Type                    | Required | Default       | Description                                                                          |
| --------------- | ----------------------- | -------- | ------------- | ------------------------------------------------------------------------------------ |
| `category`      | `spellCategories`       | no       | `'COMBAT'`    | Spell category, e.g. `DETECTION` or `GEOMANCY`.                                      |
| `spellType`     | `spellTypes`            | no       | `'PHYSICAL'`  | `PHYSICAL` or `MANA`.                                                                |
| `combatType`    | `spellCombatTypes`      | no       | `'DIRECT'`    | `DIRECT` or `INDIRECT`.                                                              |
| `range`         | `spellRanges`           | no       | `'TOUCH'`     | `TOUCH`, `LOS` or `SELF`.                                                            |
| `area`          | `boolean`               | no       | `false`       | The spell affects an area.                                                           |
| `element`       | `spellElements` or `''` | no       | `''`          | Element of an indirect elemental spell, e.g. `FIRE`. `''` means no element.          |
| `duration`      | `spellDurations`        | no       | `'PERMANENT'` | `INSTANT`, `SUSTAINED` or `PERMANENT`.                                               |
| `drainModifier` | `integer`               | no       | `0`           | Modifier added to half the Force, e.g. `3` for a drain value of `(F/2)+3`.           |
| `damageType`    | `damageTypes`           | no       | `'PHYSICAL'`  | Damage type of a combat spell, e.g. `STUN`.                                          |
| `opposed`       | `boolean`               | no       | `false`       | The target resists the spell with an opposed test.                                   |
| `limited`       | `boolean`               | no       | `false`       | The caster learned the spell as limited. Pass the name without a `(Limited)` suffix. |

## `power`

| Field        | Type               | Required | Default  | Description                                                                                |
| ------------ | ------------------ | -------- | -------- | ------------------------------------------------------------------------------------------ |
| `cost`       | `number`           | no       | `0`      | Power points, per level for `rated` powers. At least `0`.                                  |
| `ratingMode` | `powerRatingModes` | no       | `'none'` | `none` (flat cost), `rated` (cost per level) or `ratedNoCost` (levels without extra cost). |
| `rating`     | `integer`          | no       | `1`      | Level. At least `1`.                                                                       |
| `geas`       | `boolean`          | no       | `false`  | The power is bound to a geas.                                                              |

## `quality`

| Field       | Type                | Required | Default      | Description                                               |
| ----------- | ------------------- | -------- | ------------ | --------------------------------------------------------- |
| `category`  | `qualityCategories` | no       | `'Positive'` | `Positive` or `Negative`.                                 |
| `bp`        | `integer`           | no       | `0`          | Build point cost, negative for negative qualities.        |
| `modifiers` | `modifier[]`        | no       | `[]`         | Game effects of the quality, see [Modifiers](#modifiers). |

`toItemData` turns the [modifiers](#modifiers) into one Active Effect that the quality transfers to its actor. The returned item data then has an `effects` array next to `system`; pass it to `Item.create` unchanged.

```js
toItemData({
  itemType: 'quality',
  name: 'Exceptional Attribute',
  bp: 20,
  modifiers: [{ target: 'attributeMaximum', key: 'AGILITY', value: 1 }],
});
```

## `skill`

| Field            | Type                 | Required | Default    | Description                                  |
| ---------------- | -------------------- | -------- | ---------- | -------------------------------------------- |
| `skillType`      | `skillTypes`         | no       | `'active'` | `active` or `knowledge`.                     |
| `attribute`      | `attributes` or `''` | no       | `''`       | Linked attribute, e.g. `LOGIC`.              |
| `category`       | `skillCategories`    | no       | `'MISC'`   | Skill category, e.g. `COMBAT` or `ACADEMIC`. |
| `group`          | `string`             | no       | `''`       | Skill group as written in the source.        |
| `rating`         | `integer`            | no       | `0`        | Rating. At least `0`.                        |
| `specialization` | `string`             | no       | `''`       | Specialization.                              |
| `canonicalName`  | `string`             | no       | `''`       | English name of the skill, see below.        |

Skills don't store `source.sourceId`.

`canonicalName` only matters for [`createActor`](#creating-an-actor): it finds the active skill in the system's skill list when `name` is translated. `toItemData` ignores it.

## `mentor`

Mentor spirits and paragons.

| Field          | Type               | Required | Default   | Description                                                                                                                              |
| -------------- | ------------------ | -------- | --------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `category`     | `mentorCategories` | no       | `'Other'` | `Animal`, `Other`, `Toxic`, `Resonance` or `Dissonance`. The categories in `paragonCategories` (`Resonance`, `Dissonance`) are paragons. |
| `advantage`    | `string`           | no       | `''`      | Advantage as written in the source.                                                                                                      |
| `disadvantage` | `string`           | no       | `''`      | Disadvantage as written in the source.                                                                                                   |
| `modifiers`    | `modifier[]`       | no       | `[]`      | Game effects that always apply, see [Modifiers](#modifiers).                                                                             |
| `choices`      | `choice[]`         | no       | `[]`      | Options the character picks from, one per `set`.                                                                                         |

Each choice is an object with these fields:

| Field       | Type         | Required | Default | Description                                                  |
| ----------- | ------------ | -------- | ------- | ------------------------------------------------------------ |
| `set`       | `integer`    | no       | `1`     | Group of options the character picks one from. At least `1`. |
| `name`      | `string`     | yes      |         | Name of the option. Unique within its `set`.                 |
| `modifiers` | `modifier[]` | no       | `[]`    | Game effects that apply while this option is selected.       |

`toItemData` turns `modifiers` into one enabled Active Effect and the `modifiers` of each choice into a disabled one. Selecting a choice on the mentor's sheet enables its effect. All effects transfer to the actor. A choice without modifiers is still listed, for options that only describe their effect.

```js
toItemData({
  itemType: 'mentor',
  name: 'Owl',
  category: 'Animal',
  modifiers: [{ target: 'spellCategory', key: 'DETECTION', value: 2 }],
  choices: [
    {
      set: 1,
      name: '+2 Perception',
      modifiers: [{ target: 'skill', key: 'perception', value: 2 }],
    },
    { set: 1, name: '+2 dice for spirits of air' },
  ],
});
```

## `metatype`

Template of a metatype or metavariant. For a metavariant, merge the variant over its base metatype yourself and pass the complete result.

| Field            | Type       | Required | Default       | Description                                                                                |
| ---------------- | ---------- | -------- | ------------- | ------------------------------------------------------------------------------------------ |
| `category`       | `string`   | no       | `'Metahuman'` | Category as written in the source. Must not be empty.                                      |
| `bp`             | `integer`  | no       | `0`           | Build point cost.                                                                          |
| `baseMetatype`   | `string`   | no       | `''`          | Name of the base metatype of a metavariant.                                                |
| `templateNames`  | `string[]` | no       | `[]`          | Names to look the metatype template up under, see [Creating an actor](#creating-an-actor). |
| `attributes`     | `object`   | no       |               | Attribute limits, keyed by `templateAttributes`, e.g. `BODY`. See below.                   |
| `movement`       | `string`   | no       | `''`          | Movement as written in the source, e.g. `10/25`.                                           |
| `qualities`      | `object`   | no       |               | Names of the metatype's qualities: `positive` and `negative`, each a `string[]`.           |
| `reach`          | `integer`  | no       | `0`           | Reach bonus.                                                                               |
| `armorBallistic` | `integer`  | no       | `0`           | Natural ballistic armor.                                                                   |
| `armorImpact`    | `integer`  | no       | `0`           | Natural impact armor.                                                                      |
| `powers`         | `string[]` | no       | `[]`          | Names of the powers every member has.                                                      |
| `optionalPowers` | `string[]` | no       | `[]`          | Names of the powers a member may pick.                                                     |

Each attribute is an object with `min`, `max` and `aug` (`integer`, at least `0`): the starting value, the natural maximum and the augmented maximum. A missing attribute or limit gets the default of the metatype item: `1`/`6`/`9`, for `INITIATIVE` `2`/`12`/`18`, for `EDGE` `2`/`7`/`7`, for `MAGIC` and `RESONANCE` `1`/`6`/`6` and for `ESSENCE` `0`/`6`/`6`. Names in the lists must not be empty. Put the details of a power in parentheses after its name, e.g. `Immunity (Normal Weapons)` or `Hardened Armor (6)`: when the system builds a critter, spirit or sprite from the template, `Immunity (Normal Weapons)`, `Materialization` and `Hardened Armor (<rating>)` get their Active Effect.

```js
toItemData({
  itemType: 'metatype',
  name: 'Dwarf',
  category: 'Metahuman',
  attributes: {
    BODY: { min: 2, max: 7, aug: 10 },
    STRENGTH: { min: 2, max: 8, aug: 12 },
  },
  qualities: { positive: ['Thermographic Vision'], negative: [] },
});
```

## `critter`

Template of a critter, spirit or sprite. For a variant, merge it over its base template yourself and pass the complete result.

| Field                  | Type                | Required | Default | Description                                                        |
| ---------------------- | ------------------- | -------- | ------- | ------------------------------------------------------------------ |
| `category`             | `string`            | no       | `''`    | Category as written in the source.                                 |
| `actorType`            | `critterActorTypes` | no       | `'npc'` | Actor the template creates: `npc`, `spirit` or `sprite`.           |
| `baseTemplate`         | `string`            | no       | `''`    | Name of the base template of a variant.                            |
| `attributes`           | `object`            | no       |         | Attributes, keyed by `templateAttributes`, e.g. `BODY`. See below. |
| `skills`               | `skill[]`           | no       | `[]`    | Skills of the critter, see below.                                  |
| `complexForms`         | `string[]`          | no       | `[]`    | Names of the complex forms every sprite of this type has.          |
| `optionalComplexForms` | `string[]`          | no       | `[]`    | Names of the complex forms a sprite may pick.                      |

`bp`, `movement`, `qualities`, `reach`, `armorBallistic`, `armorImpact`, `powers` and `optionalPowers` work as for [`metatype`](#metatype).

Each attribute is an object with `value` (`integer`, at least `0`, default `0`) and `formula` (`string`, default `''`). Each skill is an object with these fields:

| Field            | Type      | Required | Default | Description                                    |
| ---------------- | --------- | -------- | ------- | ---------------------------------------------- |
| `name`           | `string`  | yes      |         | Skill or skill group as written in the source. |
| `rating`         | `integer` | no       | `0`     | Rating. At least `0`.                          |
| `ratingFormula`  | `string`  | no       | `''`    | Rating as a formula of the Force, see below.   |
| `specialization` | `string`  | no       | `''`    | Specialization.                                |

Spirits and sprites scale with their Force. Give such a value as a formula in `formula` or `ratingFormula`; it then replaces `value` or `rating`. A formula uses `F` for the Force, whole numbers, `+ - * /`, parentheses and `floor(...)`, e.g. `F+2`, `(F*2)+1` or `floor(F/2)`. It must contain `F`. The result is rounded down. `toItemData` throws `ImportValidationError` for an invalid formula and for any formula when `actorType` is `npc`.

```js
toItemData({
  itemType: 'critter',
  name: 'Spirit of Air',
  category: 'Spirits',
  actorType: 'spirit',
  attributes: {
    BODY: { formula: 'F-2' },
    INITIATIVE: { formula: '(F*2)+4' },
  },
  skills: [{ name: 'Perception', ratingFormula: 'F' }],
});
```

## Actors

`toActorData` takes an actor in the import format and returns `{ name, type, img, system }` for `Actor.create`. Actors share these fields:

| Field           | Type      | Required | Default | Description                                                           |
| --------------- | --------- | -------- | ------- | --------------------------------------------------------------------- |
| `formatVersion` | `integer` | no       | `1`     | Format version the data was written for.                              |
| `actorType`     | `string`  | yes      |         | Selects the actor type: `character`, `spirit`, `sprite` or `vehicle`. |
| `name`          | `string`  | yes      |         | Actor name. Must not be empty.                                        |
| `image`         | `string`  | no       | `''`    | Portrait as URL or data URL. `''` keeps no portrait.                  |

`toActorData` ignores `items`. To create an actor together with its items, use [`createActor`](#creating-an-actor).

### `character`

| Field              | Type            | Required | Default | Description                                                                                                                                |
| ------------------ | --------------- | -------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `attributes`       | `object`        | no       |         | Attribute values keyed by `attributes`, e.g. `BODY`. See below.                                                                            |
| `metadata`         | `object`        | no       |         | `nuyen`, `karma`, `totalKarma`, `streetCred`, `notoriety`, `publicAwareness` (`integer`, default `0`) and `age` (`integer`, default `25`). |
| `description`      | `object`        | no       |         | `realName`, `metatype`, `gender`, `height`, `weight`, `eyes`, `hair`, `skin`, `bio` and `notes` as text, default `''`.                     |
| `magic`            | `object`        | no       |         | See below.                                                                                                                                 |
| `technomancer`     | `boolean`       | no       | `false` | The character is a technomancer.                                                                                                           |
| `essenceModifiers` | `object`        | no       |         | `biocompatibility` (`biocompatibilityTypes` or `''`) and `sensitiveSystem` (`boolean`), as for [`implant`](#implant).                      |
| `vision`           | `visionModes[]` | no       | `[]`    | Vision modes the character has, e.g. `lowLight`.                                                                                           |
| `connections`      | `connection[]`  | no       | `[]`    | Contacts and enemies, see below.                                                                                                           |
| `damage`           | `object`        | no       |         | Filled boxes of the condition monitors: `physical` and `stun` (`integer`, at least `0`).                                                   |

Each attribute is an `integer` (at least `0`) or `null`. A missing or `null` attribute is left out of the actor data, so a re-import keeps the value on the actor. `ESSENCE` is not imported; the system computes it from the implants. `EDGE` also sets the current Edge.

`magic` has these fields:

| Field            | Type                      | Required | Default | Description                                                                                     |
| ---------------- | ------------------------- | -------- | ------- | ----------------------------------------------------------------------------------------------- |
| `magician`       | `boolean`                 | no       | `false` | The character casts spells.                                                                     |
| `adept`          | `boolean`                 | no       | `false` | The character has adept powers. Both together make a mystic adept.                              |
| `tradition`      | `traditions` or `''`      | no       | `''`    | Magical tradition, e.g. `HERMETIC`.                                                             |
| `drainAttribute` | `drainAttributes` or `''` | no       | `''`    | Attribute added to Willpower for drain. `''` uses Logic for hermetic mages, Charisma otherwise. |
| `powerPoints`    | `integer`                 | no       | `0`     | Magic a mystic adept puts into adept powers. At least `0`.                                      |

The system splits `MAGIC` into spellcasting and power points: magicians get all of it for spells, adepts all of it as power points, and mystic adepts `powerPoints` as power points and the rest for spells. `powerPoints` above `MAGIC` are lowered to `MAGIC`. Without `MAGIC` the split is left out, so a re-import keeps the split on the actor.

Each connection is an object with these fields:

| Field             | Type              | Required | Default     | Description                      |
| ----------------- | ----------------- | -------- | ----------- | -------------------------------- |
| `name`            | `string`          | no       | `''`        | Name of the contact.             |
| `archetype`       | `string`          | no       | `''`        | Archetype, e.g. `Fixer`.         |
| `connection`      | `integer`         | no       | `1`         | Connection rating. At least `1`. |
| `groupConnection` | `integer`         | no       | `0`         | Connection rating of the group.  |
| `loyalty`         | `integer`         | no       | `1`         | Loyalty. At least `1`.           |
| `type`            | `connectionTypes` | no       | `'Contact'` | `Contact` or `Enemy`.            |

```js
toActorData({
  actorType: 'character',
  name: 'Testrunner',
  attributes: { BODY: 4, AGILITY: 5, MAGIC: 4 },
  magic: { magician: true, tradition: 'HERMETIC' },
  connections: [
    { name: 'Fixer Joe', archetype: 'Fixer', connection: 3, loyalty: 2 },
  ],
});
```

### `spirit`

| Field        | Type      | Required | Default | Description                                                |
| ------------ | --------- | -------- | ------- | ---------------------------------------------------------- |
| `spiritType` | `string`  | no       | `''`    | Type of the spirit, also the name of its critter template. |
| `force`      | `integer` | no       | `1`     | Force. At least `1`.                                       |
| `services`   | `integer` | no       | `0`     | Services owed. At least `0`.                               |
| `bound`      | `boolean` | no       | `false` | Whether the spirit is bound.                               |
| `notes`      | `string`  | no       | `''`    | Notes.                                                     |

`toActorData` derives the attributes from `force`. Powers and the attributes of the spirit type come from its critter template when [`createActor`](#creating-an-actor) creates it as a linked actor.

### `sprite`

| Field        | Type      | Required | Default | Description                                                |
| ------------ | --------- | -------- | ------- | ---------------------------------------------------------- |
| `spriteType` | `string`  | no       | `''`    | Type of the sprite, also the name of its critter template. |
| `rating`     | `integer` | no       | `1`     | Rating. At least `1`.                                      |
| `tasks`      | `integer` | no       | `0`     | Tasks owed. At least `0`.                                  |
| `registered` | `boolean` | no       | `false` | Whether the sprite is registered.                          |
| `notes`      | `string`  | no       | `''`    | Notes.                                                     |

### `vehicle`

| Field                   | Type      | Required | Default | Description                            |
| ----------------------- | --------- | -------- | ------- | -------------------------------------- |
| `vehicleType`           | `string`  | no       | `''`    | Class of the vehicle, e.g. `Drone`.    |
| `body`                  | `integer` | no       | `3`     | Body. At least `0`.                    |
| `pilot`                 | `integer` | no       | `1`     | Pilot. At least `0`.                   |
| `response`              | `integer` | no       | `1`     | Response. At least `0`.                |
| `armor`                 | `integer` | no       | `0`     | Armor. At least `0`.                   |
| `sensor`                | `integer` | no       | `1`     | Sensor. At least `0`.                  |
| `handling`              | `integer` | no       | `3`     | Handling.                              |
| `speed`                 | `integer` | no       | `3`     | Speed. At least `0`.                   |
| `accel`                 | `integer` | no       | `2`     | Acceleration. At least `0`.            |
| `commerce.cost`         | `integer` | no       | `0`     | Cost in nuyen.                         |
| `commerce.availability` | `string`  | no       | `''`    | Availability as written in the source. |

## Creating an actor

`createActor(source, { module })` takes a [`character`](#character) with two extra fields: `items`, a flat list of items in the import format, and `linkedActors`, a list of [linked actors](#linked-actors). Each entry may carry these placement fields next to its item fields:

| Field          | Type                 | Required | Default | Description                                                                                                                              |
| -------------- | -------------------- | -------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `key`          | `string` or `number` | no       | `''`    | Stable id of the item in the source, e.g. a GUID. A number is taken as text. A re-import matches items by it.                            |
| `ref`          | `string` or `number` | no       | `''`    | Local id for `attachedTo` and `loadedAmmo` when the item has no `key`. Not stored; the item gets a key from its type, name and position. |
| `attachedTo`   | `string` or `number` | no       | `''`    | `key` or `ref` of the weapon, armor or implant this mod belongs to.                                                                      |
| `installed`    | `boolean`            | no       | `true`  | Whether an attached mod is installed in its host. A mod that is not installed is created loose.                                          |
| `loadedAmmo`   | `string` or `number` | no       | `''`    | On a weapon: `key` or `ref` of the ammunition it is loaded with. Several weapons may be loaded from the same ammunition.                 |
| `loadedRounds` | `integer`            | no       | `0`     | On a weapon: rounds left in it. At least `0`.                                                                                            |

`createActor`

- stores `module`, the format version and `key` as the origin of each item. An item without `key` gets one from its type, name and position among items of the same type and name. Skills get no key.
- builds the active skills from the system's skill list and fills in `rating` and `specialization` of the active `skill` entries, matched by `canonicalName` or else `name`. With `canonicalName` the skill takes `name`. Active skills missing from the list are dropped. Knowledge skills are added as given.
- looks up a metatype template among world items and the system's compendia, by `templateNames` or else `name` and `baseMetatype`, and takes `qualities`, `powers` and `optionalPowers` from it when the `metatype` entry leaves them out.
- uses `essenceModifiers` of the character for implants and adds the `vision` of each created implant to the vision modes of the character.
- skips an invalid entry, and the mods attached to it, and reports them in `problems`. A `key` or `ref` that is neither text nor a number, and an `attachedTo` that matches no `key` or `ref`, make the entry invalid. A weapon stays unloaded if its ammunition was skipped, and is reported as `linkFailed` if `loadedAmmo` matches no `key` or `ref`.

It then creates the linked actors, see below.

It returns `{ actor, problems }`. Each problem has a `kind`:

| `kind`              | Fields                                    | Meaning                                                                                                            |
| ------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `invalidItem`       | `name`, `key`, `label?`, `parentSkipped?` | Entry was skipped. `label` is `"<host>: <mod>"` for mods; `parentSkipped` is `true` if its host was skipped.       |
| `linkFailed`        | `link` (`ammo` or `mods`), `message`      | The items were created, but loading the ammunition or installing the mods failed, or `loadedAmmo` matches no item. |
| `linkedActorFailed` | `name`, `message`                         | A linked actor is invalid or could not be created or updated.                                                      |
| `ownershipFailed`   | `name`, `message`                         | A linked actor was created, but could not be given to the player of the character.                                 |

```js
const { actor, problems } = await game.system.api.import.createActor(
  {
    actorType: 'character',
    name: 'Testrunner',
    items: [
      {
        itemType: 'weapon',
        kind: 'ranged',
        name: 'Pistol',
        key: 'p1',
        loadedAmmo: 'a1',
        loadedRounds: 12,
      },
      { itemType: 'weaponMod', name: 'Smartgun', key: 'm1', attachedTo: 'p1' },
      { itemType: 'ammo', name: 'Regular Ammo', key: 'a1' },
      {
        itemType: 'skill',
        name: 'Pistolen',
        canonicalName: 'Pistols',
        rating: 4,
      },
    ],
  },
  { module: 'my-importer' }
);
```

### Linked actors

Each entry of `linkedActors` is a [`spirit`](#spirit), [`sprite`](#sprite) or [`vehicle`](#vehicle) with these extra fields:

| Field   | Type                 | Required | Default | Description                                                                                                                                                             |
| ------- | -------------------- | -------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `key`   | `string` or `number` | no       | `''`    | Stable id of the actor in the source. A number is taken as text; other values make the actor invalid. Without it the actor gets a key from its type, name and position. |
| `items` | `array`              | no       | `[]`    | Vehicles only: their vehicle mods (`vehicleMod`) with the placement fields `key` and `ref`.                                                                             |

`createActor`

- links spirits and sprites to the character as their owner and vehicles as their rigger, and gives them to the player whose character it is.
- looks up the critter template of a spirit or sprite by its type among world items and the configured compendium. A template sets the type, attributes, powers, complex forms and skills; `force` or `rating`, services or tasks, the bond and the notes come from the source. The template image is used unless the source has an `image`. Without template the actor keeps the values from the source.
- skips an invalid linked actor and reports it as `linkedActorFailed`. An invalid mod, or an item that is no vehicle mod, is skipped and reported as `invalidItem` with `label` `"<vehicle>: <item>"`, but only if the vehicle was created.

```js
await game.system.api.import.createActor(
  {
    actorType: 'character',
    name: 'Testrunner',
    linkedActors: [
      {
        actorType: 'spirit',
        name: 'Sparky',
        spiritType: 'Fire Spirit',
        force: 4,
        services: 2,
      },
      {
        actorType: 'vehicle',
        name: 'Drone',
        key: 'v1',
        body: 2,
        items: [{ itemType: 'vehicleMod', name: 'Smart Tires', key: 'm1' }],
      },
    ],
  },
  { module: 'my-importer' }
);
```

## Updating an actor

`syncActor(actor, source, { module })` takes the same `source` as `createActor` and updates an existing actor of the same type. It works for actors imported by any module, also older ones without a stored module, and stores `module` as their new origin.

Before it writes anything, it asks the user in a dialog:

- whether to remove contacts missing from `source`. Contacts the user kept before are kept and empty ones are removed without asking.
- which side to keep for descriptions changed both in Foundry and in the source since the last import. Descriptions changed only in Foundry are kept.
- whether to remove linked actors from an earlier import that are missing from `source`. Kept ones lose their link to the import and count as added by hand from then on.
- which linked actors of the character without import origin to adopt, when their type and name match an entry in `source`, e.g. imported by a system version before the origin was stored or summoned in play. Each one is chosen on its own: adopted ones are matched like earlier imports, the others are left alone and their entry is created anew.

If the user closes a dialog, nothing is written and the result has `cancelled: true`.

`syncActor` then

- updates the actor's fields from `source`, but keeps its condition monitor and its current Edge. It keeps the image if `source` has none.
- matches items by type and `key`, then by type and name. Matched items are updated, but keep their custom name, whether they are equipped, their loaded ammunition, installed mods and chosen options. Items new in `source` are created. Items from an earlier import that are missing from `source` are deleted; items added by hand are kept, and so is the earlier import of an entry that is now invalid.
- matches skills by type and name and updates `rating` and `specialization`. Knowledge skills missing from `source` are deleted, active skills are kept.
- replaces the imported changes of the effects on matched items and keeps changes added by hand.
- installs mods and loads ammunition as `createActor` does, but loads only weapons without ammunition.
- matches the linked actors of the character that come from an earlier import by type and `key`, then by type and name. Linked actors without import origin only match when the user adopts them. Matches take their name, their values and their origin from `source`: spirits `force`, `spiritType` and the attributes, sprites `rating`, `spriteType` and the attributes, vehicles all vehicle values. The current Edge, the condition monitor, services or tasks, the bond, the notes and the critter powers, skills and complex forms stay as they are in Foundry. If the type of a spirit or sprite changed, it is reported as `critterTypeChanged`, since its powers and skills may no longer fit. The image is replaced only by an `image` from `source`. Vehicle mods are synced like the items of the character: matches are updated, new ones created, ones from an earlier import that are missing deleted, and mods added by hand kept. Invalid mods are reported and keep their earlier import.
- creates linked actors new in `source` as `createActor` does and removes the ones from an earlier import the user chose to remove. Linked actors added by hand and not adopted are never touched. Without a `linkedActors` field the linked actors stay as they are and nothing is asked; an empty list counts every earlier import as missing.

It returns `{ actor, problems, cancelled }`. `problems` has the kinds of `createActor` and also:

| `kind`               | Fields                                                        | Meaning                                                                                            |
| -------------------- | ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `linkedStepFailed`   | `message`                                                     | Removing the linked actors, or unlinking the kept ones, failed.                                    |
| `critterTypeChanged` | `name`, `from`, `to`                                          | The type of a found spirit or sprite changed; check its powers and skills.                         |
| `syncFailed`         | `step` (`delete`, `update`, `effects` or `create`), `message` | Deleting, updating or creating items, or updating their effects failed. The other steps still ran. |

A failed update of the actor itself rejects, and no items are changed.

```js
const { cancelled, problems } = await game.system.api.import.syncActor(
  actor,
  { actorType: 'character', name: 'Testrunner', items: [] },
  { module: 'my-importer' }
);
```

## Importing into a compendium

`importToPack(pack, entries, options?)` writes items into an Item compendium. `pack` is the compendium, e.g. from `game.packs.get(...)`; the module creates it and its folder. Each entry is an item in the import format with one extra field:

| Field | Type                 | Required | Default | Meaning                                                                                                                                                                                   |
| ----- | -------------------- | -------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `key` | `string` or `number` | no       | `''`    | Stable id of the item in the source, e.g. the Chummer GUID. It is stored as `system.chummerId`. A number is taken as text. A later entry with a key already seen in `entries` is skipped. |

`source.book` is stored as `system.sourceCode`.

Pass all entries for one pack in a single call. Entries are checked against each other only within a call; a later call relies on the pack index of Foundry, which may not contain items created just before. With `updateExisting`, an entry without `key` whose name matches one created earlier in the same call is skipped.

| Option           | Type                                                                     | Default | Meaning                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ---------------- | ------------------------------------------------------------------------ | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `skipDuplicates` | `boolean`                                                                | `true`  | Skips entries whose name is already in the pack or earlier in `entries`, ignoring case.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `updateExisting` | `boolean`                                                                | `false` | Finds entries in the pack by `key`, then by name or by the English name `nameEn` of a translated item. The name match tries items of the same name in pack order and leaves out items with another `chummerId` and items another entry finds by its `key`. Each item is updated once; further entries matching it are skipped. Found items get only their name metadata updated: `nameEn`, `label`, `sourceCode`, `sourceBookEn` and `chummerId`, each only if the entry has a value for it; with no value at all, the entry counts as skipped. Their other values stay. |
| `translations`   | `{ names: Map<string, string>, books: Map<string, { en, translated }> }` | `null`  | Names and books of a language file, keyed by the English name or the book code. A translated entry keeps its English name as `nameEn`.                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `lang`           | `string`                                                                 | `null`  | Language of `translations`. Only with it the translated names are returned as `itemNames`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `referenceNames` | `Map<string, { name, nameEn, label }>`                                   | `null`  | English names by `key`, e.g. from an English pack. Used for entries without translation.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |

Invalid entries, including a `key` that is neither text nor a number, are skipped. It rejects with a `TypeError` if `pack` is no Item compendium or `entries` is no array, and with the Foundry error if writing fails, e.g. for a locked pack; items written before stay. It returns `{ created, updated, skipped, problems, itemNames }`. `problems` lists the skipped entries as `{ kind: 'invalidItem', name, key, message }`. `itemNames` are the translated names in the shape of `itemNames.register`; collect them over all packs and register them once at the end.

```js
const { problems, itemNames } = await game.system.api.import.importToPack(
  game.packs.get('world.my-armor'),
  [
    {
      key: 'guid-1',
      itemType: 'armor',
      name: 'Testweste',
      source: { book: 'SR4' },
    },
  ],
  { updateExisting: true }
);
await game.system.api.itemNames.register(itemNames);
```

## Modifiers

Qualities and mentors describe their game effects as a list of modifiers. Each modifier is an object with these fields:

| Field    | Type              | Required          | Description                                     |
| -------- | ----------------- | ----------------- | ----------------------------------------------- |
| `target` | `modifierTargets` | yes               | What the modifier changes, see the table below. |
| `key`    | `string`          | depends on target | Which entry of the target.                      |
| `value`  | `number`          | yes               | Amount added, e.g. `1` or `-1`.                 |

| `target`                   | `key`                                | Changes                                    |
| -------------------------- | ------------------------------------ | ------------------------------------------ |
| `attributeMaximum`         | `attributes` key, e.g. `AGILITY`     | Maximum of an attribute.                   |
| `skill`                    | `skills` key, e.g. `perception`      | Dice pool of a skill.                      |
| `spellCategory`            | `spellCategories` key, e.g. `HEALTH` | Dice pool for spells of a category.        |
| `damageResistance`         | none                                 | Damage resistance against all damage.      |
| `physicalDamageResistance` | none                                 | Damage resistance against Physical damage. |
| `stunDamageResistance`     | none                                 | Damage resistance against Stun damage.     |

A missing `key` on a target that needs one, a `key` on a target that takes none, and a key that the target does not know all throw `ImportValidationError`. Targets name game concepts, not data model paths, so changes to the system's data model don't break modules.

## Vocabulary

Enum fields take the keys listed in `game.system.api.import.vocabulary`, e.g. `HEAVY_PISTOLS` or `SEMI_AUTOMATIC`. An unknown value fails validation. If a value can't be resolved and the field allows `''`, set the field to `''`.

## Validation

Before validation, values are converted to the field type where possible. For example, `'5'` becomes `5` in a number field and `5` becomes `'5'` in a text field. Text is trimmed. Fractions in integer fields are rounded, so `1.5` becomes `2`. A value below a field's minimum is raised to the minimum, so `-1` becomes `0` in a field that is at least `0`.

`toItemData` throws `ImportValidationError` when:

- a required field is missing or empty,
- a number field gets a value that is not a number, such as `'abc'`, or gets `null` although its type does not list `null`,
- an enum field contains an unknown value, or
- `formatVersion` is not a positive integer or is newer than the system supports.

Fields that are not listed here are ignored.

## Versioning

| Change                                                                | `formatVersion` | API version |
| --------------------------------------------------------------------- | --------------- | ----------- |
| Add an optional field                                                 | unchanged       | minor       |
| Rename or remove a field, make a field required, change field meaning | raised          | major       |

`formatVersion` starts at `1`. The system checks it before all other fields, so data from a newer format reports the version mismatch and not an unknown field value. When a new version is introduced, the system will upgrade data written for older versions during validation. Data written for a newer `formatVersion` is rejected, because a newer version may have changed what a field means. In that case the system must be updated.
