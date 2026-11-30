import { integerField, textField } from './import-item.model.js';

const fields = foundry.data.fields;

export const PLACEMENT_FIELDS = Object.freeze([
  'attachedTo',
  'installed',
  'loadedAmmo',
  'loadedRounds',
]);

export class ImportPlacement extends foundry.abstract.DataModel {
  static defineSchema() {
    return {
      attachedTo: textField(),
      installed: new fields.BooleanField({ initial: true }),
      loadedAmmo: textField(),
      loadedRounds: integerField(0, { min: 0 }),
    };
  }
}
