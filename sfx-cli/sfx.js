#!/usr/bin/env node
// sfx: headless sound-effect generator built on jsfxr (../jsfxr/sfxr.js).
// Writes 16-bit mono WAVs plus a .sfxr.json sidecar with the exact parameters,
// so any sound can be re-rendered, tweaked, or opened in the jsfxr web UI.

"use strict";
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const jsfxr = require("../jsfxr/sfxr.js");
const { Params, SoundEffect } = jsfxr;
const layerEngine = require("./engines/layer");
const cinematic = require("./recipes/cinematic");
const mixdsp = require("./dsp/mix");
const wav = require("./dsp/wav");
const fxdsp = require("./dsp/fx");

const PRESETS = ["pickupCoin", "laserShoot", "explosion", "powerUp", "hitHurt",
  "jump", "blipSelect", "synth", "tone", "click", "random"];
const ALIASES = { coin: "pickupCoin", pickup: "pickupCoin", laser: "laserShoot", shoot: "laserShoot",
  boom: "explosion", powerup: "powerUp", hit: "hitHurt", hurt: "hitHurt", blip: "blipSelect",
  select: "blipSelect" };
const WAVES = { square: 0, saw: 1, sawtooth: 1, sine: 2, noise: 3 };
const SIGNED = new Set(jsfxr.parameters.signed);
const ORDER = jsfxr.parameters.order;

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
let notes = []; // warnings about automatic fixes, reported per sound

function clampParams(p) {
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
    if (i < 0) die(`--set expects key=value, got "${s}"`);
    let key = s.slice(0, i).trim(), val = s.slice(i + 1).trim();
    if (!key.startsWith("p_") && key !== "wave_type" && key !== "sound_vol") key = "p_" + key;
    if (!(key in PARAM_HELP)) die(`unknown parameter "${key}". Run: sfx params`);
    if (key === "wave_type" && val.toLowerCase() in WAVES) val = WAVES[val.toLowerCase()];
    const num = Number(val);
    if (isNaN(num)) die(`value for ${key} must be a number, got "${val}"`);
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
    const decoded = jsfxr.sfxr.b58decode(b58);
    if (!decoded || Object.values(decoded).some((v) => typeof v === "number" && isNaN(v)))
      die(`"${src}" is not a file, a jsfxr URL, or a base58 sound code`);
    p.fromJSON(decoded);
    p.sound_vol = 0.25;
  }
  return p;
}

// ---------- rendering ----------
function render(p, seed) {
  p.sample_rate = 44100;
  p.sample_size = 16;
  const raw = withSeed(seed, () => new SoundEffect(p).getRawBuffer());
  return raw.normalized;
}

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

function stats(samples) {
  let peak = 0;
  for (const s of samples) peak = Math.max(peak, Math.abs(s));
  return { duration: +(samples.length / 44100).toFixed(3), peak: +peak.toFixed(3) };
}

function writeSound(p, seed, outPath, meta, opts) {
  notes = [];
  clampParams(p);
  const samples = render(p, seed);
  if (samples.length === 0) die("the sound rendered as silence (all envelope times are 0?)");
  // jsfxr's presets often overshoot full scale. Scale down instead of clipping;
  // --normalize also scales quiet sounds up to the same target.
  const TARGET = 0.95;
  // Extreme parameter mixes (mostly the "random" preset) can make jsfxr's filter
  // produce NaN/Infinity samples. Zero them so the WAV stays valid.
  let bad = 0;
  for (let i = 0; i < samples.length; i++) if (!Number.isFinite(samples[i])) { samples[i] = 0; bad++; }
  if (bad) notes.push(`${bad} invalid samples from the synth were silenced`);
  let peak = 0;
  for (const s of samples) peak = Math.max(peak, Math.abs(s));
  if (peak > 0 && (peak > 1 || opts.normalize)) {
    const g = TARGET / peak;
    for (let i = 0; i < samples.length; i++) samples[i] *= g;
    if (!opts.normalize) notes.push(`peak was ${peak.toFixed(2)}; scaled down to ${TARGET} to avoid clipping`);
  }
  let buf, clipped, st = stats(samples);
  if (opts.fx) {
    // Effects make the sound stereo; write 44.1 kHz 24-bit stereo.
    let r;
    try { r = fxdsp.processSound(opts.fx, samples, samples, 44100); } catch (e) { die(e.message); }
    notes.push(...r.notes);
    ({ buf, clipped } = wav.encode([r.L, r.R], 44100, 24));
    st = { duration: +(r.L.length / 44100).toFixed(3), peak: +mixdsp.peakOf(r.L, r.R).toFixed(3) };
  } else {
    ({ buf, clipped } = wavBytes(samples, 44100));
  }
  const abs = path.resolve(outPath);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, buf);
  const params = plainParams(p);
  const b58 = new Params().fromJSON(params).toB58();
  const sidecar = abs.replace(/\.wav$/i, "") + ".sfxr.json";
  const info = { file: abs, ...meta, seed, ...st, clipped,
    ...(notes.length ? { notes } : {}), url: "https://sfxr.me/#" + b58, ...(opts.fx ? { fx: opts.fx } : {}), params };
  if (!opts.noSidecar) fs.writeFileSync(sidecar, JSON.stringify(info, null, 2) + "\n");
  if (opts.play) playWav(abs);
  return info;
}

