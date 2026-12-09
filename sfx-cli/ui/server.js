"use strict";
// Local UI server for sfx: "sfx ui". Plain Node http, no dependencies.
// Sounds render here with the same engine code as the CLI, so a sound made in
// the page and exported is byte-identical to what "sfx render" makes from its
// sidecar. The page only draws, plays and sends settings.

const http = require("http");
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");
const retro = require("../engines/retro");
const layerEngine = require("../engines/layer");
const cinematic = require("../recipes/cinematic");
const mixdsp = require("../dsp/mix");
const wav = require("../dsp/wav");
const fxdsp = require("../dsp/fx");
const cli = require("../sfx");
const samples = require("../samples");
const crypto = require("crypto");

const STATIC = { "/": "index.html", "/app.js": "app.js", "/style.css": "style.css" };
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8" };
const MAX_BODY = 1 << 20;
const MAX_SAMPLE_BODY = 64 << 20; // float32 PCM: ~2.9 min of 48 kHz stereo
const MAX_SAMPLE_SECONDS = 120;

// The knobs the page shows for retro sounds (a short, useful subset of jsfxr's params).
const RETRO_KNOBS = ["p_base_freq", "p_freq_ramp", "p_env_attack", "p_env_sustain", "p_env_punch",
  "p_env_decay", "p_lpf_freq", "p_hpf_freq", "p_vib_strength", "p_duty", "p_repeat_speed", "sound_vol"];

function meta() {
  return {
    retro: retro.PRESETS,
    cinematic: Object.entries(cinematic.PRESETS).map(([name, p]) => ({ name, describe: p.describe, length: p.length, group: p.group || "cinematic", category: p.category || "Other" })),
    effects: Object.fromEntries(Object.entries(fxdsp.EFFECTS).map(([k, v]) => [k, v.usage])),
    retroKnobs: RETRO_KNOBS.map((k) => ({ key: k, help: retro.PARAM_HELP[k], signed: retro.SIGNED.has(k) })),
    exportDir: defaultExportDir,
  };
}

function seedOf(s) {
  const n = parseInt(s, 10);
  return Number.isFinite(n) && n >= 0 ? n : 1;
}

// Turn a page request into retro params or a cinematic recipe.
function retroParams(req) {
  let p;
  if (req.params) p = retro.fromJSON(req.params);
  else {
    const preset = retro.resolvePreset(req.preset);
    if (!preset) throw new Error(`unknown retro preset "${req.preset}"`);
    p = retro.presetParams(preset, seedOf(req.seed));
  }
  if (req.mutate) retro.mutateParams(p, seedOf(req.mutateSeed), 1);
  return p;
}

function cinematicRecipe(req) {
  const recipe = cinematic.build(String(req.preset), seedOf(req.seed), { length: req.length, intensity: req.intensity, pitch: req.pitch });
  if (!recipe) throw new Error(`unknown cinematic preset "${req.preset}"`);
  if (req.addLayers) cinematic.addLayers(recipe, req.addLayers, +req.pitch || 0);
  if (req.layers) cinematic.applyLayerEdits(recipe, req.layers);
  if (req.fx) layerEngine.addMasterFx(recipe, req.fx);
  return recipe;
}

function render(req) {
  if (req.engine === "retro") {
    const p = retroParams(req);
    const r = retro.renderSound(p, seedOf(req.seed), { fx: req.fx || undefined });
    const L = r.channels[0], R = r.channels[1] || L;
    return { wav: r.buf.toString("base64"),
      info: { engine: "retro", seed: seedOf(req.seed), ...mixdsp.stats(L, R, r.rate), rate: r.rate,
        clipped: r.clipped, notes: r.notes, url: r.url, params: r.params } };
  }
  if (req.engine === "cinematic") {
    const recipe = cinematicRecipe(req);
    const out = layerEngine.renderRecipe(recipe, { samples: samples.load(recipe, defaultExportDir) });
    const { buf, clipped } = wav.encode([out.L, out.R], out.rate, out.bits);
    return { wav: buf.toString("base64"),
      info: { engine: "cinematic", seed: recipe.seed, ...mixdsp.stats(out.L, out.R, out.rate), rate: out.rate,
        clipped, notes: out.notes, recipe } };
  }
  throw new Error(`unknown engine "${req.engine}"`);
}

function safeName(s) {
  const n = String(s || "").trim().replace(/\.wav$/i, "").replace(/[^\w\-. ]+/g, "_").replace(/^[. ]+|[. ]+$/g, "");
  return n || "sound";
}

// Write WAV + sidecar with the CLI's own writers. Never overwrites: adds _2, _3 ...
function exportSound(req) {
  const dir = path.resolve(String(req.folder || defaultExportDir));
  const base = safeName(req.name);
  // what: "wav", "recipe" or "both" (default). A name is taken when either file exists.
  const what = ["wav", "recipe", "both"].includes(req.what) ? req.what : "both";
  const taken = (b) => [".wav", ".sfxr.json", ".recipe.json"].some((x) => fs.existsSync(path.join(dir, b + x)));
  let name = base;
  for (let i = 2; taken(name); i++) name = `${base}_${i}`;
  const out = path.join(dir, name + ".wav");
  const studio = req.studio && typeof req.studio === "object" ? req.studio : undefined;
  const opts = { noWav: what === "recipe", noSidecar: what === "wav", studio };
  if (req.engine === "retro") {
    const p = retroParams(req);
    return cli.writeSound(p, seedOf(req.seed), out, { preset: req.preset }, { fx: req.fx || undefined, ...opts });
  }
  if (req.engine === "cinematic") {
    return cli.writeCinematic(cinematicRecipe(req), out, { preset: req.preset }, { sampleDir: defaultExportDir, ...opts });
  }
  throw new Error(`unknown engine "${req.engine}"`);
}

