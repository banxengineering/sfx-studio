"use strict";
// Cinematic "layer" engine: renders a recipe (JSON) of parallel layers, each
// with a source, filters, drive, tremolo, envelope, gain and pan, then a master
// chain. Output is stereo float arrays; sfx.js writes the WAV.
//
// Recipe shape (times in seconds; any moving value is a number or a curve, see dsp/curve.js):
// {
//   "engine": "layer", "length": 4, "tail": 2, "seed": 7, "rate": 48000, "bits": 24,
//   "layers": [{
//     "name": "sub", "offset": 0, "length": 3,
//     "source": { "type": "sine", "freq": [[0,90],[1.2,32]] },
//               // crackle: { "type": "crackle", "density": 800 (grains/s, curve), "decay": 2 (ms), "stereo": true }
//               // shepard: { "type": "shepard", "low": 40, "octaves": 6, "speed": 0.5 (octaves/s, curve), "wave": "sine"|"saw" }
//               // sample: { "type": "sample", "file": "samples/hit.wav", "trim": 0 (s skipped), "speed": 1 (curve, 2 = octave up), "reverse": false }
//               //   the audio is passed in: renderRecipe(recipe, { samples: { "samples/hit.wav": { channels, rate } } })
//     "filter": { "type": "lp", "cutoff": 800, "q": 0.7, "slope": 24 },   // or a list of filters
//     "drive": 0.3, "am": { "rate": [[0,2],[4,16]], "depth": 0.5 },
//     "env": [[0,0],[0.005,1],[1.5,0,-4]], "gain": -3, "pan": 0
//   }],
//   "master": ["gain 3", "limit -1"]
// }

const curve = require("../dsp/curve");
const osc = require("../dsp/osc");
const { noise, crackle } = require("../dsp/noise");
const { svf } = require("../dsp/filter");
const mix = require("../dsp/mix");
const { mulberry32, deriveSeed } = require("../dsp/rng");
const fx = require("../dsp/fx");

const SOURCE_TYPES = ["sine", "triangle", "saw", "square", "supersaw", "fm", "metallic", "shepard", "noise", "crackle", "sample"];
const LAYER_KEYS = new Set(["name", "offset", "length", "source", "filter", "drive", "am", "env", "gain", "pan", "mute", "fx"]);

function renderSource(src, n, rate, seed, where, samples) {
  if (!src || typeof src !== "object") throw new Error(`${where}: "source" is missing`);
  const type = src.type;
  const f = (key, def, exp = true) => curve.render(src[key] !== undefined ? src[key] : def, n, rate, `${where}.source.${key}`, { exp });
  const rand = mulberry32(deriveSeed(seed, 1));
  switch (type) {
    case "sine": return osc.sine(f("freq", 220), rate, src.phase || 0);
    case "triangle": return osc.triangle(f("freq", 220), rate, src.phase || 0);
    case "saw": return osc.saw(f("freq", 220), rate, src.phase || 0);
    case "square": return osc.square(f("freq", 220), f("pw", 0.5, false), rate, src.phase || 0);
    case "supersaw":
      return osc.supersaw(f("freq", 110), rate, { voices: src.voices, detune: src.detune, spread: src.spread }, rand);
    case "fm": return osc.fm(f("freq", 110), f("ratio", 2, false), f("index", 2, false), rate);
    case "metallic": return osc.metallic(f("freq", 540), rate, rand);
    case "shepard": {
      if (src.wave !== undefined && !["sine", "saw"].includes(src.wave)) throw new Error(`${where}.source.wave: "sine" or "saw"`);
      const low = src.low !== undefined ? +src.low : 40;
      if (!(low >= 10 && low <= 2000)) throw new Error(`${where}.source.low: between 10 and 2000 Hz`);
      return osc.shepard(n, rate, { low, octaves: src.octaves, wave: src.wave }, f("speed", 0.5, false), rand);
    }
    case "crackle": {
      const decay = src.decay !== undefined ? +src.decay : 2;
      if (!(decay >= 0.1 && decay <= 50)) throw new Error(`${where}.source.decay: between 0.1 and 50 ms`);
      return crackle(n, rate, f("density", 800, false), decay, src.stereo !== false, mulberry32(deriveSeed(seed, 4)));
    }
    case "sample": return playSample(src, n, rate, f("speed", 1, false), samples, where);
    case "noise":
      return noise(n, src.color, src.stereo !== false, deriveSeed(seed, 2), deriveSeed(seed, 3));
    default:
      throw new Error(`${where}: unknown source type "${type}" (${SOURCE_TYPES.join(", ")})`);
  }
}

