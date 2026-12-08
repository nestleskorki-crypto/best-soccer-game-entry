// A small seeded random source (mulberry32). The same seed always gives the same
// match, so a screenshot scene stages exactly the same frame every time.

/** Make a random function from a 32-bit seed. */
export function createRandom(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick a value in [min, max) from `random`. */
export function range(random, min, max) {
  return min + random() * (max - min);
}

/** Pick one item from `items` with `random`. */
export function pick(random, items) {
  return items[Math.floor(random() * items.length)];
}