// Upload from the page: the browser decodes the file (WAV, MP3, OGG, FLAC) and sends float32 PCM,
// one channel after the other. Saved as a 24-bit WAV in <export folder>/samples/; the name carries
// a short hash so the same audio uploaded twice is one file.
function saveSample(body, q) {
  const rate = parseInt(q.get("rate"), 10), nch = parseInt(q.get("channels"), 10);
  if (![22050, 32000, 44100, 48000, 88200, 96000].includes(rate)) throw new Error("unsupported sample rate");
  if (nch !== 1 && nch !== 2) throw new Error("samples must be mono or stereo");
  if (body.length === 0 || body.length % (4 * nch)) throw new Error("bad sample data");
  const n = body.length / 4 / nch;
  if (n / rate > MAX_SAMPLE_SECONDS) throw new Error(`samples can be at most ${MAX_SAMPLE_SECONDS} s long`);
  const f = new Float32Array(body.buffer.slice(body.byteOffset, body.byteOffset + body.length));
  const channels = Array.from({ length: nch }, (_, c) => Float64Array.from(f.subarray(c * n, (c + 1) * n), (v) => (Number.isFinite(v) ? v : 0)));
  const peak = channels.reduce((m, ch) => ch.reduce((a, v) => Math.max(a, Math.abs(v)), m), 0);
  if (peak > 1) for (const ch of channels) for (let i = 0; i < n; i++) ch[i] /= peak; // decoded MP3s can overshoot
  const { buf } = wav.encode(channels, rate, 24);
  const hash = crypto.createHash("sha1").update(buf).digest("hex").slice(0, 8);
  const base = safeName(String(q.get("name") || "sample").replace(/\.(wav|mp3|ogg|flac|m4a|aac|aiff?)$/i, "")).replace(/\s+/g, "_").slice(0, 60);
  const file = `samples/${base}-${hash}.wav`;
  const abs = path.join(defaultExportDir, file);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  if (!fs.existsSync(abs)) fs.writeFileSync(abs, buf);
  return { file, length: Math.round((n / rate) * 1000) / 1000, channels: nch, rate, normalized: peak > 1 };
}

function readBody(req, max) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (c) => {
      size += c.length;
      if (size > max) { reject(new Error("request too large")); req.destroy(); } else chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

function send(res, code, body, type = "application/json; charset=utf-8") {
  res.writeHead(code, { "Content-Type": type, "Cache-Control": "no-store" });
  res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

async function readJson(req) {
  const body = await readBody(req, MAX_BODY);
  try { return JSON.parse(body.toString("utf8") || "{}"); } catch (e) { throw new Error("bad JSON"); }
}

let defaultExportDir = path.resolve("sfx-exports");

function start({ port = 5177, open = true, exportDir } = {}) {
  if (exportDir) defaultExportDir = path.resolve(exportDir);
  const server = http.createServer(async (req, res) => {
    // Only answer requests addressed to this machine (blocks DNS-rebinding pages).
    const host = String(req.headers.host || "").replace(/:\d+$/, "");
    if (host !== "127.0.0.1" && host !== "localhost") return send(res, 403, { error: "forbidden host" });
    const url = req.url.split("?")[0];
    try {
      if (req.method === "GET" && STATIC[url]) {
        const file = path.join(__dirname, STATIC[url]);
        return send(res, 200, fs.readFileSync(file), TYPES[path.extname(file)]);
      }
      if (req.method === "GET" && url === "/api/meta") return send(res, 200, meta());
      if (req.method === "POST" && url === "/api/render") return send(res, 200, render(await readJson(req)));
      if (req.method === "POST" && url === "/api/sample") {
        if (!String(req.headers["content-type"] || "").startsWith("application/octet-stream")) return send(res, 415, { error: "send raw PCM" });
        return send(res, 200, saveSample(await readBody(req, MAX_SAMPLE_BODY), new URL(req.url, "http://x").searchParams));
      }
      if (req.method === "POST" && url === "/api/export") return send(res, 200, exportSound(await readJson(req)));
      send(res, 404, { error: "not found" });
    } catch (e) {
      send(res, 400, { error: e.message });
    }
  });
  const listen = (p, tries) => {
    server.once("error", (e) => {
      if (e.code === "EADDRINUSE" && tries > 0) listen(p + 1, tries - 1);
      else { console.error("sfx ui: " + e.message); process.exit(1); }
    });
    server.listen(p, "127.0.0.1", () => {
      const url = `http://127.0.0.1:${p}/`;
      console.log(`sfx ui running at ${url}  (exports go to ${defaultExportDir})`);
      console.log("Press Ctrl+C to stop.");
      if (open) openBrowser(url);
    });
  };
  listen(port, 10);
  return server;
}

function openBrowser(url) {
  const cmd = process.platform === "win32" ? ["cmd", ["/c", "start", "", url]]
    : process.platform === "darwin" ? ["open", [url]] : ["xdg-open", [url]];
  try { spawn(cmd[0], cmd[1], { stdio: "ignore", detached: true }).unref(); } catch (_) { /* print-only fallback */ }
}

module.exports = { start, render, exportSound };
