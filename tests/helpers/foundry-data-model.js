class DataField {
  constructor(options = {}) {
    this.options = options;
  }

  get initial() {
    const { initial } = this.options;
    return typeof initial === 'function' ? initial() : initial;
  }

  get nullable() {
    return this.options.nullable ?? false;
  }

  clean(value) {
    if (value === undefined) return this.initial;
    if (value === null) return value;
    return this.cast(value);
  }

  cast(value) {
    return value;
  }

  validate(value, path, errors) {
    if (value === undefined) {
      if (this.options.required) errors.push(`${path}: is required`);
      return;
    }
    if (value === null) {
      if (!this.nullable) errors.push(`${path}: may not be null`);
      return;
    }
    this.validateType(value, path, errors);
  }

  validateType() {}
}

class StringField extends DataField {
  get initial() {
    const initial = super.initial;
    return initial === undefined && !this.options.required ? '' : initial;
  }

  cast(value) {
    const text = String(value);
    return (this.options.trim ?? true) ? text.trim() : text;
  }

  validateType(value, path, errors) {
    if (typeof value !== 'string') {
      errors.push(`${path}: must be a string`);
      return;
    }
    const blank = this.options.blank ?? true;
    if (value === '') {
      if (!blank) errors.push(`${path}: may not be blank`);
      return;
    }
    const { choices } = this.options;
    if (choices) {
      const allowed = Array.isArray(choices) ? choices : Object.keys(choices);
      if (!allowed.includes(value)) {
        errors.push(`${path}: "${value}" is not a valid choice`);
      }
    }
  }
}

class NumberField extends DataField {
  get nullable() {
    return this.options.nullable ?? true;
  }

  cast(value) {
    let number = typeof value === 'number' ? value : Number(value);
    if (Number.isNaN(number)) return number;
    const { integer, min, max } = this.options;
    if (integer) number = Math.round(number);
    if (Number.isFinite(min)) number = Math.max(number, min);
    if (Number.isFinite(max)) number = Math.min(number, max);
    return number;
  }

  validateType(value, path, errors) {
    if (typeof value !== 'number' || Number.isNaN(value)) {
      errors.push(`${path}: must be a number`);
      return;
    }
    if (this.options.integer && !Number.isInteger(value)) {
      errors.push(`${path}: must be an integer`);
    }
    const { min, max } = this.options;
    if (min !== undefined && value < min) {
      errors.push(`${path}: must be at least ${min}`);
    }
    if (max !== undefined && value > max) {
      errors.push(`${path}: must be at most ${max}`);
    }
  }
}

class BooleanField extends DataField {
  get initial() {
    return super.initial ?? false;
  }

  cast(value) {
    if (typeof value === 'string') return value === 'true';
    if (typeof value === 'object') return false;
    return Boolean(value);
  }

  validateType(value, path, errors) {
    if (typeof value !== 'boolean') errors.push(`${path}: must be a boolean`);
  }
}

class ObjectField extends DataField {}

class SchemaField extends DataField {
  constructor(fields = {}, options = {}) {
    super(options);
    this.fields = fields;
  }

  get initial() {
    return super.initial ?? {};
  }

  clean(value) {
    const source = value === undefined ? this.initial : value;
    if (source === null || typeof source !== 'object') return source;
    return Object.fromEntries(
      Object.entries(this.fields).map(([key, field]) => [
        key,
        field.clean(source[key]),
      ])
    );
  }

  validateType(value, path, errors) {
    if (typeof value !== 'object' || Array.isArray(value)) {
      errors.push(`${path}: must be an object`);
      return;
    }
    for (const [key, field] of Object.entries(this.fields)) {
      field.validate(value[key], path ? `${path}.${key}` : key, errors);
    }
  }
}

class ArrayField extends DataField {
  constructor(element, options = {}) {
    super(options);
    this.element = element;
  }

  get initial() {
    return super.initial ?? [];
  }

  clean(value) {
    const source = value === undefined ? this.initial : value;
    if (!Array.isArray(source)) return source;
    return source.map((entry) => this.element?.clean(entry) ?? entry);
  }

  validateType(value, path, errors) {
    if (!Array.isArray(value)) {
      errors.push(`${path}: must be an array`);
      return;
    }
    value.forEach((entry, index) =>
      this.element?.validate(entry, `${path}.${index}`, errors)
    );
  }
}

class HTMLField extends StringField {}

class DataModelValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'DataModelValidationError';
  }
}

class DataModel {
  constructor(data = {}) {
    const schema = new SchemaField(this.constructor.defineSchema());
    const source = schema.clean(
      this.constructor.migrateData(foundry.utils.deepClone(data ?? {}))
    );
    const errors = [];
    schema.validate(source, '', errors);
    if (errors.length) {
      throw new DataModelValidationError(errors.join('\n'));
    }
    Object.defineProperty(this, '_source', { value: source });
    Object.assign(this, foundry.utils.deepClone(source));
  }

  static defineSchema() {
    return {};
  }

  static migrateData(source) {
    return source;
  }

  toObject() {
    return foundry.utils.deepClone(this._source);
  }
}

export const dataFields = {
  DataField,
  StringField,
  NumberField,
  BooleanField,
  HTMLField,
  ObjectField,
  SchemaField,
  ArrayField,
};

export { DataModel, DataModelValidationError };
