#!/usr/bin/env node
// sfx: headless sound-effect generator built on jsfxr (npm package "jsfxr").
// Writes 16-bit mono WAVs plus a .sfxr.json sidecar with the exact parameters,
// so any sound can be re-rendered, tweaked, or opened in the jsfxr web UI.

"use strict";
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const retro = require("./engines/retro");
const { PRESETS, ALIASES, PARAM_HELP, newSeed } = retro;
const layerEngine = require("./engines/layer");
const cinematic = require("./recipes/cinematic");
const mixdsp = require("./dsp/mix");
const wav = require("./dsp/wav");
const fxdsp = require("./dsp/fx");
const samples = require("./samples");

function writeSound(p, seed, outPath, meta, opts) {
  let r;
  try { r = retro.renderSound(p, seed, { fx: opts.fx, normalize: opts.normalize }); } catch (e) { die(e.message); }
  const abs = path.resolve(outPath);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  if (!opts.noWav) fs.writeFileSync(abs, r.buf);
  const sidecar = abs.replace(/\.wav$/i, "") + ".sfxr.json";
  const info = { file: opts.noWav ? sidecar : abs, ...meta, seed, ...r.stats, clipped: r.clipped,
    ...(r.notes.length ? { notes: r.notes } : {}), url: r.url, ...(opts.fx ? { fx: opts.fx } : {}), params: r.params };
  // opts.studio: the sfx studio page's settings, so "Open recipe" there brings the sound back editable.
  if (!opts.noSidecar) fs.writeFileSync(sidecar, JSON.stringify({ ...info, ...(opts.studio ? { studio: opts.studio } : {}) }, null, 2) + "\n");
  if (opts.play) playWav(abs);
  return info;
}

// ---------- cinematic (layer engine) ----------
function addMasterFx(recipe, chain) {
  try { return layerEngine.addMasterFx(recipe, chain); } catch (e) { die(e.message); }
}

