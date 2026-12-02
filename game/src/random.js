// A small seeded random generator (mulberry32), so a screenshot scene staged
// from a fixed seed always plays out the same way. Every roll the game makes
// comes through one of these; the game never calls Math.random().

export function createRandom(seed) {
  let state = seed >>> 0;
  if (state === 0) state = 0x9e3779b9;
  return function random() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** A roll in [min, max) from a seeded generator. */
export function range(random, min, max) {
  return min + random() * (max - min);
}

/** Pick one entry of an array from a seeded generator. */
export function pick(random, list) {
  return list[Math.floor(random() * list.length)];
}