// ---------- cinematic (layer engine) ----------
// Put extra effects into a recipe's master chain, before its final limit/normalize.
function addMasterFx(recipe, chain) {
  let steps;
  try { steps = fxdsp.parse(chain); } catch (e) { die(e.message); }
  const master = (recipe.master !== undefined ? recipe.master : ["normalize -1"]).slice();
  let at = master.length;
  while (at > 0 && fxdsp.LEVEL_OPS.has(String(master[at - 1]).trim().split(/\s+/)[0])) at--;
  master.splice(at, 0, ...steps.map((x) => x.text));
  recipe.master = master;
  return recipe;
}

function writeCinematic(recipe, outPath, meta, opts) {
  let out;
  try { out = layerEngine.renderRecipe(recipe); } catch (e) { die(e.message); }
  const { buf, clipped } = wav.encode([out.L, out.R], out.rate, out.bits);
  const abs = path.resolve(outPath);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, buf);
  const st = mixdsp.stats(out.L, out.R, out.rate);
  const info = { file: abs, ...meta, seed: recipe.seed || 0, ...st, clipped, ...(out.notes.length ? { notes: out.notes } : {}) };
  if (!opts.noSidecar) {
    const { info: _old, ...clean } = recipe;
    const sidecar = abs.replace(/\.wav$/i, "") + ".recipe.json";
    fs.writeFileSync(sidecar, JSON.stringify({ ...clean, info: { ...meta, ...st } }, null, 2) + "\n");
    info.recipe = sidecar;
  }
  if (opts.play) playWav(abs);
  return info;
}

function playWav(file) {
  if (process.platform === "win32") {
    spawnSync("powershell", ["-NoProfile", "-Command",
      `(New-Object Media.SoundPlayer '${file.replace(/'/g, "''")}').PlaySync()`], { stdio: "ignore" });
  } else if (process.platform === "darwin") {
    spawnSync("afplay", [file], { stdio: "ignore" });
  } else {
    spawnSync("aplay", ["-q", file], { stdio: "ignore" });
  }
}

// ---------- CLI ----------
function die(msg) { console.error("sfx: " + msg); process.exit(1); }

function parseArgs(argv) {
  const a = { _: [], set: [] };
  for (let i = 0; i < argv.length; i++) {
    const t = argv[i];
    if (t === "--set" || t === "-s") a.set.push(argv[++i]);
    else if (t.startsWith("--")) {
      const key = t.slice(2);
      if (["play", "json", "no-sidecar", "normalize", "help", "no-tail"].includes(key)) a[key] = true;
      else a[key] = argv[++i];
    } else if (t === "-h") a.help = true;
    else if (t === "-o") a.out = argv[++i];
    else a._.push(t);
  }
  return a;
}

function outPaths(out, count, fallback) {
  out = out || fallback;
  if (!/\.wav$/i.test(out)) out = path.join(out, path.basename(fallback));
  if (count <= 1) return [out.replace("{n}", "1")];
  const list = [];
  for (let i = 1; i <= count; i++) {
    list.push(out.includes("{n}") ? out.replace("{n}", i) : out.replace(/\.wav$/i, `_${i}.wav`));
  }
  return list;
}

function report(results, asJson) {
  if (asJson) { console.log(JSON.stringify(results.length === 1 ? results[0] : results, null, 2)); return; }
  for (const r of results) {
    if (r.url) {
      console.log(`${r.file}  (${r.duration}s, peak ${r.peak}${r.clipped ? `, CLIPPED ${r.clipped} samples` : ""}, seed ${r.seed})`);
    } else {
      console.log(`${r.file}  (${r.duration}s, peak ${r.peak_db} dB, rms ${r.rms_db} dB, width ${r.width}${r.clipped ? `, CLIPPED ${r.clipped} samples` : ""}, seed ${r.seed})`);
    }
    for (const n of r.notes || []) console.log(`  note: ${n}`);
    if (r.url) console.log(`  edit: ${r.url}`);
    if (r.recipe) console.log(`  recipe: ${r.recipe}`);
  }
}