// opts.sampleDir: the folder the recipe's sample paths are relative to (default: the output folder).
// Samples are copied next to the new recipe so its sidecar renders on its own.
function writeCinematic(recipe, outPath, meta, opts) {
  const abs = path.resolve(outPath);
  let out;
  try {
    samples.copy(recipe, opts.sampleDir || path.dirname(abs), path.dirname(abs));
    out = layerEngine.renderRecipe(recipe, { samples: samples.load(recipe, path.dirname(abs)) });
  } catch (e) { die(e.message); }
  const { buf, clipped } = wav.encode([out.L, out.R], out.rate, out.bits);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  if (!opts.noWav) fs.writeFileSync(abs, buf);
  const st = mixdsp.stats(out.L, out.R, out.rate);
  const info = { file: abs, ...meta, seed: recipe.seed || 0, ...st, clipped, ...(out.notes.length ? { notes: out.notes } : {}) };
  if (!opts.noSidecar) {
    const { info: _old, studio: _oldStudio, ...clean } = recipe;
    const sidecar = abs.replace(/\.wav$/i, "") + ".recipe.json";
    fs.writeFileSync(sidecar, JSON.stringify({ ...clean, info: { ...meta, ...st }, ...(opts.studio ? { studio: opts.studio } : {}) }, null, 2) + "\n");
    info.recipe = sidecar;
    if (opts.noWav) info.file = sidecar;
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
// Errors throw a CliError: the CLI prints it and exits, the UI server reports it to the page.
class CliError extends Error {}
function die(msg) { throw new CliError(msg); }
const applySets = (p, sets) => { try { return retro.applySets(p, sets); } catch (e) { die(e.message); } };
const loadSource = (src) => { try { return retro.loadSource(src); } catch (e) { die(e.message); } };

function parseArgs(argv) {
  const a = { _: [], set: [] };
  for (let i = 0; i < argv.length; i++) {
    const t = argv[i];
    if (t === "--set" || t === "-s") a.set.push(argv[++i]);
    else if (t.startsWith("--")) {
      const key = t.slice(2);
      if (["play", "json", "no-sidecar", "normalize", "help", "no-tail", "no-open"].includes(key)) a[key] = true;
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
  sfx gen <cinematic preset> [-o out.wav] [--count N] [--seed N] [--length S] [--intensity 0..1] [--pitch st]
  sfx render <file.sfxr.json | file.recipe.json | sfxr.me URL | base58> [-o out.wav]
  sfx mutate <file.sfxr.json | URL> [-o out.wav] [--count N] [--seed N] [--amount N]
  sfx fx <in.wav> --fx "reverb hall wet=0.3, distort 0.3" [-o out.wav] [--no-tail]
                         run effects on any WAV (tail room for reverb/delay is added, then trimmed)
  sfx effects            list every effect and its options
  sfx presets            list presets
  sfx params             list every parameter, its range and what it does
  sfx play <file.wav>    play a WAV (Windows/macOS/Linux)
  sfx ui [--port 5177] [--out folder] [--no-open]
                         open the sound designer page in your browser (local only)

Retro presets: ${PRESETS.join(", ")}
         (aliases: ${Object.keys(ALIASES).join(", ")})
         explosion, jump and powerUp also exist as cinematic/game presets; add "retro:"
         for the 8-bit one, e.g. sfx gen retro:jump
Cinematic and game presets (48 kHz stereo layer engine): ${cinematic.names.join(", ")}

Options:
  -o, --out PATH     output .wav path or folder. Use {n} for numbering with --count.
  --count N          make N variations (different seeds)
  --seed N           make the result repeatable
  --set key=val      override a parameter (p_ prefix optional), e.g. --set base_freq=0.2
  --vol N            volume 0..1 (same as --set sound_vol=N)
  --length S         cinematic: length in seconds
  --intensity N      cinematic: 0 (gentle) .. 1 (huge), default 0.6
  --pitch N          cinematic: shift all frequencies by N semitones (-24..24), e.g. -5 = deeper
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
    for (const g of ["cinematic", "game"]) {
      console.log(g + ":");
      const cats = new Map();
      for (const [k, v] of Object.entries(cinematic.PRESETS)) {
        if ((v.group || "cinematic") !== g) continue;
        if (!cats.has(v.category)) cats.set(v.category, []);
        cats.get(v.category).push([k, v]);
      }
      for (const [cat, list] of cats) {
        console.log("  " + (cat || "other").toLowerCase() + ":");
        for (const [k, v] of list) console.log("    " + k.padEnd(18) + v.describe);
      }
    }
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
  if (cmd === "ui") {
    require("./ui/server").start({ port: a.port ? parseInt(a.port, 10) : 5177, open: !a["no-open"], exportDir: a.out });
    return;
  }
  if (cmd === "play") {
    if (!a._[1] || !fs.existsSync(a._[1])) die("play needs an existing .wav file");
    playWav(path.resolve(a._[1])); return;
  }

  const results = [];
  if (cmd === "gen") {
    let name = a._[1];
    if (!name) die("gen needs a preset. Run: sfx presets");
    // "retro:jump" picks the retro preset when a cinematic/game preset has the same name.
    const forceRetro = /^retro:/i.test(name);
    if (forceRetro) name = name.slice(6);
    if (!forceRetro && cinematic.PRESETS[name.toLowerCase()]) {
      const cname = name.toLowerCase();
      outPaths(a.out, count, `${cname}.wav`).forEach((out, i) => {
        const seed = seedFor(i);
        let recipe;
        try { recipe = cinematic.build(cname, seed, { length: a.length, intensity: a.intensity, pitch: a.pitch }); } catch (e) { die(e.message); }
        if (a.fx) addMasterFx(recipe, a.fx);
        const meta = { preset: cname, ...(a.intensity !== undefined ? { intensity: +a.intensity } : {}),
          ...(a.pitch ? { pitch: +a.pitch } : {}), ...(a.fx ? { fx: a.fx } : {}) };
        results.push(writeCinematic(recipe, out, meta, opts));
      });
      report(results, a.json);
      return;
    }
    const preset = retro.resolvePreset(name);
    if (!preset) die(`unknown preset "${name}". Presets: ${PRESETS.join(", ")}`);
    outPaths(a.out, count, `${preset}.wav`).forEach((out, i) => {
      const seed = seedFor(i);
      const p = retro.presetParams(preset, seed);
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
        results.push(writeCinematic(data, outPaths(a.out, 1, fallback)[0], { source: a._[1] }, { ...opts, sampleDir: path.dirname(path.resolve(a._[1])) }));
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
      retro.mutateParams(p, seed, amount);
      applySets(p, a.set);
      results.push(writeSound(p, seed, out, { source: a._[1], mutated: amount }, opts));
    });
  } else {
    die(`unknown command "${cmd}". Run: sfx help`);
  }
  report(results, a.json);
}

module.exports = { writeSound, writeCinematic, addMasterFx, CliError };

if (require.main === module) {
  try { main(); } catch (e) {
    if (!(e instanceof CliError)) throw e;
    console.error("sfx: " + e.message);
    process.exit(1);
  }
}
