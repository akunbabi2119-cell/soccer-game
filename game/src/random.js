// A tiny seeded random generator (mulberry32). Every random choice in the match
// — crowd dots, kickoff wobble, keeper dives — comes from one of these, seeded
// from the URL, so the same seed always replays the same match.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Integer in [min, max] from the given generator. */
export function rangeInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/** A value in [min, max) from the given generator. */
export function rangeFloat(rng, min, max) {
  return min + rng() * (max - min);
}

/** Pick one element of `items` using the given generator. */
export function pick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}