// Plays decoded audio at a (moving) speed with linear interpolation; silence after its end.
function playSample(src, n, rate, speed, samples, where) {
  const pcm = samples && samples[src.file];
  if (!pcm) throw new Error(`${where}.source: sample "${src.file}" is not loaded`);
  const a = pcm.channels[0], b = pcm.channels[1] || a, len = a.length;
  const trim = src.trim !== undefined ? +src.trim : 0;
  if (!(trim >= 0)) throw new Error(`${where}.source.trim: 0 or more seconds`);
  const L = new Float64Array(n), R = b === a ? L : new Float64Array(n);
  const step = pcm.rate / rate, rev = !!src.reverse;
  let pos = trim * pcm.rate;
  for (let i = 0; i < n && pos < len - 1; i++) {
    const i0 = Math.floor(pos), t = pos - i0;
    const j0 = rev ? len - 1 - i0 : i0, j1 = rev ? j0 - 1 : j0 + 1;
    L[i] = a[j0] + (a[j1] - a[j0]) * t;
    if (R !== L) R[i] = b[j0] + (b[j1] - b[j0]) * t;
    pos += Math.max(0.05, Math.min(16, speed[i])) * step;
  }
  return { L, R };
}

// Every sample file a recipe uses (for loaders: sfx.js, the UI server).
function sampleFiles(recipe) {
  return [...new Set((recipe.layers || []).map((l) => l.source).filter((s) => s && s.type === "sample").map((s) => String(s.file)))];
}