const HELP = `sfx - generate game sound effects as WAV files
Two engines: retro (jsfxr, 8-bit style, 44.1 kHz 16-bit mono) and cinematic
(layered synthesis, trailer style, 48 kHz 24-bit stereo).

Usage:
  sfx gen <preset> [-o out.wav] [--count N] [--seed N] [--set key=val ...]
  sfx gen <cinematic preset> [-o out.wav] [--count N] [--seed N] [--length S] [--intensity 0..1]
  sfx render <file.sfxr.json | file.recipe.json | sfxr.me URL | base58> [-o out.wav]
  sfx mutate <file.sfxr.json | URL> [-o out.wav] [--count N] [--seed N] [--amount N]
  sfx fx <in.wav> --fx "reverb hall wet=0.3, distort 0.3" [-o out.wav] [--no-tail]
                         run effects on any WAV (tail room for reverb/delay is added, then trimmed)
  sfx effects            list every effect and its options
  sfx presets            list presets
  sfx params             list every parameter, its range and what it does
  sfx play <file.wav>    play a WAV (Windows/macOS/Linux)

Retro presets: ${PRESETS.join(", ")}
         (aliases: ${Object.keys(ALIASES).join(", ")})
Cinematic presets: ${cinematic.names.join(", ")}

Options:
  -o, --out PATH     output .wav path or folder. Use {n} for numbering with --count.
  --count N          make N variations (different seeds)
  --seed N           make the result repeatable
  --set key=val      override a parameter (p_ prefix optional), e.g. --set base_freq=0.2
  --vol N            volume 0..1 (same as --set sound_vol=N)
  --length S         cinematic: length in seconds
  --intensity N      cinematic: 0 (gentle) .. 1 (huge), default 0.6
  --fx "a, b, ..."   add effects to any command. Retro: makes the WAV stereo 24-bit and is
                     saved in the sidecar. Cinematic: added to the recipe's master chain.
  --amount N         mutate strength, number of mutate passes (default 1)
  --normalize        scale every sound to the same peak level (0.95)
  --play             play each sound after writing it
  --json             print results as JSON
  --no-sidecar       don't write the .sfxr.json file next to the WAV

Every retro WAV gets a .sfxr.json sidecar with its parameters, seed and an
sfxr.me link. Every cinematic WAV gets a .recipe.json: the full layer recipe,
editable by hand and re-rendered exactly with "sfx render".`;

