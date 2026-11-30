/** @type {ReadonlyArray<[mode: string, pattern: RegExp]>} */
export const NAME_VISION_PATTERNS = Object.freeze([
  ['lowLight', /low[\s-]?light|restlicht|cat'?s\s+eyes|katzenaugen/i],
  ['thermographic', /thermogra(?:ph|f)|infrared|infrarot/i],
  ['ultrasound', /ultrasound|ultraschall|sonar/i],
  ['flareCompensation', /flare\s+compensation|blitzkompensation|blendschutz/i],
]);

/**
 * @param {Iterable<string> | undefined} names
 * @returns {Record<string, boolean>}
 */
export function visionFromNames(names) {
  /** @type {Record<string, boolean>} */
  const vision = {};
  for (const name of names ?? []) {
    for (const [mode, pattern] of NAME_VISION_PATTERNS) {
      if (pattern.test(String(name))) vision[mode] = true;
    }
  }
  return vision;
}