function renderLayer(layer, idx, recipe, rate, total, notes, samples) {
  const where = `layer ${idx + 1}${layer.name ? ` "${layer.name}"` : ""}`;
  for (const k of Object.keys(layer)) if (!LAYER_KEYS.has(k)) notes.push(`${where}: unknown key "${k}" ignored`);
  let steps;
  try { steps = fx.parse(layer.fx); } catch (e) { throw new Error(`${where}.fx: ${e.message}`); }
  const offset = Math.max(0, layer.offset || 0);
  const start = Math.round(offset * rate);
  const n = Math.max(0, Math.min(total - start, Math.round((layer.length !== undefined ? layer.length : recipe.length - offset) * rate)));
  if (n === 0) { notes.push(`${where}: starts after the sound ends; skipped`); return null; }
  const seed = deriveSeed(recipe.seed || 0, idx + 1);

  let { L, R } = renderSource(layer.source, n, rate, seed, where, samples);
  const stereo = L !== R;

  const filters = layer.filter ? (Array.isArray(layer.filter) ? layer.filter : [layer.filter]) : [];
  filters.forEach((flt, fi) => {
    const fw = `${where}.filter${filters.length > 1 ? `[${fi}]` : ""}`;
    const cut = curve.render(flt.cutoff !== undefined ? flt.cutoff : 1000, n, rate, `${fw}.cutoff`, { exp: true });
    const q = curve.render(flt.q !== undefined ? flt.q : 0.707, n, rate, `${fw}.q`);
    L = svf(L, flt.type || "lp", cut, q, rate, flt.slope || 12);
    R = stereo ? svf(R, flt.type || "lp", cut, q, rate, flt.slope || 12) : L;
  });

  if (layer.drive !== undefined) {
    const d = curve.render(layer.drive, n, rate, `${where}.drive`);
    L = mix.drive(L, d);
    R = stereo ? mix.drive(R, d) : L;
  }

  // Envelope, tremolo and gain combine into one per-sample gain.
  const g = layer.env !== undefined ? curve.render(layer.env, n, rate, `${where}.env`) : new Float64Array(n).fill(1);
  if (layer.am) {
    const ar = curve.render(layer.am.rate !== undefined ? layer.am.rate : 4, n, rate, `${where}.am.rate`, { exp: true });
    const ad = curve.render(layer.am.depth !== undefined ? layer.am.depth : 0.5, n, rate, `${where}.am.depth`);
    let ph = 0;
    for (let i = 0; i < n; i++) {
      g[i] *= 1 - Math.max(0, Math.min(1, ad[i])) * (0.5 - 0.5 * Math.cos(2 * Math.PI * ph));
      ph += ar[i] / rate; ph -= Math.floor(ph);
    }
  }
  const gainDb = curve.render(layer.gain !== undefined ? layer.gain : 0, n, rate, `${where}.gain`);
  for (let i = 0; i < n; i++) g[i] *= mix.dbToGain(gainDb[i]);

  const outL = new Float64Array(n), outR = new Float64Array(n);
  for (let i = 0; i < n; i++) { outL[i] = L[i] * g[i]; outR[i] = R[i] * g[i]; }
  const pan = curve.render(layer.pan !== undefined ? layer.pan : 0, n, rate, `${where}.pan`);
  let out = mix.applyPan(outL, outR, pan);
  // Layer effects run after pan, so a reverb follows where the layer sits.
  // Length-changing effects (pitch, pad) are cut or padded back to the layer length.
  if (steps.length) {
    try { out = fx.run(steps, out.L, out.R, rate); } catch (e) { throw new Error(`${where}.fx: ${e.message}`); }
    const fit = (x) => { if (x.length === n) return x; const y = new Float64Array(n); y.set(x.subarray(0, n)); return y; };
    out = { L: fit(out.L), R: fit(out.R) };
  }
  return { start, L: out.L, R: out.R };
}

// The master chain uses the same effects as layers ("reverb hall wet=0.3",
// "limit -1", ...). The sound keeps the recipe length: give reverb room by
// making "length" long enough.
function runMaster(ops, L, R, rate, notes) {
  const steps = fx.parse(ops);
  const out = fx.run(steps, L, R, rate);
  const total = L.length;
  // Shorter output is padded back; longer output (a "pad" after a reverse, so a reverb has room) is kept.
  const fit = (x) => { if (x.length >= total) return x; const y = new Float64Array(total); y.set(x); return y; };
  const res = { L: fit(out.L), R: fit(out.R === out.L ? Float64Array.from(out.L) : out.R) };
  const last = steps.length ? steps[steps.length - 1].name : null;
  return { ...res, leveled: steps.some((s) => fx.LEVEL_OPS.has(s.name)) && fx.LEVEL_OPS.has(last) };
}

