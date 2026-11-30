import { ImportActor, importActorSchema } from './import-character.model.js';
import { integerField, textField } from './import-item.model.js';

const fields = foundry.data.fields;

export class ImportSpirit extends ImportActor {
  static defineSchema() {
    return {
      ...importActorSchema('spirit'),
      spiritType: textField(),
      force: integerField(1, { min: 1 }),
      services: integerField(0, { min: 0 }),
      bound: new fields.BooleanField({ initial: false }),
      notes: textField(),
    };
  }
}

export class ImportSprite extends ImportActor {
  static defineSchema() {
    return {
      ...importActorSchema('sprite'),
      spriteType: textField(),
      rating: integerField(1, { min: 1 }),
      tasks: integerField(0, { min: 0 }),
      registered: new fields.BooleanField({ initial: false }),
      notes: textField(),
    };
  }
}

export class ImportVehicle extends ImportActor {
  static defineSchema() {
    return {
      ...importActorSchema('vehicle'),
      vehicleType: textField(),
      body: integerField(3, { min: 0 }),
      pilot: integerField(1, { min: 0 }),
      response: integerField(1, { min: 0 }),
      armor: integerField(0, { min: 0 }),
      sensor: integerField(1, { min: 0 }),
      handling: integerField(3),
      speed: integerField(3, { min: 0 }),
      accel: integerField(2, { min: 0 }),
      commerce: new fields.SchemaField({
        cost: integerField(0, { min: 0 }),
        availability: textField(),
      }),
    };
  }
}
