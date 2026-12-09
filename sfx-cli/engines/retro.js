"use strict";
// Retro engine: jsfxr (../../jsfxr/sfxr.js) wrapped with seeds, parameter
// clamping, automatic fixes and an optional effects chain. Shared by the CLI
// (sfx.js) and the local UI (ui/server.js). Errors are thrown, never printed.

const fs = require("fs");
const jsfxr = require("../../jsfxr/sfxr.js");
const { Params, SoundEffect } = jsfxr;
const mixdsp = require("../dsp/mix");
const wav = require("../dsp/wav");
const fxdsp = require("../dsp/fx");

const PRESETS = ["pickupCoin", "laserShoot", "explosion", "powerUp", "hitHurt",
  "jump", "blipSelect", "synth", "tone", "click", "random"];
const ALIASES = { coin: "pickupCoin", pickup: "pickupCoin", laser: "laserShoot", shoot: "laserShoot",
  boom: "explosion", powerup: "powerUp", hit: "hitHurt", hurt: "hitHurt", blip: "blipSelect",
  select: "blipSelect" };
const WAVES = { square: 0, saw: 1, sawtooth: 1, sine: 2, noise: 3 };
const SIGNED = new Set(jsfxr.parameters.signed);
const ORDER = jsfxr.parameters.order;
const RATE = 44100;

const PARAM_HELP = {
  wave_type: "0 square, 1 sawtooth, 2 sine, 3 noise (names accepted: square/saw/sine/noise)",
  p_env_attack: "0..1 attack time (0 = instant)",
  p_env_sustain: "0..1 sustain time",
  p_env_punch: "0..1 extra volume at start of sustain (punchy)",
  p_env_decay: "0..1 decay/release time",
  p_base_freq: "0..1 start pitch (0.1 low rumble, 0.3 mid, 0.6+ high/chirpy)",
  p_freq_limit: "0..1 pitch floor; the slide stops here",
  p_freq_ramp: "-1..1 pitch slide (negative falls, positive rises)",
  p_freq_dramp: "-1..1 change of the slide over time (curves it)",
  p_vib_strength: "0..1 vibrato depth",
  p_vib_speed: "0..1 vibrato speed",
  p_arp_mod: "-1..1 sudden pitch jump amount (positive up, negative down) - the 'coin' blip",
  p_arp_speed: "0..1 when the jump happens (lower = later)",
  p_duty: "0..1 square-wave width (0 = hollow 50%, 1 = thin/nasal); square/saw only",
  p_duty_ramp: "-1..1 duty sweep",
  p_repeat_speed: "0..1 restarts the sound repeatedly (0 = off); good for alarms, engines",
  p_pha_offset: "-1..1 flanger offset",
  p_pha_ramp: "-1..1 flanger sweep",
  p_lpf_freq: "0..1 low-pass cutoff (1 = off, lower = muffled)",
  p_lpf_ramp: "-1..1 low-pass sweep",
  p_lpf_resonance: "0..1 low-pass resonance",
  p_hpf_freq: "0..1 high-pass cutoff (0 = off, higher = thinner)",
  p_hpf_ramp: "-1..1 high-pass sweep",
  sound_vol: "0..1 volume (default 0.25; above ~0.5 may clip)",
};

// ---------- seeded randomness (jsfxr uses Math.random everywhere) ----------
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function withSeed(seed, fn) {
  const orig = Math.random;
  Math.random = mulberry32(seed);
  try { return fn(); } finally { Math.random = orig; }
}
function newSeed() { return Math.floor(Math.random() * 2147483647); }

// ---------- params ----------
function resolvePreset(name) {
  const n = String(name || "").toLowerCase();
  return ALIASES[n] || PRESETS.find((p) => p.toLowerCase() === n) || null;
}

function presetParams(preset, seed) {
  return withSeed(seed, () => { const q = new Params(); q.sound_vol = 0.25; return q[preset](); });
}

function mutateParams(p, seed, amount = 1) {
  withSeed(seed, () => { for (let k = 0; k < amount; k++) p.mutate(); });
  delete p.p_vib_delay; // jsfxr's mutate touches a param that doesn't exist
  return p;
}

function fromJSON(obj) { return new Params().fromJSON(obj); }

function clampParams(p, notes) {
  for (const k of Object.keys(PARAM_HELP)) {
    if (k === "wave_type") { p[k] = Math.max(0, Math.min(3, Math.round(Number(p[k]) || 0))); continue; }
    if (typeof p[k] !== "number" || isNaN(p[k])) continue;
    p[k] = Math.max(SIGNED.has(k) ? -1 : 0, Math.min(1, p[k]));
  }
  // A pitch floor at or above the start pitch ends the sound instantly (silence).
  if (p.p_freq_limit > 0 && p.p_freq_limit >= p.p_base_freq) {
    p.p_freq_limit = p.p_base_freq * 0.5;
    notes.push(`p_freq_limit was above p_base_freq (silent); lowered to ${p.p_freq_limit.toFixed(3)}`);
  }
  return p;
}

function plainParams(p) {
  const out = {};
  for (const k of ["oldParams", ...ORDER, "sound_vol", "sample_rate", "sample_size"]) {
    if (p[k] !== undefined) out[k] = p[k]; // full precision, so re-renders are byte-identical
  }
  return out;
}