function renderRecipe(recipe, opts = {}) {
  const notes = [];
  if (!recipe || recipe.engine !== "layer") throw new Error('recipe needs "engine": "layer"');
  if (!(recipe.length > 0) || recipe.length > 120) throw new Error('recipe "length" must be between 0 and 120 seconds');
  if (!Array.isArray(recipe.layers) || recipe.layers.length === 0) throw new Error('recipe needs at least one entry in "layers"');
  const rate = recipe.rate || 48000;
  if (![22050, 32000, 44100, 48000, 88200, 96000].includes(rate)) throw new Error(`unsupported rate ${rate}`);
  // "tail": extra seconds after "length" so reverb and delay can ring out. Layers keep their own
  // lengths; only the mix gets the extra room, and silence left at the end is trimmed.
  const tail = recipe.tail !== undefined ? +recipe.tail : 0;
  if (!(tail >= 0 && tail <= 30)) throw new Error('recipe "tail" must be between 0 and 30 seconds');
  const total = Math.round((recipe.length + tail) * rate);
  let L = new Float64Array(total), R = new Float64Array(total);

  recipe.layers.forEach((layer, i) => {
    if (layer.mute) return;
    const out = renderLayer(layer, i, recipe, rate, total, notes, opts.samples);
    if (!out) return;
    for (let k = 0; k < out.L.length; k++) { L[out.start + k] += out.L[k]; R[out.start + k] += out.R[k]; }
  });

  for (let i = 0; i < total; i++) {
    if (!Number.isFinite(L[i])) L[i] = 0;
    if (!Number.isFinite(R[i])) R[i] = 0;
  }
  if (mix.peakOf(L, R) === 0) throw new Error("the recipe rendered as silence (check env and gain values)");

  const master = recipe.master !== undefined ? recipe.master : ["normalize -1"];
  let m;
  try { m = runMaster(master, L, R, rate, notes); } catch (e) { throw new Error(`master: ${e.message}`); }
  L = m.L; R = m.R;
  if (!m.leveled && mix.peakOf(L, R) > mix.dbToGain(-0.3)) {
    mix.limit(L, R, -0.3, 80, rate);
    notes.push("output would clip; added a safety limiter at -0.3 dB (add \"limit\" or \"normalize\" to master)");
  }
  if (tail > 0) ({ L, R } = trimSilence(L, R, rate, Math.round(recipe.length * rate), master));
  mix.edgeFades(L, R, rate);
  return { L, R, rate, bits: recipe.bits || 24, notes };
}

// After a tail: cut trailing near-silence (below -60 dB), never shorter than the recipe length.
// When the master chain reverses, the tail room is at the front instead: cut leading silence too.
function trimSilence(L, R, rate, minLen, master) {
  const thr = mix.dbToGain(-60), keep = Math.round(rate * 0.01);
  let end = L.length;
  while (end > minLen && Math.abs(L[end - 1]) < thr && Math.abs(R[end - 1]) < thr) end--;
  end = Math.min(L.length, Math.max(minLen, end + keep));
  let start = 0;
  if (fx.parse(master).some((s) => s.name === "reverse")) {
    while (start < end - 1 && Math.abs(L[start]) < thr && Math.abs(R[start]) < thr) start++;
    start = Math.max(0, start - keep);
  }
  return { L: L.slice(start, end), R: R.slice(start, end) };
}

// Put extra effects into a recipe's master chain, before its final limit/normalize.
function addMasterFx(recipe, chain) {
  let steps = fx.parse(chain);
  const master = (recipe.master !== undefined ? recipe.master : ["normalize -1"]).slice();
  // A reverse goes to the very front of the master: the preset's own reverb and every added
  // effect then run on the reversed sound, so their tails ring out at the end.
  if (steps.some((s) => s.name === "reverse")) {
    steps = steps.filter((s) => s.name !== "reverse");
    master.unshift("reverse");
  }
  let at = master.length;
  while (at > 0 && fx.LEVEL_OPS.has(String(master[at - 1]).trim().split(/\s+/)[0])) at--;
  master.splice(at, 0, ...steps.map((x) => x.text));
  recipe.master = master;
  // Give added reverb/delay room to ring out instead of cutting them at "length".
  const t = fx.tailSeconds(steps);
  if (t > 0) recipe.tail = Math.round(Math.max(recipe.tail || 0, t) * 100) / 100;
  roomAfterReverse(master);
  return recipe;
}

// After a "reverse" the sound ends right at the end of the buffer (the tail room moved to the front),
// so a reverb or delay that comes later would be cut off. Put silence after the last reverse for them.
function roomAfterReverse(master) {
  const names = master.map((x) => String(x).trim().split(/\s+/)[0]);
  const last = names.lastIndexOf("reverse");
  if (last < 0 || names[last + 1] === "pad") return;
  const t = fx.tailSeconds(fx.parse(master.slice(last + 1)));
  if (t > 0) master.splice(last + 1, 0, `pad ${Math.round(t * 100) / 100}`);
}

module.exports = { renderRecipe, addMasterFx, sampleFiles, SOURCE_TYPES };
