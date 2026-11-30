import { vi } from 'vitest';

/** @type {ApplicationV2Stub[]} */
export const applicationInstances = [];

export class ApplicationV2Stub {
  /**
   * @param {object} [options]
   */
  constructor(options = {}) {
    this.options = options;
    this.render = vi.fn(async () => this);
    this.close = vi.fn();
    /** @type {Array<[object, object]>} */
    this.baseRenderCalls = [];
    applicationInstances.push(this);
  }

  /**
   * @returns {string}
   */
  get title() {
    return 'base-title';
  }

  /**
   * @param {object} context
   * @param {object} options
   * @returns {void}
   */
  _onRender(context, options) {
    this.baseRenderCalls.push([context, options]);
  }
}

/**
 * @returns {void}
 */
export function installApplicationV2Stub() {
  globalThis.foundry.applications = {
    api: {
      ApplicationV2: ApplicationV2Stub,
      HandlebarsApplicationMixin: (Base) => Base,
    },
  };
}
