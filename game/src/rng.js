// rng.js — tiny seeded RNG (FNV-1a hash + xorshift32).
// The simulation never rolls dice, but decoration (grass tufts, speckles, petals)
// needs stable randomness so a screenshot renders byte-identical every time.
// Never use Math.random or Date.now in game logic or rendering.

export function hashSeed(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function makeRng(seed) {
  let s = (typeof seed === 'number' ? seed : hashSeed(String(seed))) >>> 0;
  if (s === 0) s = 0x9e3779b9;
  return function next() {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}

// Deterministic pick from a list, stable across runs for the same seed.
export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}
