# System API

The Shadowrun 4e system offers modules a versioned API at `game.system.api`.

- Available from the system's `init` hook on. Modules load after the system, so their own `init`, `setup` and `ready` hooks can use it.
- The object and all namespaces are frozen.
- `game.sr4` (same object as `globalThis.sr4`) is an older, unversioned entry point and a separate object from `game.system`. It is not part of this API and may change without notice.

```js
Hooks.once('init', () => {
  const api = game.system.api;
  if (!api || Number(api.version.split('.')[0]) !== 1) {
    console.warn('my-module: needs Shadowrun 4e system API 1.x');
  }
});
```

## Versioning

`api.version` follows [Semantic Versioning](https://semver.org). It is independent of the system version.

| Change                                                      | Version |
| ----------------------------------------------------------- | ------- |
| Remove or rename a function, namespace or field             | major   |
| Change a function's parameters or return value incompatibly | major   |
| Make an optional parameter or format field required         | major   |
| Add a function, namespace or optional field                 | minor   |
| Fix a bug without changing the documented behavior          | patch   |

Breaking changes ship only with a major system release and are listed in its release notes. A major system release does not raise the API version by itself; it stays at 1.x as long as the API has no breaking change.

`import.FORMAT_VERSION` is counted separately from the API version, see [Versioning in import-format.md](import-format.md#versioning).

## Testing modules

[system-api-mock.js](system-api-mock.js) is a standalone mock of the current API for module tests. Copy it into your module and set `game.system.api = createSystemApiMock(stubs)`. It carries the data of the API (`version`, `SYSTEM_ID`, `import.FORMAT_VERSION`, `import.vocabulary`) and `ImportValidationError`. Functions throw `"<path> is not stubbed"` until you pass a stub, e.g. `createSystemApiMock({ import: { createActor: vi.fn() } })`; async functions return a rejected promise instead, like the real ones. A stub for a path the API does not have throws, so tests notice when the API changes, and so does a group stub that is no plain object or a function stub that is no function. Compare `API_VERSION` of your copy with `api.version` to see when to update it.

## Reference

### `version`

`string` – the API version, e.g. `"1.0.0"`.

### `SYSTEM_ID`

`string` – the system id (`"shadowrun4e"`). Use it as the flag scope and setting namespace of the system.

```js
actor.getFlag(api.SYSTEM_ID, 'importedDescription');
```

### `import`

Converts items in the import format into item data for `Item.create`. The format is described in [import-format.md](import-format.md).

| Member                                  | Type                                                          | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| --------------------------------------- | ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `FORMAT_VERSION`                        | `number`                                                      | Current version of the import format (`1`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `toItemData(source, options?)`          | `{ name, type, system, effects? }`                            | Validates `source` and returns item data. Qualities and mentors with modifiers also return `effects`. Throws `ImportValidationError` if `source` is invalid. `options.essenceModifiers` (`{ biocompatibility, sensitiveSystem }`) is used for implants, see [import-format.md](import-format.md#implant).                                                                                                                                                                                                                                                                                                                                                                                                 |
| `toActorData(source)`                   | `{ name, type, img, system }`                                 | Validates `source` and returns actor data for `Actor.create`, see [import-format.md](import-format.md#actors). Throws `ImportValidationError` if `source` is invalid.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `createActor(source, options)`          | `Promise<{ actor, problems }>`                                | Validates `source` including its `items`, creates the actor with its items and installs mods and ammunition, see [import-format.md](import-format.md#creating-an-actor). `options.module` (required) is the id of the importing module, `options.renderSheet` (default `false`) opens the sheet. Skips invalid items and returns them in `problems`. `actor` is `null` if Foundry refused the creation. Throws `ImportValidationError` if the actor data is invalid.                                                                                                                                                                                                                                      |
| `syncActor(actor, source, options)`     | `Promise<{ actor, problems, cancelled }>`                     | Updates `actor` from `source` in the same format as `createActor`, see [import-format.md](import-format.md#updating-an-actor). Asks the user about removed contacts, conflicting descriptions and removed linked actors first; `cancelled` is `true` if a dialog was closed and nothing was written. `options.module` (required) is the id of the importing module. Throws `ImportValidationError` if the actor data is invalid and `TypeError` if `actor` has another type.                                                                                                                                                                                                                              |
| `importToPack(pack, entries, options?)` | `Promise<{ created, updated, skipped, problems, itemNames }>` | Writes `entries` in the import format into the Item compendium `pack`, skipping or updating items already in it and applying translations, see [import-format.md](import-format.md#importing-into-a-compendium). Skips invalid entries and returns them in `problems`. Rejects with a `TypeError` for a `pack` that is no Item compendium or `entries` that are no array, and with the Foundry error if writing fails.                                                                                                                                                                                                                                                                                    |
| `ImportValidationError`                 | `class`                                                       | Error thrown by `toItemData`, `toActorData`, `createActor` and `syncActor`; `importToPack` reports it in `problems`. `itemName` holds the item or actor name and `cause` the underlying validation error. Catch it to skip one item and keep importing the rest.                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `vocabulary`                            | `Readonly<Record<string, string[]>>`                          | Allowed values for enum fields: `weaponCategories`, `attackSkills`, `damageTypes`, `shootingModes`, `ammoCategories`, `weaponMounts`, `armorStackingTypes`, `implantGrades`, `implantTypes`, `spellCategories`, `spellTypes`, `spellCombatTypes`, `spellRanges`, `spellElements`, `spellDurations`, `powerRatingModes`, `qualityCategories`, `skillTypes`, `skillCategories`, `attributes`, `modifierTargets`, `mentorCategories`, `skills`, `templateAttributes`, `critterActorTypes`, `traditions`, `drainAttributes`, `connectionTypes`, `visionModes`, `biocompatibilityTypes`, `paragonCategories`. Each list is frozen. All lists of the current version are in [vocabulary.json](vocabulary.json). |

```js
const { toItemData, ImportValidationError } = game.system.api.import;
try {
  await Item.create(
    toItemData({
      itemType: 'weapon',
      kind: 'melee',
      name: 'Knife',
      category: 'BLADES',
    })
  );
} catch (err) {
  if (!(err instanceof ImportValidationError)) throw err;
  console.warn(err.message);
}
```

### `itemNames`

Dictionary of translated item names, shared by all items whose `system.label` matches.

| Function                | Returns               | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ----------------------- | --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `register(entries)`     | `Promise<void>`       | Merges `entries` (`Array<{ label: string, translations: Record<string, string> }>`) into the world dictionary. `translations` maps a language code to a name, e.g. `{ en: 'Clothing', de: 'Kleidung' }`. For a label that already exists, new languages are added and given languages overwrite the stored ones. If the stored and the new English names differ, the label counts as a collision: stored languages keep their names, new languages are still added, and a warning is logged. GM only, as it writes a world setting. |
| `resolve(label, lang?)` | `string \| undefined` | The name for `label` in `lang`, falling back to English. Without `lang` it returns the English name, not the one for the current language; pass `game.i18n.lang` for that. `undefined` if the label is unknown.                                                                                                                                                                                                                                                                                                                     |

### `translation`

Reads Chummer language files and translates item names.

| Function                       | Returns                                         | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ------------------------------ | ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `parse(xml)`                   | `{ names, books }`                              | Reads a Chummer language file. `names` (`Map<string, string>`) maps English names to translated ones, `books` (`Map<string, { en, translated }>`) maps book codes to their names. Pass the result as `translations` to `import.importToPack`. Throws an `Error` if the XML is malformed.                                                                                                                                                                                                                                                                                               |
| `detectLanguage(fileName)`     | `string \| null`                                | The language code at the start of a file name, e.g. `de` for `de.xml` or `de-de_data.xml`, in lower case. `null` if the name does not start with one.                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `normalizeLang(code)`          | `string \| null`                                | `code` trimmed and in lower case, `null` if empty.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `loadReferencePack(pack)`      | `Promise<Map<string, { name, nameEn, label }>>` | The English names of the items in `pack` by `system.chummerId`; items without one are left out, and the first item wins for a repeated id. Pass the result as `referenceNames` to `import.importToPack`. Rejects with a `TypeError` if `pack` is no Item compendium.                                                                                                                                                                                                                                                                                                                   |
| `openTranslateDialog(preset?)` | `Promise<void>`                                 | Opens the dialog that translates the item names of one or all world Item compendia and stores them in the `itemNames` dictionary. `preset` (`{ file?, translations, lang }`, `translations` from `parse`) skips choosing a file and language; `lang` is normalized like `normalizeLang`, and of `file` only `name` is shown. Rejects with a `TypeError` if `preset` has no `lang` or its `translations` do not come from `parse`. Without world Item compendia it shows a notice instead. GM only, as it writes compendia and a world setting; for a player it shows a notice instead. |

### `ui`

Dialog and button helpers in the look of the system.

| Function                      | Returns        | Description                                                                                           |
| ----------------------------- | -------------- | ----------------------------------------------------------------------------------------------------- |
| `confirmDialog(config)`       | `Promise<any>` | Foundry `DialogV2.confirm` with `config`. Closing the dialog resolves to `null` instead of rejecting. |
| `setButtonBusy(button, busy)` | `void`         | Disables `button` while `busy` and spins its `<i>` icon. Does nothing if `button` is missing.         |

### Actions

Rolls and flows a module can start for an actor, e.g. from a token HUD. They open the same dialogs as the character sheet. Namespaces `rolls`, `combat`, `magic`, `summoning`, `resonance`, `matrix`, `rigging`, `initiative`, `linkedActors` and `effects`.

`actor` is a system actor, `weapon` and `spell` are items of that actor. `entityType` is `'spirit'` or `'sprite'`. Targets are the tokens the current user targets.

| Function                                           | Returns                                                  | Description                                                                                                                                         |
| -------------------------------------------------- | -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `rolls.skill(actor, skillName)`                    | `Promise<void>`                                          | Opens the roll dialog for the skill item named `skillName`. Does nothing if the actor has no such skill.                                            |
| `rolls.free()`                                     | `Promise<void>`                                          | Opens a roll dialog for a freely chosen pool, without an actor.                                                                                     |
| `rolls.action(actor, label, dice)`                 | `Promise<void>`                                          | Opens a roll dialog for `dice` dice with `label` as the roll name; an `sr4.action.*` key is localized in the title.                                 |
| `rolls.matrixAction(actor, label, dice, category)` | `Promise<void>`                                          | Like `action`, and offers the hot sim bonus, for `RIGGING` also the control rig bonus. `category` is one of `ACTION_CATEGORIES`.                    |
| `rolls.ACTION_CATEGORIES`                          | `string[]`                                               | Categories of action items that roll as matrix actions: `MATRIX`, `RIGGING`.                                                                        |
| `combat.attack(actor, weapon)`                     | `Promise<boolean>`                                       | Opens the ranged or melee attack dialog with the skill the weapon names. Resolves to `false` without a dialog if the actor has no such skill.       |
| `combat.reload(actor, weaponId)`                   | `Promise<void>`                                          | Reloads the weapon. Does nothing if it has no ammunition store or is full.                                                                          |
| `magic.castSpell(actor, spell)`                    | `Promise<void>`                                          | Casts the spell: force, targets, resistance and drain.                                                                                              |
| `summoning.summon(actor, entityType)`              | `Promise<void>`                                          | Summons a spirit or compiles a sprite.                                                                                                              |
| `summoning.summonWatcher(actor)`                   | `Promise<void>`                                          | Summons a watcher spirit.                                                                                                                           |
| `summoning.bind(actor, target)`                    | `Promise<void>`                                          | Binds the spirit or registers the sprite `target`; for one already bound, adds services or tasks.                                                   |
| `summoning.bindTargeted(actor, entityType)`        | `Promise<void>`                                          | Like `bind` for the first target of `entityType` that belongs to the actor; warns if there is none.                                                 |
| `summoning.dismiss(actor, entityType)`             | `Promise<void>`                                          | Banishes the first targeted spirit or decompiles the first targeted sprite.                                                                         |
| `resonance.thread(actor)`                          | `Promise<void>`                                          | Threads one of the actor's complex forms.                                                                                                           |
| `matrix.attack(actor)`                             | `Promise<void>`                                          | Starts cybercombat against the targets. Does nothing while the cybercombat workflow setting is off.                                                 |
| `matrix.jackOut(actor)`                            | `Promise<void>`                                          | Lets a jammed actor try to jack out against the IC that jams it. Does nothing if the actor is not jammed.                                           |
| `rigging.openDroneAttack(vehicle, weapon)`         | `Promise<void>`                                          | Opens the attack dialog of a vehicle with the pool of its control mode. Warns if the mode needs a rigger and none is linked.                        |
| `rigging.openDroneRoll(vehicle, action)`           | `Promise<void>`                                          | Opens the drone test dialog for `action`, e.g. `'maneuvering'`, `'perception'` or `'infiltration'`.                                                 |
| `rigging.CONTROL_MODES`                            | `string[]`                                               | Control modes of a vehicle: `autonomous`, `remote`, `jumped`.                                                                                       |
| `initiative.availableRealms(actor)`                | `string[]`                                               | The realms the actor can act in: `physical`, then `matrix` and `astral` where it has access.                                                        |
| `initiative.combatantRealm(combatant)`             | `string`                                                 | The realm the combatant acts in, falling back to its actor's realm, then `physical`.                                                                |
| `initiative.REALMS`                                | `string[]`                                               | All realms: `physical`, `matrix`, `astral`.                                                                                                         |
| `linkedActors.find(ownerUuid)`                     | `Actor[]`                                                | The spirits, sprites and vehicles in `game.actors` linked to the owner with `ownerUuid`.                                                            |
| `linkedActors.confirmAndUnlink(actor)`             | `Promise<boolean>`                                       | Asks the user, then removes the link of a spirit, sprite or vehicle to its owner. Resolves to whether it was removed.                               |
| `linkedActors.ownerLinkField(actorType)`           | `string \| undefined`                                    | The field that holds the owner's UUID for the actor type, e.g. to spot a link change in `updateActor`. `undefined` for types that cannot be linked. |
| `effects.templates()`                              | `Array<{ key, name, img, changes, duration, statuses }>` | The built-in effect templates, then the world ones by name. Names are localized.                                                                    |

```js
const api = game.system.api;
if (!(await api.combat.attack(actor, weapon))) {
  ui.notifications.warn(`${actor.name} has no skill for ${weapon.name}`);
}
```

### Reading actors and items

Plain data for display, e.g. in a token HUD, so modules need not read `actor.system` or `item.system`, whose shape may change at any time. Namespaces `actors` and `items`. Every result is frozen and built anew on each call.

`actors.status(actor)` returns, for every actor type:

| Field           | Type                                              | Description                                                                                                               |
| --------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `realm`         | `string`                                          | One of `initiative.REALMS`, `physical` if unset.                                                                          |
| `technomancer`  | `boolean`                                         | Whether the actor is a technomancer.                                                                                      |
| `jammed`        | `boolean`                                         | Whether IC jams the actor in the matrix, see `matrix.jackOut`.                                                            |
| `armor`         | `{ ballistic, impact } \| null`                   | Worn armor after stacking. `null` for vehicles and actors without body armor; vehicle armor is in `actors.vehicle`.       |
| `monitors`      | `{ [track]: { value, max } }`                     | The condition monitors the actor has: `physical`, `stun`, `matrix`. Vehicles only have `physical`, devices only `matrix`. |
| `edge`          | `{ current, max } \| null`                        | Edge of characters, NPCs, spirits and sprites; `null` for vehicles and devices.                                           |
| `linkedToOwner` | `boolean`                                         | Whether a spirit or sprite has an owner or a vehicle has a rigger, see `linkedActors.ownerLinkField`.                     |
| `bond`          | `{ bound, services } \| { bound, tasks } \| null` | Whether a spirit is bound and the services it owes, or a sprite is registered and the tasks it owes; else `null`.         |

| Function                       | Returns          | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ------------------------------ | ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `actors.status(actor)`         | `object`         | See above.                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `actors.vehicle(actor)`        | `object \| null` | `{ controlMode, body, pilot, armor, sensor, handling, speed, accel, response }` of a vehicle, with its mods applied. `controlMode` is one of `rigging.CONTROL_MODES`. `null` for other actors.                                                                                                                                                                                                                                                                                    |
| `actors.attribute(actor, key)` | `number`         | The current value of an attribute, `key` from `import.vocabulary.attributes`, e.g. `'BODY'`. Throws a `TypeError` for other keys.                                                                                                                                                                                                                                                                                                                                                 |
| `items.weapon(item)`           | `object \| null` | `{ kind, damage, damageType, ap, attackSkill, equipped, ammo, reach }` of a ranged or melee weapon, with mods and loaded ammunition applied. `kind` is `'ranged'` or `'melee'`, `attackSkill` is from `import.vocabulary.attackSkills`. `ammo` is `{ current, max }` for a ranged weapon with an ammunition store, else `null`; `reach` is `null` for ranged weapons.                                                                                                             |
| `items.skill(item)`            | `object \| null` | `{ type, category, rating, attribute, label, specialization, group }` of a skill. `label` and `specialization` are localization keys or empty.                                                                                                                                                                                                                                                                                                                                    |
| `items.spell(item)`            | `object \| null` | `{ category, type, combatType, range, duration, dv, damageType, element, area }` of a spell. `category`, `type`, `combatType`, `range`, `duration` and `element` are from the lists `spellCategories`, `spellTypes`, `spellCombatTypes`, `spellRanges`, `spellDurations` and `spellElements` of `import.vocabulary`, `damageType` is `PHYSICAL` or `STUN` from `damageTypes`. `dv` is the number added to half the force for the drain value, `area` whether it is an area spell. |
| `items.program(item)`          | `object \| null` | `{ category, rating, complexForm }` of a program; `complexForm` marks a technomancer's complex form.                                                                                                                                                                                                                                                                                                                                                                              |
| `items.action(item)`           | `object \| null` | `{ category, actionType, dice, linkedItemId }` of an action item. `dice` is the pool, `linkedItemId` the item the action belongs to or `null`. Roll it with `rolls.action` or, for a category in `rolls.ACTION_CATEGORIES`, `rolls.matrixAction`.                                                                                                                                                                                                                                 |
| `items.info(item)`             | `object`         | `{ description, equipped, rating, category }` of any item. `equipped` and `rating` are `null` for item types without them.                                                                                                                                                                                                                                                                                                                                                        |

Each `items` function except `info` returns `null` for items of another type.

```js
const { actors, items } = game.system.api;
const { monitors } = actors.status(actor);
const label = `${monitors.physical.value}/${monitors.physical.max}`;
const weapons = actor.items.map(items.weapon).filter(Boolean);
```

### Changing actors and items

Writes a module may do, e.g. from a token HUD, without knowing the data paths. Namespaces `actors`, `items`, `effects` and `linkedActors`. Invalid arguments reject with a `TypeError` before anything is written.

| Function                                    | Returns                       | Description                                                                                                                                                                                                                                                                                                  |
| ------------------------------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `actors.setControlMode(vehicle, mode)`      | `Promise<void>`               | Sets the control mode of a vehicle, `mode` from `rigging.CONTROL_MODES`.                                                                                                                                                                                                                                     |
| `actors.setRealm(actor, realm)`             | `Promise<boolean>`            | Moves the actor to `realm` from `initiative.availableRealms(actor)`, like the realm toggle of the combat tracker: in the active combat it sets the realm of the actor's combatant and rerolls a rolled initiative, else the actor's realm. Resolves to `false` and warns if IC jams the actor in the matrix. |
| `actors.adjustEdge(actor, operation)`       | `Promise<{ value, changed }>` | `'add'` or `'spend'` one point of current Edge, or `'reset'` it to the Edge attribute. `value` is the new current Edge; `add` at or above the Edge attribute and `spend` at 0 or below write nothing and report `changed: false`. Only for actors whose `actors.status` has `edge`.                          |
| `actors.dealDamage(actor, track, amount)`   | `Promise<void>`               | Adds the whole number `amount` to a condition monitor from `actors.status(actor).monitors`, kept between 0 and its maximum; a negative `amount` heals.                                                                                                                                                       |
| `actors.resetMonitor(actor, track)`         | `Promise<void>`               | Clears a condition monitor from `actors.status(actor).monitors`.                                                                                                                                                                                                                                             |
| `items.setEquipped(item, equipped)`         | `Promise<void>`               | Equips or unequips an item whose `items.info(item).equipped` is not `null`.                                                                                                                                                                                                                                  |
| `effects.toggle(actor, effectId)`           | `Promise<ActiveEffect>`       | Enables or disables the active effect `effectId` of the actor.                                                                                                                                                                                                                                               |
| `effects.applyTemplate(actor, key)`         | `Promise<ActiveEffect>`       | Adds a new active effect from the template with `key` from `effects.templates()`; the `builtin:` prefix may be left out. Each call adds one more, e.g. one per sustained spell.                                                                                                                              |
| `linkedActors.isLinkChange(actor, changes)` | `boolean`                     | Whether `changes` from an `updateActor` hook change what `actors.status` reports as `linkedToOwner` or `bond`. Always `false` for actor types that cannot be linked.                                                                                                                                         |

### Pools

Dice pools as the system rolls them, with their parts for a tooltip.

A pool is `{ total, parts }`, frozen. `total` is the sum of the parts, at least 0. Each part is `{ key, label, value }`: `key` names the kind of part, `label` is a localization key or a plain name, so pass it through `game.i18n.localize`, which returns a plain name unchanged. Autosofts and the command program are labeled with their name. A rigger skill is labeled with the skill's localization key (`system.label`), or with its name if it has none.

| Function                                       | Returns                              | Description                                                                                                                                                                                                                                                                                                                                  |
| ---------------------------------------------- | ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `rolls.pools.soak(actor, options?)`            | pool                                 | Damage resistance before AP. `options.armor` is `'ballistic'`, `'impact'` or `null` (default, no armor); `options.damageType` is `'physical'` (default) or `'stun'` and picks the soak bonus. Element resistance needs the incoming element and is left out.                                                                                 |
| `rolls.pools.autosoft(vehicle, item)`          | pool                                 | Pilot plus the rating of the autosoft `item`, for autonomous tests.                                                                                                                                                                                                                                                                          |
| `rigging.dronePool(vehicle, action, options?)` | `Promise<pool & { mode, warnings }>` | The pool `rigging.openDroneRoll` starts with for `action`, e.g. `'attack'`, `'maneuvering'`, `'perception'`. `mode` is the vehicle's control mode, or `autonomous` if it has no rigger. `options.melee` makes `'fullDefense'` defend against melee instead of ranged attacks. `warnings` are localization keys, e.g. for a missing autosoft. |

Part keys:

| Pool        | Keys                                                                                                                                                              |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `soak`      | `BODY` (vehicles: `body`), `armorBallistic` or `armorImpact` (vehicles: `armor`), `soakBonus`, `physicalSoakBonus` or `stunSoakBonus`. Bonuses of 0 are left out. |
| `autosoft`  | `pilot`, `autosoft`                                                                                                                                               |
| `dronePool` | Vehicle values `pilot`, `response`, `sensor`, `body`, `armor`; `autosoft`, `riggerSkill`, `command` (command program), `riggerInitiative`, `controlRig`, `hotSim` |

```js
const { rolls, actors } = game.system.api;
const soak = rolls.pools.soak(actor, { armor: 'ballistic' });
const tooltip = soak.parts
  .map((part) => `${game.i18n.localize(part.label)} ${part.value}`)
  .join(' + ');
await rolls.action(actor, 'Soak', soak.total);
const { changed } = await actors.adjustEdge(actor, 'spend');
if (!changed) ui.notifications.warn('No Edge left');
```
