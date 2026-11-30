/**
 * @param {Array<{ collection: string }>} list
 * @returns {Array<{ collection: string }> & { get: (id: string) => object | undefined }}
 */
export const packCollection = (list) =>
  Object.assign(list, {
    get: (id) => list.find((p) => p.collection === id),
  });
