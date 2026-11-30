/**
 * @param {{ commerce: { cost: number, avail: number, availability: string } }} item
 * @returns {{ cost: number, avail: number, availability: string }}
 */
export function commerceItemFields({ commerce }) {
  return {
    cost: commerce.cost,
    avail: commerce.avail,
    availability: commerce.availability,
  };
}
