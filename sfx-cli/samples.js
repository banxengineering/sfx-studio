"use strict";
// Loads the WAV files a recipe's sample layers use. The engine never touches the disk:
// sfx.js and the UI server call load() and pass the result to renderRecipe().
// Paths in a recipe are relative to the recipe's folder ("samples/hit.wav").

const fs = require("fs");
const path = require("path");
const wav = require("./dsp/wav");
const { sampleFiles } = require("./engines/layer");

const cache = new Map(); // absolute path -> { mtime, pcm }

function read(abs) {
  const st = fs.statSync(abs);
  const hit = cache.get(abs);
  if (hit && hit.mtime === st.mtimeMs) return hit.pcm;
  const { channels, rate } = wav.decode(fs.readFileSync(abs));
  const pcm = { channels: channels.slice(0, 2), rate };
  cache.set(abs, { mtime: st.mtimeMs, pcm });
  if (cache.size > 32) cache.delete(cache.keys().next().value);
  return pcm;
}

// { "<file as written in the recipe>": { channels, rate } }
function load(recipe, baseDir) {
  const out = {};
  for (const file of sampleFiles(recipe)) {
    const abs = path.resolve(baseDir, file);
    if (!fs.existsSync(abs)) throw new Error(`sample "${file}" not found (looked in ${abs})`);
    try { out[file] = read(abs); } catch (e) { throw new Error(`sample "${file}": ${e.message}`); }
  }
  return out;
}

// Copy a recipe's samples from one folder to another (export next to a new recipe). Never overwrites
// a different file: a name clash gets _2, _3 ... and the recipe is pointed at the copy.
function copy(recipe, fromDir, toDir) {
  if (path.resolve(fromDir) === path.resolve(toDir)) return recipe;
  const moved = {};
  for (const file of sampleFiles(recipe)) {
    const src = path.resolve(fromDir, file);
    const ext = path.extname(file), stem = file.slice(0, file.length - ext.length);
    let rel = file, dst = path.resolve(toDir, rel);
    for (let i = 2; fs.existsSync(dst) && !fs.readFileSync(dst).equals(fs.readFileSync(src)); i++) {
      rel = `${stem}_${i}${ext}`; dst = path.resolve(toDir, rel);
    }
    if (!fs.existsSync(dst)) { fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.copyFileSync(src, dst); }
    moved[file] = rel;
  }
  for (const l of recipe.layers) if (l.source && l.source.type === "sample" && moved[l.source.file]) l.source.file = moved[l.source.file];
  return recipe;
}

module.exports = { load, copy };
