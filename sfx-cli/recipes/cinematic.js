"use strict";
// Built-in cinematic presets. Each one turns (seed, options) into a concrete
// recipe for engines/layer.js, picking values from musical ranges so every
// seed sounds different but in the same family. The returned recipe holds only
// fixed numbers, so the saved .recipe.json re-renders the same sound exactly.
//
// Options: length (seconds), intensity (0..1, default 0.6), pitch (semitones, -24..24, default 0).

const { mulberry32, picker } = require("../dsp/rng");

const r2 = (x) => Math.round(x * 100) / 100;
const r3 = (x) => Math.round(x * 1000) / 1000;

const PRESETS = {
  // Trailer sub drop: a pitched-down sine with a noise punch, a click for
  // small speakers, and a long dark rumble tail.
  sub_boom: {
    length: 3,
    describe: "deep trailer sub drop: falling sine, punchy noise hit, long rumble tail",
    build(p, L, I) {
      const f0 = r2(p.range(70, 110)), f1 = r2(p.range(28, 38)), drop = r3(p.range(0.5, 1.1));
      const decay = r3(L * p.range(0.85, 0.98));
      return {
        layers: [
          { name: "sub", source: { type: "sine", freq: [[0, f0], [drop, f1]] },
            env: [[0, 0], [0.003, 1], [r3(0.05 + 0.1 * I), 1, -3.5], [decay, 0]],
            drive: r2(0.15 + 0.35 * I), gain: 0 },
          { name: "body", source: { type: "triangle", freq: [[0, r2(f0 * 2)], [drop, r2(f1 * 2)]] },
            filter: { type: "lp", cutoff: 500, q: 0.7 },
            env: [[0, 0], [0.002, 1, -5], [r3(p.range(0.35, 0.6)), 0]], gain: -12 },
          { name: "punch", source: { type: "noise", color: "pink" },
            filter: { type: "lp", cutoff: [[0, r2(p.range(5000, 9000))], [r3(p.range(0.1, 0.2)), 220]], q: 0.8, slope: 24 },
            env: [[0, 0], [0.001, 1, -6], [r3(p.range(0.2, 0.35)), 0]], gain: r2(-10 + 4 * I),
            fx: [`reverb hall wet=${r2(p.range(0.25, 0.45))} size=${r2(p.range(0.8, 0.9))} lowcut=200`] },
          { name: "click", source: { type: "noise", color: "white", stereo: false },
            filter: { type: "hp", cutoff: 2500, q: 0.7 },
            env: [[0, 1, -4], [0.012, 0]], gain: -18 },
          { name: "rumble", source: { type: "noise", color: "brown" },
            filter: { type: "lp", cutoff: [[0, 260], [L, 60]], q: 0.9, slope: 24 },
            env: [[0, 0], [r3(p.range(0.03, 0.08)), 1, -2], [L, 0]], gain: r2(p.range(-12, -8)) },
        ],
        master: ["eq lowcut 22", "normalize -6", `gain ${r2(3 + 4 * I)}`, "limit -1 release=150"],
      };
    },
  },

  // Noise riser: band-passed noise sweeping up with rising resonance, an airy
  // high layer panning across, a low swell, and pulses that speed up.
  riser_noise: {
    length: 4,
    describe: "rising noise sweep with speeding pulses, lands hard at the end",
    build(p, L, I) {
      const end = r3(L - 0.02);
      const dir = p.chance(0.5) ? 1 : -1;
      const pulse = p.chance(0.75);
      return {
        layers: [
          { name: "sweep", source: { type: "noise", color: "white" },
            filter: { type: "bp", cutoff: [[0, r2(p.range(250, 500))], [end, r2(p.range(7000, 11000))]],
              q: [[0, 0.8], [end, r2(2.5 + 3 * I)]] },
            ...(pulse ? { am: { rate: [[0, r2(p.range(2, 4))], [end, r2(p.range(14, 22))]],
              depth: [[0, 0], [r3(L * 0.4), 0.25], [end, r2(0.4 + 0.3 * I)]] } } : {}),
            env: [[0, 0, r2(p.range(2, 3.5))], [end, 1], [L, 0]], gain: 0 },
          { name: "air", source: { type: "noise", color: "pink" },
            filter: { type: "hp", cutoff: [[0, 3000], [end, 12000]], q: 0.7 },
            env: [[0, 0, 3], [end, 1], [L, 0]], gain: -8,
            pan: [[0, -0.6 * dir], [end, 0.6 * dir]] },
          { name: "swell", source: { type: "noise", color: "pink" },
            filter: [{ type: "lp", cutoff: [[0, 150], [end, r2(p.range(1200, 2500))]], q: 1.2 },
              { type: "hp", cutoff: 90, q: 0.7, slope: 24 }],
            env: [[0, 0, 2], [end, 1], [L, 0]], gain: r2(-12 + 4 * I) },
        ],
        master: [`reverb hall wet=${r2(p.range(0.2, 0.35))} lowcut=250`, "normalize -1"],
      };
    },
  },
};

// Shift every oscillator frequency and filter cutoff by a number of semitones.
// Values may be numbers or curves [[t, v, shape?], ...]; results stay plain numbers.
function transpose(layers, semitones) {
  const k = Math.pow(2, semitones / 12);
  const shift = (v, lo, hi) => {
    const f = (x) => Math.round(Math.max(lo, Math.min(hi, x * k)) * 100) / 100;
    return Array.isArray(v) ? v.map((pt) => [pt[0], f(pt[1]), ...pt.slice(2)]) : typeof v === "number" ? f(v) : v;
  };
  for (const layer of layers) {
    if (layer.source && layer.source.freq !== undefined) layer.source.freq = shift(layer.source.freq, 10, 20000);
    const filters = layer.filter ? (Array.isArray(layer.filter) ? layer.filter : [layer.filter]) : [];
    for (const f of filters) if (f.cutoff !== undefined) f.cutoff = shift(f.cutoff, 20, 20000);
  }
}

function build(name, seed, opts = {}) {
  const preset = PRESETS[name];
  if (!preset) return null;
  const length = opts.length !== undefined ? +opts.length : preset.length;
  if (!(length > 0.1 && length <= 60)) throw new Error("--length must be between 0.1 and 60 seconds");
  const intensity = Math.max(0, Math.min(1, opts.intensity !== undefined ? +opts.intensity : 0.6));
  const p = picker(mulberry32(seed));
  const body = preset.build(p, length, intensity);
  const pitch = opts.pitch !== undefined ? +opts.pitch : 0;
  if (!(pitch >= -24 && pitch <= 24)) throw new Error("--pitch must be between -24 and 24 semitones");
  if (pitch) transpose(body.layers, pitch);
  return { engine: "layer", length, seed, rate: 48000, bits: 24, ...body };
}

module.exports = { PRESETS, build, names: Object.keys(PRESETS) };
