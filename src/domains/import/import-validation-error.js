export class ImportValidationError extends Error {
  /**
   * @param {string} itemName
   * @param {string} message
   * @param {unknown} [cause]
   */
  constructor(itemName, message, cause) {
    super(`Invalid import item "${itemName}": ${message}`, { cause });
    this.name = 'ImportValidationError';
    this.itemName = itemName;
  }
}
