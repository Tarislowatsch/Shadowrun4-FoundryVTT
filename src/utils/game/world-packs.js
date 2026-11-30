const MIGRATED_PACK_TYPES = ['Actor', 'Item'];

/**
 * @returns {object[]}
 */
function worldDocumentPacks() {
  return (game.packs ?? []).filter(
    (pack) =>
      pack.metadata?.packageType === 'world' &&
      MIGRATED_PACK_TYPES.includes(pack.metadata?.type)
  );
}

/**
 * @returns {object[]}
 */
export function migratableWorldPacks() {
  return worldDocumentPacks().filter((pack) => !pack.locked);
}

export function warnAboutLockedWorldPacks() {
  for (const pack of worldDocumentPacks()) {
    if (!pack.locked) continue;
    console.warn(
      `SR4 | skipping locked compendium ${pack.collection}, its legacy data stays in place`
    );
  }
}
