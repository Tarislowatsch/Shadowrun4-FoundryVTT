// Minimal stubs for Foundry globals so source modules can be imported in Node.

import {
  dataFields,
  DataModel,
  DataModelValidationError,
} from './helpers/foundry-data-model.js';

class TypeDataModel {
  static migrateData(source) {
    return source;
  }
}
class ActiveEffect {
  static migrateData(source) {
    return source;
  }
}
class Actor {}
class FoundryGame {}

globalThis.foundry = {
  Game: FoundryGame,
  data: {
    fields: dataFields,
    validation: { DataModelValidationError },
  },
  utils: {
    deepClone: (x) => JSON.parse(JSON.stringify(x)),
    getProperty: (obj, key) => key.split('.').reduce((o, k) => o?.[k], obj),
  },
  documents: { ActiveEffect, Actor },
  abstract: { DataModel, TypeDataModel },
};

// Make `game instanceof foundry.Game` pass so getGame() doesn't throw.
globalThis.game = Object.assign(Object.create(FoundryGame.prototype), {
  i18n: {
    format: (key, params) => `${key}:${JSON.stringify(params ?? {})}`,
    localize: (key) => key,
  },
});

globalThis.CONST = {
  DOCUMENT_OWNERSHIP_LEVELS: {
    NONE: 0,
    LIMITED: 1,
    OBSERVER: 2,
    OWNER: 3,
  },
};
