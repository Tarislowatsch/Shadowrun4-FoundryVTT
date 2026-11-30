/**
 * @param {...Record<string, Readonly<Record<string, unknown>>>} groups
 * @returns {Record<string, Readonly<Record<string, unknown>>>}
 */
export function mergeNamespaces(...groups) {
  /** @type {Record<string, Readonly<Record<string, unknown>>>} */
  const merged = {};
  for (const group of groups) {
    for (const [name, namespace] of Object.entries(group)) {
      const existing = merged[name] ?? {};
      const duplicate = Object.keys(namespace).find((key) =>
        Object.hasOwn(existing, key)
      );
      if (duplicate) {
        throw new Error(`Duplicate API entry: ${name}.${duplicate}`);
      }
      merged[name] = Object.freeze({ ...existing, ...namespace });
    }
  }
  return merged;
}
