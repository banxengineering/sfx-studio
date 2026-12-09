"use strict";
// Cinematic "layer" engine: renders a recipe (JSON) of parallel layers, each
// with a source, filters, drive, tremolo, envelope, gain and pan, then a master
// chain. Output is stereo float arrays; sfx.js writes the WAV.
//
// Recipe shape (times in seconds; any moving value is a number or a curve, see dsp/curve.js):
// {
//   "engine": "layer", "length": 4, "seed": 7, "rate": 48000, "bits": 24,
//   "layers": [{
//     "name": "sub", "offset": 0, "length": 3,
//     "source": { "type": "sine", "freq": [[0,90],[1.2,32]] },
//     "filter": { "type": "lp", "cutoff": 800, "q": 0.7, "slope": 24 },   // or a list of filters
//     "drive": 0.3, "am": { "rate": [[0,2],[4,16]], "depth": 0.5 },
//     "env": [[0,0],[0.005,1],[1.5,0,-4]], "gain": -3, "pan": 0
//   }],
//   "master": ["gain 3", "limit -1"]
// }

const curve = require("../dsp/curve");
const osc = require("../dsp/osc");
const { noise } = require("../dsp/noise");
const { svf } = require("../dsp/filter");
const mix = require("../dsp/mix");
const { mulberry32, deriveSeed } = require("../dsp/rng");

const SOURCE_TYPES = ["sine", "triangle", "saw", "square", "supersaw", "fm", "metallic", "noise"];
const LAYER_KEYS = new Set(["name", "offset", "length", "source", "filter", "drive", "am", "env", "gain", "pan", "mute", "fx"]);

function renderSource(src, n, rate, seed, where) {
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
    case "noise":
      return noise(n, src.color, src.stereo !== false, deriveSeed(seed, 2), deriveSeed(seed, 3));
    default:
      throw new Error(`${where}: unknown source type "${type}" (${SOURCE_TYPES.join(", ")})`);
  }
}

function renderLayer(layer, idx, recipe, rate, total, notes) {
  const where = `layer ${idx + 1}${layer.name ? ` "${layer.name}"` : ""}`;
  for (const k of Object.keys(layer)) if (!LAYER_KEYS.has(k)) notes.push(`${where}: unknown key "${k}" ignored`);
  if (layer.fx && layer.fx.length) notes.push(`${where}: "fx" isn't supported yet (FX chain comes next); skipped`);
  const offset = Math.max(0, layer.offset || 0);
  const start = Math.round(offset * rate);
  const n = Math.max(0, Math.min(total - start, Math.round((layer.length !== undefined ? layer.length : recipe.length - offset) * rate)));
  if (n === 0) { notes.push(`${where}: starts after the sound ends; skipped`); return null; }
  const seed = deriveSeed(recipe.seed || 0, idx + 1);

  let { L, R } = renderSource(layer.source, n, rate, seed, where);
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
  const panned = mix.applyPan(outL, outR, pan);
  return { start, L: panned.L, R: panned.R };
}

// Master ops are short strings: "gain -3", "limit -1 release=120", "normalize -1".
function runMaster(ops, L, R, rate, notes) {
  let leveled = false;
  for (const op of ops) {
    const [name, ...args] = String(op).trim().split(/\s+/);
    const pos = args.filter((a) => !a.includes("=")).map(Number);
    const kv = Object.fromEntries(args.filter((a) => a.includes("=")).map((a) => a.split("=")));
    switch (name) {
      case "gain": mix.scale(L, R, mix.dbToGain(pos[0] || 0)); break;
      case "normalize": mix.normalize(L, R, pos.length ? pos[0] : -1); leveled = true; break;
      case "limit": {
        const reduced = mix.limit(L, R, pos.length ? pos[0] : -1, kv.release ? +kv.release : 80, rate);
        if (reduced > 0.25) notes.push(`limiter worked on ${Math.round(reduced * 100)}% of the sound; lower the master gain if it sounds squashed`);
        leveled = true; break;
      }
      default: notes.push(`master: "${op}" isn't supported yet (FX chain comes next); skipped`);
    }
  }
  return leveled;
}

function renderRecipe(recipe) {
  const notes = [];
  if (!recipe || recipe.engine !== "layer") throw new Error('recipe needs "engine": "layer"');
  if (!(recipe.length > 0) || recipe.length > 120) throw new Error('recipe "length" must be between 0 and 120 seconds');
  if (!Array.isArray(recipe.layers) || recipe.layers.length === 0) throw new Error('recipe needs at least one entry in "layers"');
  const rate = recipe.rate || 48000;
  if (![22050, 32000, 44100, 48000, 88200, 96000].includes(rate)) throw new Error(`unsupported rate ${rate}`);
  const total = Math.round(recipe.length * rate);
  const L = new Float64Array(total), R = new Float64Array(total);

  recipe.layers.forEach((layer, i) => {
    if (layer.mute) return;
    const out = renderLayer(layer, i, recipe, rate, total, notes);
    if (!out) return;
    for (let k = 0; k < out.L.length; k++) { L[out.start + k] += out.L[k]; R[out.start + k] += out.R[k]; }
  });

  for (let i = 0; i < total; i++) {
    if (!Number.isFinite(L[i])) L[i] = 0;
    if (!Number.isFinite(R[i])) R[i] = 0;
  }
  if (mix.peakOf(L, R) === 0) throw new Error("the recipe rendered as silence (check env and gain values)");

  const master = recipe.master !== undefined ? recipe.master : ["normalize -1"];
  const leveled = runMaster(master, L, R, rate, notes);
  if (!leveled && mix.peakOf(L, R) > mix.dbToGain(-0.3)) {
    mix.limit(L, R, -0.3, 80, rate);
    notes.push("output would clip; added a safety limiter at -0.3 dB (add \"limit\" or \"normalize\" to master)");
  }
  mix.edgeFades(L, R, rate);
  return { L, R, rate, bits: recipe.bits || 24, notes };
}

module.exports = { renderRecipe, SOURCE_TYPES };
