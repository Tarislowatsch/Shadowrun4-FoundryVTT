/**
 * @param {string} [source]
 * @param {string} [page]
 * @returns {string}
 */
export function formatSource(source, page) {
  const book = (source ?? '').trim();
  const pg = (page ?? '').trim();
  if (book && pg && pg !== '0') return `${book} p. ${pg}`;
  return book;
}

/**
 * @param {{ book: string, page: string, sourceId: string }} source
 * @returns {{ source: string, sourceId: string }}
 */
export function sourceItemFields(source) {
  return {
    source: formatSource(source.book, source.page),
    sourceId: source.sourceId,
  };
}