function main() {
  const a = parseArgs(process.argv.slice(2));
  const cmd = a._[0];
  if (!cmd || a.help || cmd === "help") { console.log(HELP); return; }
  const count = Math.max(1, parseInt(a.count || "1", 10));
  const baseSeed = a.seed !== undefined ? parseInt(a.seed, 10) : null;
  const opts = { play: a.play, noSidecar: a["no-sidecar"], normalize: a.normalize, fx: a.fx };
  if (a.vol !== undefined) a.set.push("sound_vol=" + a.vol);
  const seedFor = (i) => (baseSeed === null ? newSeed() : baseSeed + i);

  if (cmd === "presets") {
    console.log("retro:\n  " + PRESETS.join("\n  "));
    console.log("cinematic:");
    for (const [k, v] of Object.entries(cinematic.PRESETS)) console.log("  " + k.padEnd(14) + v.describe);
    return;
  }
  if (cmd === "params") {
    for (const [k, v] of Object.entries(PARAM_HELP)) console.log(k.padEnd(16) + v);
    return;
  }
  if (cmd === "effects") {
    for (const v of Object.values(fxdsp.EFFECTS)) console.log("  " + v.usage);
    return;
  }
  if (cmd === "fx") {
    const inp = a._[1];
    if (!inp || !fs.existsSync(inp) || !fs.statSync(inp).isFile()) die("fx needs an existing .wav file");
    if (!a.fx) die('fx needs --fx "effect, effect ...". Run: sfx effects');
    let dec, r;
    try { dec = wav.decode(fs.readFileSync(inp)); } catch (e) { die(`${inp}: ${e.message}`); }
    const L = dec.channels[0], R = dec.channels[1] || dec.channels[0];
    try { r = fxdsp.processSound(a.fx, L, R, dec.rate, { tail: !a["no-tail"] }); } catch (e) { die(e.message); }
    const out = path.resolve(outPaths(a.out, 1, inp.replace(/\.wav$/i, "") + "_fx.wav")[0]);
    const { buf, clipped } = wav.encode([r.L, r.R], dec.rate, 24);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, buf);
    const info = { file: out, source: path.resolve(inp), fx: a.fx, seed: "-", ...mixdsp.stats(r.L, r.R, dec.rate), clipped,
      ...(r.notes.length ? { notes: r.notes } : {}) };
    if (a.play) playWav(out);
    report([info], a.json);
    return;
  }
  if (cmd === "play") {
    if (!a._[1] || !fs.existsSync(a._[1])) die("play needs an existing .wav file");
    playWav(path.resolve(a._[1])); return;
  }

  const results = [];
  if (cmd === "gen") {
    const name = a._[1];
    if (!name) die("gen needs a preset. Run: sfx presets");
    if (cinematic.PRESETS[name.toLowerCase()]) {
      const cname = name.toLowerCase();
      outPaths(a.out, count, `${cname}.wav`).forEach((out, i) => {
        const seed = seedFor(i);
        let recipe;
        try { recipe = cinematic.build(cname, seed, { length: a.length, intensity: a.intensity }); } catch (e) { die(e.message); }
        if (a.fx) addMasterFx(recipe, a.fx);
        results.push(writeCinematic(recipe, out, { preset: cname }, opts));
      });
      report(results, a.json);
      return;
    }
    const preset = ALIASES[name.toLowerCase()] || PRESETS.find((p) => p.toLowerCase() === name.toLowerCase());
    if (!preset) die(`unknown preset "${name}". Presets: ${PRESETS.join(", ")}`);
    outPaths(a.out, count, `${preset}.wav`).forEach((out, i) => {
      const seed = seedFor(i);
      const p = withSeed(seed, () => { const q = new Params(); q.sound_vol = 0.25; return q[preset](); });
      applySets(p, a.set);
      results.push(writeSound(p, seed, out, { preset }, opts));
    });
  } else if (cmd === "render") {
    if (!a._[1]) die("render needs a .sfxr.json or .recipe.json file, an sfxr.me URL or a base58 code");
    if (fs.existsSync(a._[1])) {
      let data;
      try { data = JSON.parse(fs.readFileSync(a._[1], "utf8")); } catch (e) { die(`${a._[1]} is not valid JSON: ${e.message}`); }
      if (data.engine === "layer") {
        if (baseSeed !== null) data.seed = baseSeed;
        if (a.fx) addMasterFx(data, a.fx);
        const fallback = a._[1].replace(/(\.recipe)?\.json$/i, "") + ".wav";
        results.push(writeCinematic(data, outPaths(a.out, 1, fallback)[0], { source: a._[1] }, opts));
        report(results, a.json);
        return;
      }
    }
    const p = applySets(loadSource(a._[1]), a.set);
    if (!a.fx && fs.existsSync(a._[1])) {
      const stored = JSON.parse(fs.readFileSync(a._[1], "utf8")).fx;
      if (stored) opts.fx = stored;
    }
    let seed = baseSeed;
    if (seed === null && fs.existsSync(a._[1])) seed = JSON.parse(fs.readFileSync(a._[1], "utf8")).seed;
    if (seed === null || seed === undefined) seed = 1;
    const fallback = fs.existsSync(a._[1]) ? a._[1].replace(/(\.sfxr)?\.json$/i, "") + ".wav" : "sound.wav";
    results.push(writeSound(p, seed, outPaths(a.out, 1, fallback)[0], { source: a._[1] }, opts));
  } else if (cmd === "mutate") {
    if (!a._[1]) die("mutate needs a .sfxr.json file or URL");
    const amount = Math.max(1, parseInt(a.amount || "1", 10));
    const stem = fs.existsSync(a._[1]) ? a._[1].replace(/(\.sfxr)?\.json$/i, "") : "mutated";
    outPaths(a.out, count, `${stem}_mut.wav`).forEach((out, i) => {
      const seed = seedFor(i);
      const p = loadSource(a._[1]);
      withSeed(seed, () => { for (let k = 0; k < amount; k++) p.mutate(); });
      delete p.p_vib_delay; // jsfxr's mutate touches a param that doesn't exist
      applySets(p, a.set);
      results.push(writeSound(p, seed, out, { source: a._[1], mutated: amount }, opts));
    });
  } else {
    die(`unknown command "${cmd}". Run: sfx help`);
  }
  report(results, a.json);
}

main();
