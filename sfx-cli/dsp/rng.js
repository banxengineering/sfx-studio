"use strict";
// Small seeded PRNG (mulberry32) plus a helper to derive independent streams
// from one recipe seed, so each layer/channel gets its own repeatable noise.

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Mix several integers into one 32-bit seed.
function deriveSeed(...parts) {
  let h = 0x811c9dc5;
  for (const p of parts) {
    h ^= (p | 0);
    h = Math.imul(h, 0x01000193);
    h ^= h >>> 13;
  }
  return h >>> 0;
}

// Convenience helpers for presets: ranges drawn from one generator.
function picker(rand) {
  return {
    rand,
    range: (lo, hi) => lo + (hi - lo) * rand(),
    int: (lo, hi) => Math.floor(lo + (hi - lo + 1) * rand()),
    pick: (list) => list[Math.floor(rand() * list.length)],
    chance: (p) => rand() < p,
  };
}

module.exports = { mulberry32, deriveSeed, picker };
