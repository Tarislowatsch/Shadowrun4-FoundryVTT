/**
 * @param {string} tagName
 * @param {string | object[]} value
 * @param {Record<string, string>} [attrs]
 * @returns {object}
 */
export function node(tagName, value, attrs = {}) {
  const attributes = Object.entries(attrs).map(([name, val]) => ({
    name,
    value: val,
  }));
  if (Array.isArray(value)) {
    return { tagName, children: value, textContent: '', attributes };
  }
  return { tagName, children: [], textContent: value, attributes };
}
