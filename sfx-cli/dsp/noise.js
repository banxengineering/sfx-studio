"use strict";
// Noise sources: white, pink (-3 dB/octave), brown (-6 dB/octave).
// Never loops (each sample comes from a seeded PRNG), unlike retro synths.

const { mulberry32 } = require("./rng");

function white(n, rand) {
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++) out[i] = rand() * 2 - 1;
  return out;
}

// Pink noise: white noise through a bank of parallel one-pole lowpass filters
// at spread-out corner frequencies, summed (Paul Kellet's published "refined"
// method; accurate to about +-0.05 dB above 9 Hz at 44.1 kHz).
function pink(n, rand) {
  const out = new Float64Array(n);
  const poles = [0.99886, 0.99332, 0.969, 0.8665, 0.55, -0.7616];
  const gains = [0.0555179, 0.0750759, 0.153852, 0.3104856, 0.5329522, -0.016898];
  const st = new Float64Array(6);
  let prev = 0;
  for (let i = 0; i < n; i++) {
    const w = rand() * 2 - 1;
    let sum = w * 0.5362 + prev;
    for (let k = 0; k < 6; k++) { st[k] = poles[k] * st[k] + w * gains[k]; sum += st[k]; }
    prev = w * 0.115926;
    out[i] = sum * 0.11;
  }
  return out;
}

// Brown noise: leaky integration of white noise.
function brown(n, rand) {
  const out = new Float64Array(n);
  let y = 0;
  for (let i = 0; i < n; i++) {
    y = 0.998 * y + (rand() * 2 - 1) * 0.04;
    out[i] = y * 2.5;
  }
  return out;
}

const COLORS = { white, pink, brown };

// stereo = true: independent left/right noise (wide). false: identical (mono, centered).
function noise(n, color, stereo, seedL, seedR) {
  const fn = COLORS[color || "white"];
  if (!fn) throw new Error(`unknown noise color "${color}" (white, pink, brown)`);
  const L = fn(n, mulberry32(seedL));
  const R = stereo ? fn(n, mulberry32(seedR)) : L;
  return { L, R };
}

// Crackle: sparse random grains, each a tiny burst of noise that dies away in
// "decay" ms. Mostly small grains with the odd loud one. Gravel, snow, splinters,
// leaves, fire. density: grains per second (per-sample array). stereo: each grain
// lands at a random place between left and right.
function crackle(n, rate, density, decayMs, stereo, rand) {
  const L = new Float64Array(n), R = stereo ? new Float64Array(n) : L;
  const k = Math.exp(-1 / Math.max(1, decayMs * 0.001 * rate));
  let eL = 0, eR = 0;
  for (let i = 0; i < n; i++) {
    if (rand() < density[i] / rate) {
      const a = 0.15 + 0.85 * Math.pow(rand(), 2);
      if (stereo) {
        const q = rand();
        eL = Math.max(eL, a * Math.sqrt(1 - q)); eR = Math.max(eR, a * Math.sqrt(q));
      } else eL = Math.max(eL, a);
    }
    L[i] = (rand() * 2 - 1) * eL; eL *= k;
    if (stereo) { R[i] = (rand() * 2 - 1) * eR; eR *= k; }
  }
  return { L, R };
}

module.exports = { noise, crackle, COLORS: Object.keys(COLORS) };
