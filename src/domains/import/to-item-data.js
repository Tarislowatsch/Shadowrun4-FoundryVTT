import {
  ImportWeapon,
  ImportWeaponMod,
} from '@models/import/import-weapon.model.js';
import {
  ImportArmor,
  ImportArmorMod,
} from '@models/import/import-armor.model.js';
import {
  ImportAmmo,
  ImportCommlink,
  ImportFetish,
  ImportFocus,
  ImportGear,
  ImportProgram,
} from '@models/import/import-gear.model.js';
import { ImportVehicleMod } from '@models/import/import-vehicle-mod.model.js';
import { ImportImplant } from '@models/import/import-implant.model.js';
import { ImportPower, ImportSpell } from '@models/import/import-magic.model.js';
import { ImportQuality } from '@models/import/import-quality.model.js';
import { ImportMentor } from '@models/import/import-mentor.model.js';
import { ImportSkill } from '@models/import/import-skill.model.js';
import {
  ImportCritter,
  ImportMetatype,
} from '@models/import/import-template.model.js';
import { resolveImportEntry, validatedImportModel } from './import-source.js';
import { weaponItemData, weaponModItemData } from './weapon-item-data.js';
import { implantItemData } from './implant-item-data.js';
import { critterItemData, metatypeItemData } from './template-item-data.js';
import {
  mentorItemData,
  powerItemData,
  qualityItemData,
  skillItemData,
  spellItemData,
} from './magic-item-data.js';
import {
  ammoItemData,
  armorItemData,
  armorModItemData,
  commlinkItemData,
  fetishItemData,
  focusItemData,
  gearItemData,
  programItemData,
  vehicleModItemData,
} from './gear-item-data.js';

/**
 * @typedef {import('./implant-item-data.js').ImportOptions} ImportOptions
 * @typedef {import('./weapon-item-data.js').ImportedItemData} ImportedItemData
 * @typedef {typeof import('@models/import/import-item.model.js').ImportItem} ImportItemClass
 * @typedef {{ model: ImportItemClass, toData: (model: any, options: ImportOptions) => ImportedItemData }} ImportItemType
 */

/** @type {Readonly<Record<string, ImportItemType>>} */
const IMPORT_ITEM_TYPES = Object.freeze({
  weapon: { model: ImportWeapon, toData: weaponItemData },
  weaponMod: { model: ImportWeaponMod, toData: weaponModItemData },
  armor: { model: ImportArmor, toData: armorItemData },
  armorMod: { model: ImportArmorMod, toData: armorModItemData },
  vehicleMod: { model: ImportVehicleMod, toData: vehicleModItemData },
  ammo: { model: ImportAmmo, toData: ammoItemData },
  gear: { model: ImportGear, toData: gearItemData },
  commlink: { model: ImportCommlink, toData: commlinkItemData },
  focus: { model: ImportFocus, toData: focusItemData },
  fetish: { model: ImportFetish, toData: fetishItemData },
  program: { model: ImportProgram, toData: programItemData },
  implant: { model: ImportImplant, toData: implantItemData },
  spell: { model: ImportSpell, toData: spellItemData },
  power: { model: ImportPower, toData: powerItemData },
  quality: { model: ImportQuality, toData: qualityItemData },
  skill: { model: ImportSkill, toData: skillItemData },
  mentor: { model: ImportMentor, toData: mentorItemData },
  metatype: { model: ImportMetatype, toData: metatypeItemData },
  critter: { model: ImportCritter, toData: critterItemData },
});

export const IMPORT_ITEM_TYPE_KEYS = Object.freeze(
  Object.keys(IMPORT_ITEM_TYPES)
);

/**
 * @param {object} source
 * @param {ImportOptions | null} [options]
 * @returns {ImportedItemData}
 */
export function toItemData(source, options) {
  const { sourceName, entry } = resolveImportEntry(
    source,
    'itemType',
    IMPORT_ITEM_TYPES
  );
  const model = validatedImportModel(entry.model, source, sourceName);
  return entry.toData(model, options ?? {});
}
