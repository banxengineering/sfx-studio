"use strict";
// Small helpers shared by the preset files (game.js, combat.js, scifi.js, world.js, ...).
// Presets return plain numbers only, so the saved recipe re-renders the same sound.

const r2 = (x) => Math.round(x * 100) / 100;
const r3 = (x) => Math.round(x * 1000) / 1000;
// Clamp a time to the sound length (presets keep their shape when "length" is short).
const at = (t, L) => r3(Math.max(0, Math.min(L, t)));
const semi = (f, s) => r2(f * Math.pow(2, s / 12));

// Instant attack, curved decay to silence at "dur" (k = curvature, more negative = snappier).
const hit = (dur, k = -6, a = 0.001) => [[0, 0], [r3(a), 1, k], [r3(Math.max(a + 0.001, dur)), 0]];

// A short FM tone: ratio 2 = clean chime, 3.5 = bell.
const chime = (name, f, dur, { offset = 0, ratio = 2, index = 2, gain = 0, pan = 0 } = {}) => ({
  name, ...(offset ? { offset: r3(offset) } : {}), length: r3(dur),
  source: { type: "fm", freq: r2(f), ratio, index: [[0, index], [r3(dur), 0.1]] },
  env: hit(dur, -5, 0.002), gain: r2(gain), pan: r2(pan),
});

// Grit: a burst of crackle that thins out over "dur".
const grit = (name, offset, dur, density, decay, filter, gain, pan, att = 0.002) => ({
  name, ...(offset ? { offset } : {}),
  source: { type: "crackle", density: [[0, density], [r3(dur), r2(density * 0.1)]], decay },
  filter, env: hit(dur, -3, att), pan, gain: r2(gain),
});

// A short noise burst through one filter: clicks, cracks, slaps, taps.
const burst = (name, offset, dur, color, filter, gain, { pan = 0, k = -6, a = 0.0005, length } = {}) => ({
  name, ...(offset ? { offset: r3(offset) } : {}), ...(length ? { length: r3(length) } : {}),
  source: { type: "noise", color, stereo: false }, filter, env: hit(dur, k, a), pan: r2(pan), gain: r2(gain),
});

// A value that wanders: seeded points every "step" seconds between lo and hi (for wind, growls, engines).
const wander = (p, L, step, lo, hi) => {
  const pts = [];
  for (let t = 0; t < L + step; t += step) pts.push([r3(Math.min(L, t)), r2(p.range(lo, hi))]);
  return pts.filter((pt, i) => i === 0 || pt[0] > pts[i - 1][0]);
};

// Keep curve times from going backwards when a short length squeezes them (min length is 0.02 s).
const mono = (pts) => { let t = 0; return pts.map(([pt, ...rest]) => [(t = Math.max(t, pt)), ...rest]); };

// Hold envelope: fade in, hold, fade out (ambiences, hums, engines). Fades shrink on short sounds.
const bed = (L, fadeIn = 0.4, fadeOut = fadeIn) => {
  const a = at(Math.min(fadeIn, L * 0.25), L), r = Math.min(fadeOut, L * 0.25);
  return [[0, 0], [a, 1], [at(Math.max(a, L - r), L), 1], [L, 0]];
};

// Times spread over [from, to): n seeded, sorted.
const scatter = (p, n, from, to) => Array.from({ length: n }, () => r3(p.range(from, to))).sort((a, b) => a - b);

module.exports = { r2, r3, at, semi, hit, chime, grit, burst, wander, scatter, mono, bed };