function applySets(p, sets) {
  for (const s of sets) {
    const i = s.indexOf("=");
    if (i < 0) throw new Error(`--set expects key=value, got "${s}"`);
    let key = s.slice(0, i).trim(), val = s.slice(i + 1).trim();
    if (!key.startsWith("p_") && key !== "wave_type" && key !== "sound_vol") key = "p_" + key;
    if (!(key in PARAM_HELP)) throw new Error(`unknown parameter "${key}". Run: sfx params`);
    if (key === "wave_type" && val.toLowerCase() in WAVES) val = WAVES[val.toLowerCase()];
    const num = Number(val);
    if (isNaN(num)) throw new Error(`value for ${key} must be a number, got "${val}"`);
    p[key] = num;
  }
  return p;
}

function loadSource(src) {
  // A .json file, a jsfxr share URL, or a raw base58 string.
  const p = new Params();
  if (fs.existsSync(src)) {
    const data = JSON.parse(fs.readFileSync(src, "utf8"));
    p.fromJSON(data.params || data);
  } else {
    const b58 = src.includes("#") ? src.slice(src.indexOf("#") + 1) : src;
    let decoded = null;
    try { decoded = jsfxr.sfxr.b58decode(b58); } catch (_) { /* reported below */ }
    if (!decoded || Object.values(decoded).some((v) => typeof v === "number" && isNaN(v)))
      throw new Error(`"${src}" is not a file, a jsfxr URL, or a base58 sound code`);
    p.fromJSON(decoded);
    p.sound_vol = 0.25;
  }
  return p;
}

// ---------- rendering ----------
function wavBytes(samples, rate) {
  const n = samples.length, buf = Buffer.alloc(44 + n * 2);
  buf.write("RIFF", 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write("WAVE", 8);
  buf.write("fmt ", 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(rate, 24); buf.writeUInt32LE(rate * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
  buf.write("data", 36); buf.writeUInt32LE(n * 2, 40);
  let clipped = 0;
  for (let i = 0; i < n; i++) {
    let s = Math.round(samples[i] * 32767);
    if (s > 32767) { s = 32767; clipped++; } else if (s < -32768) { s = -32768; clipped++; }
    buf.writeInt16LE(s, 44 + i * 2);
  }
  return { buf, clipped };
}

// Render params to WAV bytes. Returns { buf, clipped, stats, notes, params, url, channels, rate }.
// channels holds the float samples (mono: one array) for drawing.
function renderSound(p, seed, { fx, normalize } = {}) {
  const notes = [];
  clampParams(p, notes);
  p.sample_rate = RATE;
  p.sample_size = 16;
  const samples = withSeed(seed, () => new SoundEffect(p).getRawBuffer()).normalized;
  if (samples.length === 0) throw new Error("the sound rendered as silence (all envelope times are 0?)");
  // jsfxr's presets often overshoot full scale. Scale down instead of clipping;
  // normalize also scales quiet sounds up to the same target.
  const TARGET = 0.95;
  // Extreme parameter mixes (mostly the "random" preset) can make jsfxr's filter
  // produce NaN/Infinity samples. Zero them so the WAV stays valid.
  let bad = 0;
  for (let i = 0; i < samples.length; i++) if (!Number.isFinite(samples[i])) { samples[i] = 0; bad++; }
  if (bad) notes.push(`${bad} invalid samples from the synth were silenced`);
  let peak = 0;
  for (const s of samples) peak = Math.max(peak, Math.abs(s));
  if (peak > 0 && (peak > 1 || normalize)) {
    const g = TARGET / peak;
    for (let i = 0; i < samples.length; i++) samples[i] *= g;
    if (!normalize) notes.push(`peak was ${peak.toFixed(2)}; scaled down to ${TARGET} to avoid clipping`);
  }
  let buf, clipped, stats, channels;
  if (fx) {
    // Effects make the sound stereo; write 44.1 kHz 24-bit stereo.
    const r = fxdsp.processSound(fx, samples, samples, RATE);
    notes.push(...r.notes);
    ({ buf, clipped } = wav.encode([r.L, r.R], RATE, 24));
    stats = { duration: +(r.L.length / RATE).toFixed(3), peak: +mixdsp.peakOf(r.L, r.R).toFixed(3) };
    channels = [r.L, r.R];
  } else {
    ({ buf, clipped } = wavBytes(samples, RATE));
    let pk = 0;
    for (const s of samples) pk = Math.max(pk, Math.abs(s));
    stats = { duration: +(samples.length / RATE).toFixed(3), peak: +pk.toFixed(3) };
    channels = [samples];
  }
  const params = plainParams(p);
  const url = "https://sfxr.me/#" + new Params().fromJSON(params).toB58();
  return { buf, clipped, stats, notes, params, url, channels, rate: RATE };
}

module.exports = {
  PRESETS, ALIASES, WAVES, PARAM_HELP, SIGNED, ORDER, RATE,
  mulberry32, withSeed, newSeed, resolvePreset, presetParams, mutateParams, fromJSON,
  applySets, loadSource, renderSound,
};
