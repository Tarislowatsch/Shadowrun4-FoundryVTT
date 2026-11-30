/**
 * @param {unknown} err
 * @returns {string}
 */
export function errorText(err) {
  if (err instanceof Error) return err.message;
  const message = /** @type {{ message?: unknown }} */ (err)?.message;
  return typeof message === 'string' ? message : String(err);
}
