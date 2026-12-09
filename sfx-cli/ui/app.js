"use strict";
// sfx studio page. Rendering happens on the local server (same code as the CLI);
// this file holds the state, draws, plays and builds effect chains.

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

// ---------- effect specs (what the cards show) ----------
// Each param: k (key), pos (positional in the chain text), min/max/def, log, step, unit, choices, flag.
const FX_SPECS = {
  reverb: { label: "Reverb", hint: "room, hall, plate or huge space", params: [
    { k: "type", pos: true, choices: ["room", "hall", "plate", "huge"], def: "hall",
      // Picking a room loads its own settings into the knobs (same values as dsp/fx.js ROOMS).
      sets: { room: { size: 0.55, damp: 0.45, predelay: 5 }, hall: { size: 0.84, damp: 0.3, predelay: 20 },
        plate: { size: 0.78, damp: 0.1, predelay: 0 }, huge: { size: 0.95, damp: 0.25, predelay: 35 } } },
    { k: "wet", min: 0, max: 1, def: 0.3 },
    { k: "size", min: 0, max: 1, def: 0.84 },
    { k: "damp", min: 0, max: 1, def: 0.3 },
    { k: "predelay", label: "pre", min: 0, max: 200, def: 20, unit: "ms", step: 1 },
    { k: "lowcut", label: "low cut", min: 20, max: 1000, def: 120, log: true, unit: "Hz" }] },
  delay: { label: "Delay", hint: "echoes, optional ping-pong", params: [
    { k: "ms", pos: true, label: "time", min: 20, max: 1500, def: 280, log: true, unit: "ms", step: 1 },
    { k: "fb", label: "feedback", min: 0, max: 0.95, def: 0.35 },
    { k: "wet", min: 0, max: 1, def: 0.3 },
    { k: "tone", min: 500, max: 16000, def: 5000, log: true, unit: "Hz" },
    { k: "pingpong", flag: true, def: true, label: "ping-pong" }] },
  distort: { label: "Distortion", hint: "warm drive to hard grit", params: [
    { k: "amount", pos: true, min: 0, max: 1, def: 0.4 },
    { k: "type", choices: ["tanh", "hard", "fold"], def: "tanh" },
    { k: "mix", min: 0, max: 1, def: 1 }] },
  chorus: { label: "Chorus", hint: "wide, shimmering doubling", params: [
    { k: "mix", pos: true, min: 0, max: 1, def: 0.5 },
    { k: "rate", min: 0.05, max: 5, def: 0.8, log: true, unit: "Hz" },
    { k: "depth", min: 0.5, max: 10, def: 3, unit: "ms" }] },
  crush: { label: "Bitcrush", hint: "lo-fi bits and sample-hold", params: [
    { k: "bits", pos: true, min: 2, max: 16, def: 8, step: 1 },
    { k: "down", label: "downsample", min: 1, max: 16, def: 1, step: 1 }] },
  eq: { label: "EQ band", hint: "shelf, peak or cut", params: [
    { k: "band", pos: true, choices: ["low_shelf", "peak", "high_shelf", "lowcut", "highcut"], def: "low_shelf" },
    { k: "freq", pos: true, min: 20, max: 20000, def: 100, log: true, unit: "Hz" },
    { k: "gain", pos: true, min: -18, max: 18, def: 3, unit: "dB" }] },
  lowpass: { label: "Low-pass", hint: "darker, muffled", params: [
    { k: "freq", pos: true, min: 40, max: 20000, def: 4000, log: true, unit: "Hz" },
    { k: "q", min: 0.5, max: 10, def: 0.707, log: true }] },
  highpass: { label: "High-pass", hint: "thinner, removes lows", params: [
    { k: "freq", pos: true, min: 20, max: 8000, def: 200, log: true, unit: "Hz" },
    { k: "q", min: 0.5, max: 10, def: 0.707, log: true }] },
  compress: { label: "Compressor", hint: "evens out level, adds punch", params: [
    { k: "threshold", label: "thresh", pos: true, min: -40, max: 0, def: -18, unit: "dB" },
    { k: "ratio", pos: true, min: 1, max: 20, def: 4, log: true },
    { k: "attack", min: 0.1, max: 100, def: 10, log: true, unit: "ms" },
    { k: "release", min: 10, max: 1000, def: 120, log: true, unit: "ms", step: 1 }] },
  pitch: { label: "Pitch", hint: "tape-style up or down", params: [
    { k: "semitones", label: "semis", pos: true, min: -24, max: 24, def: -5, step: 0.5, unit: "st" }] },
  autopan: { label: "Auto-pan", hint: "moves the sound left and right", params: [
    { k: "rate", pos: true, min: 0.05, max: 10, def: 0.5, log: true, unit: "Hz" },
    { k: "depth", min: 0, max: 1, def: 1 },
    { k: "sweep", flag: true, def: false, label: "one sweep" }] },
  width: { label: "Stereo width", hint: "mono to extra wide", params: [
    { k: "amount", pos: true, min: 0, max: 2, def: 1.5 }] },
  fade: { label: "Fade", hint: "fade in or out", params: [
    { k: "dir", pos: true, choices: ["in", "out"], def: "out" },
    { k: "seconds", pos: true, label: "time", min: 0.01, max: 5, def: 0.3, log: true, unit: "s" }] },
  reverse: { label: "Reverse", hint: "play it backwards", params: [] },
  gain: { label: "Gain", hint: "louder or quieter", params: [
    { k: "db", pos: true, label: "gain", min: -24, max: 24, def: 0, unit: "dB" }] },
  limit: { label: "Limiter", hint: "catches peaks", params: [
    { k: "ceiling", pos: true, min: -12, max: 0, def: -1, unit: "dB" }] },
};

const RETRO_LABELS = {
  p_base_freq: "Pitch", p_freq_ramp: "Slide", p_env_attack: "Attack", p_env_sustain: "Sustain",
  p_env_punch: "Punch", p_env_decay: "Decay", p_lpf_freq: "Low-pass", p_hpf_freq: "High-pass",
  p_vib_strength: "Vibrato", p_duty: "Duty", p_repeat_speed: "Repeat", sound_vol: "Volume",
};
const RETRO_NICE = { pickupCoin: "Coin", laserShoot: "Laser", explosion: "Explosion", powerUp: "Power-up",
  hitHurt: "Hit / hurt", jump: "Jump", blipSelect: "Blip / select", synth: "Synth", tone: "Tone", click: "Click", random: "Random" };
const WAVE_NAMES = ["square", "saw", "sine", "noise"];
const niceName = (s) => RETRO_NICE[s] || s.replace(/_/g, " ").replace(/^ui /, "UI ").replace(/^\w/, (c) => c.toUpperCase());

// ---------- state ----------
let META = null;
const state = { engine: "cinematic", preset: null, seed: 1, length: null, intensity: 0.6, pitch: 0, reverse: false, fadeIn: 0, fadeOut: 0, params: null, fx: [], layers: {}, added: [] };
let current = null;      // { buffer, info, wavB64, snapshot }
const history = [];      // [{ snapshot, buffer, info, wavB64, at }]
let actx = null, source = null, playStart = 0, rafId = 0;
let renderSeq = 0, renderTimer = 0, playAfter = false, nextTransient = false;

const snapshot = () => JSON.parse(JSON.stringify(state));
// The Reverse button puts "reverse" before every effect card, so reverb and delay ring out after the
// reversed sound (a tail at the end, not a swell at the front). The fade knobs come last.
const fxChainOf = (s) => [...(s.reverse ? ["reverse"] : []), ...s.fx.filter((f) => f.on).map(fxText),
  ...(s.fadeIn > 0 ? [`fade in ${fmtNum(s.fadeIn, 0)}`] : []), ...(s.fadeOut > 0 ? [`fade out ${fmtNum(s.fadeOut, 0)}`] : [])].join(", ");
const fxChain = () => fxChainOf(state);

function fmtNum(v, step) {
  if (step >= 1) return String(Math.round(v));
  const a = Math.abs(v);
  return String(+v.toFixed(a >= 100 ? 0 : a >= 10 ? 1 : a >= 1 ? 2 : 3));
}

function fxText(f) {
  const spec = FX_SPECS[f.type];
  const parts = [f.type];
  for (const p of spec.params) {
    const v = f.values[p.k];
    if (p.flag) { if (v) parts.push(p.k); continue; }
    const s = p.choices ? v : fmtNum(v, p.step || 0);
    parts.push(p.pos ? s : `${p.k}=${s}`);
  }
  return parts.join(" ");
}

// ---------- server ----------
async function api(path, body) {
  const r = await fetch(path, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {});
  const data = await r.json();
  if (!r.ok) throw new Error(data.error || r.statusText);
  return data;
}

function requestBody() {
  const b = { engine: state.engine, preset: state.preset, seed: state.seed, fx: fxChain() };
  if (state.engine === "cinematic") {
    b.length = state.length; b.intensity = state.intensity; b.pitch = state.pitch;
    if (layersEdited()) b.layers = state.layers;
    if (state.added.length) b.addLayers = state.added;
  }
  else if (state.params) b.params = state.params;
  return b;
}

// transient: a knob is still moving; its render replaces the newest history entry instead of adding one.
function scheduleRender({ delay = 120, play = false, transient = false } = {}) {
  if (play) playAfter = true;
  nextTransient = transient;
  clearTimeout(renderTimer);
  renderTimer = setTimeout(doRender, delay);
}

async function doRender(extra = {}) {
  const seq = ++renderSeq, transient = nextTransient;
  nextTransient = false;
  $("busy").classList.add("on");
  try {
    const data = await api("/api/render", { ...requestBody(), ...extra });
    if (seq !== renderSeq) return;
    const buffer = wavToBuffer(Uint8Array.from(atob(data.wav), (c) => c.charCodeAt(0)));
    if (state.engine === "retro") state.params = data.info.params;
    current = { buffer, info: data.info, wavB64: data.wav, snapshot: snapshot(), transient };
    pushHistory(current);
    showSound();
    if (state.engine === "retro") buildRetroKnobs();
    if (playAfter && $("autoplay").checked) play();
    playAfter = false;
  } catch (e) {
    if (seq !== renderSeq) return;
    // No sound for these settings (e.g. every layer muted): drop the old one so Play stays silent.
    // The Layers panel stays up so the user can unmute.
    stop();
    current = null;
    playAfter = false;
    waveCache = null;
    drawWave(); drawSpectrum();
    $("bands").innerHTML = "";
    $("stats").innerHTML = "";
    $("notes").innerHTML = "";
    $("notes").append(el("div", null, e.message));
  } finally {
    if (seq === renderSeq) $("busy").classList.remove("on");
  }
}

// ---------- audio ----------
// Our server writes plain 16/24-bit PCM WAVs; read them straight into an AudioBuffer.
function wavToBuffer(bytes) {
  const v = new DataView(bytes.buffer);
  let off = 12, nch = 1, rate = 44100, bits = 16, start = 0, size = 0;
  while (off + 8 <= bytes.length) {
    const id = String.fromCharCode(bytes[off], bytes[off + 1], bytes[off + 2], bytes[off + 3]), len = v.getUint32(off + 4, true);
    if (id === "fmt ") { nch = v.getUint16(off + 10, true); rate = v.getUint32(off + 12, true); bits = v.getUint16(off + 22, true); }
    else if (id === "data") { start = off + 8; size = Math.min(len, bytes.length - start); }
    off += 8 + len + (len & 1);
  }
  const bps = bits / 8, n = Math.floor(size / (bps * nch));
  const buf = new AudioBuffer({ length: Math.max(1, n), numberOfChannels: nch, sampleRate: rate });
  const chans = Array.from({ length: nch }, (_, c) => buf.getChannelData(c));
  let p = start;
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < nch; c++) {
      if (bits === 16) chans[c][i] = v.getInt16(p, true) / 32768;
      else { let x = bytes[p] | (bytes[p + 1] << 8) | (bytes[p + 2] << 16); if (x & 0x800000) x -= 0x1000000; chans[c][i] = x / 8388608; }
      p += bps;
    }
  }
  return buf;
}

function ctx() {
  if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
  if (actx.state === "suspended") actx.resume();
  return actx;
}

function stop() {
  if (source) { source.onended = null; try { source.stop(); } catch (_) {} source = null; }
  cancelAnimationFrame(rafId);
  setPlayIcon(false);
  drawWave();
}

function play(at = 0) {
  if (!current) return;
  stop();
  const c = ctx();
  source = c.createBufferSource();
  source.buffer = current.buffer;
  source.connect(c.destination);
  source.onended = () => { source = null; setPlayIcon(false); cancelAnimationFrame(rafId); drawWave(); };
  playStart = c.currentTime - at;
  source.start(0, at);
  setPlayIcon(true);
  const tick = () => { drawWave((c.currentTime - playStart) / current.buffer.duration); rafId = requestAnimationFrame(tick); };
  tick();
}

function setPlayIcon(on) {
  $("play-icon").innerHTML = on
    ? '<rect x="6" y="5" width="4.5" height="14" rx="1" fill="currentColor"/><rect x="13.5" y="5" width="4.5" height="14" rx="1" fill="currentColor"/>'
    : '<path d="M7 4.5v15l13-7.5z" fill="currentColor"/>';
}

// ---------- drawing ----------
function fitCanvas(c) {
  const dpr = window.devicePixelRatio || 1, w = c.clientWidth, h = c.clientHeight;
  if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
  const g = c.getContext("2d");
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { g, w, h };
}

function columns(data, cols) {
  const out = new Float32Array(cols * 2), per = data.length / cols;
  for (let x = 0; x < cols; x++) {
    let lo = 0, hi = 0;
    const a = Math.floor(x * per), b = Math.max(a + 1, Math.floor((x + 1) * per));
    for (let i = a; i < b && i < data.length; i++) { const v = data[i]; if (v < lo) lo = v; if (v > hi) hi = v; }
    out[x * 2] = lo; out[x * 2 + 1] = hi;
  }
  return out;
}

let waveCache = null;
function drawWave(progress = -1) {
  const { g, w, h } = fitCanvas($("wave"));
  g.clearRect(0, 0, w, h);
  if (!current) return;
  const buf = current.buffer, stereo = buf.numberOfChannels > 1 && current.info.width > 0.05;
  const key = `${w}x${h}|${renderSeq}|${stereo}|${history.indexOf(current)}`;
  if (!waveCache || waveCache.key !== key || waveCache.buf !== buf) {
    const chans = stereo ? [buf.getChannelData(0), buf.getChannelData(1)] : [buf.getChannelData(0)];
    waveCache = { key, buf, cols: chans.map((d) => columns(d, Math.floor(w))) };
  }
  const lanes = waveCache.cols.length, laneH = h / lanes;
  const dur = buf.duration;
  // time grid
  g.strokeStyle = "#1d2229"; g.fillStyle = "#4d5560"; g.font = "10px ui-monospace, Consolas, monospace"; g.lineWidth = 1;
  const stepT = dur > 6 ? 1 : dur > 2.5 ? 0.5 : dur > 0.8 ? 0.25 : 0.05;
  for (let t = stepT; t < dur; t += stepT) {
    const x = Math.round((t / dur) * w) + 0.5;
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke();
    g.fillText(`${+t.toFixed(2)}s`, x + 4, 12);
  }
  waveCache.cols.forEach((cols, ci) => {
    const mid = laneH * ci + laneH / 2, amp = laneH / 2 - 6;
    g.strokeStyle = "#232931"; g.beginPath(); g.moveTo(0, mid + 0.5); g.lineTo(w, mid + 0.5); g.stroke();
    const n = cols.length / 2;
    const px = progress >= 0 ? progress * w : -1;
    for (const pass of [0, 1]) {
      g.beginPath();
      for (let x = 0; x < n; x++) g.lineTo(x, mid - cols[x * 2 + 1] * amp);
      for (let x = n - 1; x >= 0; x--) g.lineTo(x, mid - cols[x * 2] * amp);
      g.closePath();
      g.save();
      if (pass === 0) {
        const grad = g.createLinearGradient(0, mid - amp, 0, mid + amp);
        grad.addColorStop(0, "#ffcb7a"); grad.addColorStop(0.5, "#ff9a45"); grad.addColorStop(1, "#ffcb7a");
        g.fillStyle = grad; g.globalAlpha = px >= 0 ? 0.35 : 0.9;
        g.fill();
      } else if (px >= 0) {
        g.beginPath(); g.rect(0, 0, px, h); g.clip();
        g.beginPath();
        for (let x = 0; x < n; x++) g.lineTo(x, mid - cols[x * 2 + 1] * amp);
        for (let x = n - 1; x >= 0; x--) g.lineTo(x, mid - cols[x * 2] * amp);
        g.closePath();
        g.fillStyle = "#ffc06a"; g.fill();
      }
      g.restore();
    }
    if (lanes > 1) { g.fillStyle = "#5d6672"; g.fillText(ci ? "R" : "L", w - 14, laneH * ci + 14); }
  });
  if (progress >= 0 && progress <= 1) {
    g.fillStyle = "#fff"; g.fillRect(Math.round(progress * w), 0, 1.5, h);
  }
}

function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = a + len / 2;
        const tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
        const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr;
      }
    }
  }
}

// Average power spectrum of the whole sound (Hann windows, mono sum).
function spectrum(buf) {
  const N = 4096, L = buf.getChannelData(0), R = buf.numberOfChannels > 1 ? buf.getChannelData(1) : L;
  const pow = new Float64Array(N / 2), win = new Float64Array(N);
  for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (N - 1));
  const frames = Math.max(1, Math.floor(L.length / N)), stride = Math.max(1, Math.floor(frames / 120));
  let used = 0;
  for (let f = 0; f < frames; f += stride) {
    const re = new Float64Array(N), im = new Float64Array(N);
    for (let i = 0; i < N; i++) { const k = f * N + i; re[i] = k < L.length ? (L[k] + R[k]) * 0.5 * win[i] : 0; }
    fft(re, im);
    for (let i = 0; i < N / 2; i++) pow[i] += re[i] * re[i] + im[i] * im[i];
    used++;
  }
  for (let i = 0; i < N / 2; i++) pow[i] /= used;
  return { pow, binHz: buf.sampleRate / N };
}

function drawSpectrum() {
  const { g, w, h } = fitCanvas($("spectrum"));
  g.clearRect(0, 0, w, h);
  if (!current) return;
  const { pow, binHz } = current.spec || (current.spec = spectrum(current.buffer));
  const fx = (f) => (Math.log(f / 20) / Math.log(1000)) * w; // 20 Hz .. 20 kHz
  let max = 0;
  for (let i = 1; i < pow.length; i++) max = Math.max(max, pow[i]);
  g.font = "10px ui-monospace, Consolas, monospace"; g.lineWidth = 1;
  for (const f of [50, 100, 200, 500, 1000, 2000, 5000, 10000]) {
    const x = Math.round(fx(f)) + 0.5;
    g.strokeStyle = "#1d2229"; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke();
    g.fillStyle = "#4d5560"; g.fillText(f >= 1000 ? `${f / 1000}k` : f, x + 3, h - 4);
  }
  const db = (p) => clamp(1 + (10 * Math.log10(p / max + 1e-12)) / 72, 0, 1);
  const pts = [];
  for (let x = 0; x <= w; x += 2) {
    const f0 = 20 * Math.pow(1000, x / w), f1 = 20 * Math.pow(1000, (x + 2) / w);
    let a = Math.max(1, Math.floor(f0 / binHz)), b = Math.max(a + 1, Math.ceil(f1 / binHz)), s = 0;
    for (let i = a; i < b && i < pow.length; i++) s += pow[i];
    pts.push([x, h - 14 - db(s / (b - a)) * (h - 22)]);
  }
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, "rgba(255,181,71,.55)"); grad.addColorStop(1, "rgba(255,138,61,0)");
  g.beginPath(); g.moveTo(0, h - 14);
  pts.forEach(([x, y]) => g.lineTo(x, y));
  g.lineTo(w, h - 14); g.closePath(); g.fillStyle = grad; g.fill();
  g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.strokeStyle = "#ffb547"; g.lineWidth = 1.5; g.stroke();

  // energy per band, as share of the total
  const bands = [["Sub", 20, 60], ["Low", 60, 250], ["Mid", 250, 2000], ["High", 2000, 24000]];
  const sums = bands.map(([, lo, hi]) => { let s = 0; for (let i = Math.ceil(lo / binHz); i < Math.min(pow.length, hi / binHz); i++) s += pow[i]; return s; });
  const total = sums.reduce((a, b) => a + b, 0) || 1;
  $("bands").innerHTML = "";
  bands.forEach(([name, lo, hi], i) => {
    const pct = Math.round((sums[i] / total) * 100);
    const b = el("div", "band");
    b.append(el("small", null, `${name} · ${lo < 1000 ? lo : lo / 1000 + "k"}–${hi < 1000 ? hi : Math.round(hi / 1000) + "k"}`));
    const bar = el("div", "bar"), fill = el("i"); fill.style.width = pct + "%"; bar.append(fill);
    b.append(bar, el("b", null, pct + "%"));
    $("bands").append(b);
  });
}

function showSound() {
  const i = current.info;
  const stats = [["Length", `${i.duration.toFixed(2)}s`], ["Peak", `${i.peak_db} dB`], ["RMS", `${i.rms_db} dB`], ["Width", i.width.toFixed(2)]];
  $("stats").innerHTML = "";
  for (const [k, v] of stats) { const s = el("div", "stat", k); s.append(el("b", null, v)); $("stats").append(s); }
  if (i.clipped) { const s = el("div", "stat bad", "Clipped"); s.append(el("b", null, i.clipped)); $("stats").append(s); }
  $("notes").innerHTML = "";
  for (const n of i.notes || []) $("notes").append(el("div", null, n));
  $("seed").value = state.seed;
  const chain = fxChain();
  window.history.replaceState(null, "", `#${state.preset}/${state.seed}${chain ? "/" + encodeURIComponent(chain) : ""}`);
  $("export-name").value = `${state.preset}_${state.seed}`;
  $("export-msg").textContent = "";
  drawWave(); drawSpectrum(); drawHistory(); buildLayers();
}

// ---------- history ----------
function pushHistory(entry) {
  // A knob drag makes many renders: they replace each other, and the render on release settles the entry.
  if (history[0] && history[0].transient) history[0] = entry;
  else history.unshift(entry);
  if (history.length > 12) history.pop();
}

function clearHistory() {
  history.length = 0;
  if (current) { current.transient = false; history.push(current); }
  drawHistory();
}

function drawHistory() {
  const list = $("history");
  list.innerHTML = "";
  $("clear-history").disabled = history.length <= 1;
  history.forEach((h) => {
    const card = el("div", "hist" + (h === current ? " on" : ""));
    const c = el("canvas");
    const edited = (h.snapshot.layers && Object.values(h.snapshot.layers).some(isEdited)) || (h.snapshot.added && h.snapshot.added.length);
    card.append(c, el("div", null, `${niceName(h.snapshot.preset)} · ${h.snapshot.seed}${h.snapshot.reverse ? " · rev" : ""}${edited ? " · layers" : ""}`));
    card.title = h.snapshot.fx.filter((f) => f.on).map(fxText).join(", ") || "no effects";
    card.onclick = () => restore(h);
    list.append(card);
    requestAnimationFrame(() => {
      const { g, w, h: hh } = fitCanvas(c);
      const cols = columns(h.buffer.getChannelData(0), Math.floor(w));
      g.fillStyle = h === current ? "#ffb547" : "#6b7480";
      for (let x = 0; x < w; x++) { const lo = cols[x * 2], hi = cols[x * 2 + 1]; g.fillRect(x, hh / 2 - hi * hh / 2, 1, Math.max(1, (hi - lo) * hh / 2)); }
    });
  });
}

function restore(h) {
  stop();
  Object.assign(state, JSON.parse(JSON.stringify(h.snapshot)));
  current = h;
  renderSeq++; // drop any render in flight
  syncAll();
  showSound();
  if ($("autoplay").checked) play();
}

// ---------- knobs ----------
function makeKnob({ label, min, max, value, def, log, step, unit = "", signed, small, onInput, onCommit }) {
  const toNorm = (v) => log ? Math.log(v / min) / Math.log(max / min) : (v - min) / (max - min);
  const fromNorm = (t) => { t = clamp(t, 0, 1); let v = log ? min * Math.pow(max / min, t) : min + t * (max - min); if (step) v = Math.round(v / step) * step; return clamp(v, min, max); };
  const root = el("div", "knob" + (small ? " small" : ""));
  root.tabIndex = 0;
  root.title = `${label}: drag up/down (Shift = fine), scroll, double-click to reset`;
  const R = 20, C = 26, A0 = 135, SWEEP = 270;
  const arc = (a0, a1) => {
    const p = (a) => [C + R * Math.cos((a * Math.PI) / 180), C + R * Math.sin((a * Math.PI) / 180)];
    const [x0, y0] = p(a0), [x1, y1] = p(a1);
    return `M${x0} ${y0} A${R} ${R} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1} ${y1}`;
  };
  root.innerHTML = `<svg viewBox="0 0 52 52"><path class="track" d="${arc(A0, A0 + SWEEP)}" fill="none" stroke-width="4" stroke-linecap="round"/>
    <path class="fill" fill="none" stroke-width="4" stroke-linecap="round"/><circle class="cap" cx="26" cy="26" r="13" stroke-width="1"/>
    <line class="tick" x1="26" y1="26" x2="26" y2="16" stroke-width="2" stroke-linecap="round"/></svg>
    <div class="val"></div><div class="lbl"></div>`;
  root.querySelector(".lbl").textContent = label;
  const fill = root.querySelector(".fill"), tick = root.querySelector(".tick"), val = root.querySelector(".val");
  let t = toNorm(value);
  const show = () => {
    const v = fromNorm(t);
    const zero = signed ? clamp(toNorm(0), 0, 1) : 0, a = A0 + SWEEP * t, az = A0 + SWEEP * zero;
    const [s, e] = a < az ? [a, az] : [az, a];
    fill.setAttribute("d", e - s < 0.5 ? "" : arc(s, e));
    tick.setAttribute("transform", `rotate(${a + 90} 26 26)`);
    val.textContent = (unit === "Hz" && v >= 1000 ? `${+(v / 1000).toFixed(v >= 10000 ? 1 : 2)}k` : fmtNum(v, step || 0)) + (unit && unit !== "Hz" ? unit : unit === "Hz" ? "Hz" : "");
  };
  const set = (nt, commit) => { nt = clamp(nt, 0, 1); if (nt !== t) { t = nt; show(); onInput && onInput(fromNorm(t)); } if (commit && onCommit) onCommit(fromNorm(t)); };
  const svg = root.querySelector("svg");
  svg.addEventListener("pointerdown", (e) => {
    svg.setPointerCapture(e.pointerId); root.focus();
    let y = e.clientY;
    const move = (ev) => { const dy = y - ev.clientY; y = ev.clientY; set(t + dy / (ev.shiftKey ? 900 : 180), false); };
    const up = () => { svg.removeEventListener("pointermove", move); svg.removeEventListener("pointerup", up); set(t, true); };
    svg.addEventListener("pointermove", move); svg.addEventListener("pointerup", up);
  });
  root.addEventListener("wheel", (e) => { e.preventDefault(); set(t - Math.sign(e.deltaY) * (e.shiftKey ? 0.005 : 0.025), true); }, { passive: false });
  root.addEventListener("dblclick", () => set(toNorm(def !== undefined ? def : value), true));
  root.addEventListener("keydown", (e) => {
    if (e.key === "ArrowUp" || e.key === "ArrowRight") { e.preventDefault(); e.stopPropagation(); set(t + 0.02, true); }
    if (e.key === "ArrowDown" || e.key === "ArrowLeft") { e.preventDefault(); e.stopPropagation(); set(t - 0.02, true); }
  });
  show();
  return root;
}

function makeSeg(options, value, onPick, small) {
  const seg = el("div", "seg" + (small ? " small" : ""));
  for (const o of options) {
    const b = el("button", o === value ? "on" : "", String(o).replace(/_/g, " "));
    b.onclick = () => { seg.querySelectorAll("button").forEach((x) => x.classList.remove("on")); b.classList.add("on"); onPick(o); };
    seg.append(b);
  }
  return seg;
}

// ---------- sound controls ----------
function fadeKnobs(row) {
  row.append(makeKnob({ label: "Fade in", min: 0, max: 4, value: state.fadeIn, def: 0, step: 0.01, unit: "s",
    onInput: (v) => { state.fadeIn = v; scheduleRender({ delay: 220, transient: true }); }, onCommit: () => scheduleRender({ play: true }) }));
  row.append(makeKnob({ label: "Fade out", min: 0, max: 4, value: state.fadeOut, def: 0, step: 0.01, unit: "s",
    onInput: (v) => { state.fadeOut = v; scheduleRender({ delay: 220, transient: true }); }, onCommit: () => scheduleRender({ play: true }) }));
}

function buildSoundControls() {
  const row = $("sound-knobs");
  row.innerHTML = "";
  $("retro-tools").hidden = state.engine !== "retro";
  if (state.engine === "cinematic") {
    const p = META.cinematic.find((c) => c.name === state.preset);
    row.append(makeKnob({ label: "Length", min: 0.05, max: 20, value: state.length, def: p.length, log: true, unit: "s",
      onInput: (v) => { state.length = +v.toFixed(2); scheduleRender({ delay: 250, transient: true }); }, onCommit: () => scheduleRender({ play: true }) }));
    row.append(makeKnob({ label: "Intensity", min: 0, max: 1, value: state.intensity, def: 0.6,
      onInput: (v) => { state.intensity = +v.toFixed(3); scheduleRender({ delay: 250, transient: true }); }, onCommit: () => scheduleRender({ play: true }) }));
    row.append(makeKnob({ label: "Pitch", min: -24, max: 24, value: state.pitch, def: 0, step: 0.5, unit: "st", signed: true,
      onInput: (v) => { state.pitch = v; scheduleRender({ delay: 250, transient: true }); }, onCommit: () => scheduleRender({ play: true }) }));
    fadeKnobs(row);
  } else buildRetroKnobs();
}

function buildRetroKnobs() {
  if (state.engine !== "retro" || !state.params) return;
  const row = $("sound-knobs");
  if (row.contains(document.activeElement) && row.dataset.preset === state.preset + state.seed) return; // don't rebuild under the user's hand
  row.dataset.preset = state.preset + state.seed;
  row.innerHTML = "";
  for (const k of META.retroKnobs) {
    row.append(makeKnob({ label: RETRO_LABELS[k.key] || k.key, min: k.signed ? -1 : 0, max: 1, value: state.params[k.key] || 0,
      signed: k.signed, onInput: (v) => { state.params = { ...state.params, [k.key]: +v.toFixed(4) }; scheduleRender({ delay: 180, transient: true }); },
      onCommit: () => scheduleRender({ play: true }) }));
  }
  fadeKnobs(row);
  const seg = $("wave-type");
  seg.replaceWith(Object.assign(makeSeg(WAVE_NAMES, WAVE_NAMES[state.params.wave_type] || "square", (w) => {
    state.params = { ...state.params, wave_type: WAVE_NAMES.indexOf(w) }; scheduleRender({ delay: 0, play: true });
  }, true), { id: "wave-type" }));
}

// ---------- layers (cinematic) ----------
// Each layer of the built recipe gets a row: mute, solo, gain, pan, tone (filter cutoffs) and
// pitch (oscillator). The server applies these to the recipe, so exports keep them exactly.
let layersKey = "";
const isEdited = (e) => e && (e.mute || e.solo || e.gain || e.pan || e.tone || e.pitch);
const layersEdited = () => Object.values(state.layers).some(isEdited);

function sourceLabel(src) {
  if (!src) return "";
  if (src.type === "noise") return `${src.color || "white"} noise`;
  if (src.type === "shepard") return `shepard ${src.wave || "sine"}`;
  if (src.type === "sample") return "sample";
  return src.type;
}

function buildLayers() {
  const panel = $("layers-panel"), recipe = current && current.info.recipe;
  panel.hidden = state.engine !== "cinematic" || !recipe;
  if (panel.hidden) return;
  const layers = recipe.layers.map((l, i) => ({ name: l.name || `layer ${i + 1}`, src: l.source, filter: !!l.filter,
    osc: !!l.source && (l.source.freq !== undefined || ["shepard", "sample"].includes(l.source.type)) }));
  // Rebuild rows when names change or a layer gains/loses a filter (so its Tone knob appears).
  const key = state.preset + "|" + layers.map((l) => l.name + (l.filter ? "~" : "")).join(",");
  if (key !== layersKey) {
    layersKey = key;
    const list = $("layers");
    list.innerHTML = "";
    const head = el("div", "layer layer-head");
    const tips = { M: "Mute", S: "Solo: hear only soloed layers", Gain: "Layer volume (dB)", Pan: "Left / right",
      Tone: "Moves this layer's filter (semitones)", Pitch: "Moves this layer's oscillator pitch (semitones)" };
    head.append(el("span"), ...["M", "S", "Gain", "Pan", "Tone", "Pitch"].map((t) => Object.assign(el("span", null, t), { title: tips[t] })));
    list.append(head);
    for (const l of layers) list.append(layerRow(l));
  }
  updateLayerRows();
}

// Sources for "+ Add layer", with starting values (the server turns them into a recipe layer).
const ADD_SOURCES = [
  { group: "Tones", label: "Sine", hint: "pure tone, subs", spec: { type: "sine", freq: 55, filter: "off" } },
  { group: "Tones", label: "Triangle", hint: "soft tone", spec: { type: "triangle", freq: 110, filter: "off" } },
  { group: "Tones", label: "Saw", hint: "bright and buzzy", spec: { type: "saw", freq: 110, filter: "lp", cutoff: 1500 } },
  { group: "Tones", label: "Square", hint: "hollow, retro", spec: { type: "square", freq: 110, filter: "lp", cutoff: 2000 } },
  { group: "Tones", label: "Supersaw", hint: "wide detuned saws", spec: { type: "supersaw", freq: 110, filter: "lp", cutoff: 3000 } },
  { group: "Tones", label: "FM", hint: "bell, metal or brass tone", spec: { type: "fm", freq: 110, filter: "off" } },
  { group: "Tones", label: "Metallic", hint: "cymbal and bell source", spec: { type: "metallic", freq: 400, filter: "hp", cutoff: 5000 } },
  { group: "Tones", label: "Shepard", hint: "endless rise (glide = how far)", spec: { type: "shepard", freq: 40, glide: 24, filter: "off" } },
  { group: "Noise", label: "White", name: "white noise", hint: "hiss, air, sweeps", spec: { type: "noise", color: "white", filter: "bp", cutoff: 2000 } },
  { group: "Noise", label: "Pink", name: "pink noise", hint: "softer noise, whooshes", spec: { type: "noise", color: "pink", filter: "lp", cutoff: 4000 } },
  { group: "Noise", label: "Brown", name: "brown noise", hint: "rumble", spec: { type: "noise", color: "brown", filter: "lp", cutoff: 400 } },
  { group: "Noise", label: "Crackle", hint: "grit, fire, gravel, debris (freq = grains/s)", spec: { type: "crackle", freq: 800, filter: "bp", cutoff: 3000 } },
  { group: "Sample", label: "WAV / MP3 file…", sample: true, hint: "your own recording (WAV, MP3, OGG, FLAC). You can also drop a file on the Layers panel." },
];

function addLayer(src) {
  const base = "+" + (src.name || src.label).toLowerCase();
  const taken = new Set([...(current && current.info.recipe ? current.info.recipe.layers.map((l) => l.name) : []), ...state.added.map((a) => a.name)]);
  let name = base;
  for (let i = 2; taken.has(name); i++) name = `${base} ${i}`;
  state.added.push({ name, glide: 0, q: 0.8, attack: 0.005, decay: Math.min(1.5, state.length || 1.5), start: 0, drive: 0, cutoff: 1000, ...src.spec });
  scheduleRender({ delay: 0, play: true });
}

// ---------- sample layers ----------
// The browser decodes the file (anything it can play: WAV, MP3, OGG, FLAC), resamples it to 48 kHz
// and sends float32 PCM to the server, which saves a WAV in <export folder>/samples/.
const SAMPLE_RATE = 48000, SAMPLE_MAX_S = 120;
async function uploadSample(file) {
  if (state.engine !== "cinematic" || !current) return;
  if (state.added.length >= 8) { showNote("At most 8 added layers."); return; }
  showNote(`Loading ${file.name}…`);
  try {
    if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
    let dec;
    try { dec = await actx.decodeAudioData(await file.arrayBuffer()); }
    catch (_) { throw new Error(`${file.name}: the browser can't decode this file (try WAV or MP3)`); }
    const nch = Math.min(2, dec.numberOfChannels);
    const dur = Math.min(dec.duration, SAMPLE_MAX_S);
    const off = new OfflineAudioContext(nch, Math.max(1, Math.round(dur * SAMPLE_RATE)), SAMPLE_RATE);
    const node = off.createBufferSource();
    node.buffer = dec; node.connect(off.destination); node.start();
    const res = await off.startRendering();
    const pcm = new Float32Array(res.length * nch);
    for (let c = 0; c < nch; c++) pcm.set(res.getChannelData(c), c * res.length);
    const q = new URLSearchParams({ name: file.name, rate: SAMPLE_RATE, channels: nch });
    const r = await fetch("/api/sample?" + q, { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: pcm });
    const info = await r.json();
    if (!r.ok) throw new Error(info.error || r.statusText);
    const stem = file.name.replace(/\.[^.]+$/, "").replace(/[^\w\- ]+/g, "").trim().slice(0, 18) || "sample";
    addLayer({ label: stem, spec: { type: "sample", file: info.file, dur: info.length, trim: 0, decay: Math.min(30, info.length),
      attack: 0.002, fade: 0.05, filter: "off", reverse: false } });
    if (dec.duration > SAMPLE_MAX_S) showNote(`${file.name}: only the first ${SAMPLE_MAX_S} s were loaded.`);
  } catch (e) { showNote(e.message); }
}

function showNote(text) {
  $("notes").innerHTML = "";
  $("notes").append(el("div", null, text));
}

function removeLayer(name) {
  state.added = state.added.filter((a) => a.name !== name);
  delete state.layers[name];
  scheduleRender({ delay: 0, play: true });
}

// Extra controls under an added layer's row.
function addedControls(a) {
  const box = el("div", "layer-extra");
  const knobs = el("div", "knob-row");
  const knob = (k, opts) => knobs.append(makeKnob({ ...opts, value: a[k], small: true,
    onInput: (v) => { a[k] = v; scheduleRender({ delay: 220, transient: true }); }, onCommit: () => scheduleRender({ play: true }) }));
  if (a.type === "sample") {
    const max = Math.max(0.05, a.dur || 30);
    knob("start", { label: "start", min: 0, max: 10, def: 0, step: 0.01, unit: "s" });
    knob("trim", { label: "trim", min: 0, max: max, def: 0, step: 0.005, unit: "s" });
    knob("decay", { label: "length", min: 0.02, max: Math.min(30, max), def: Math.min(30, max), log: true, unit: "s" });
    knob("attack", { label: "attack", min: 0, max: 2, def: 0.002, step: 0.001, unit: "s" });
    knob("fade", { label: "fade", min: 0, max: Math.min(30, max), def: 0.05, step: 0.005, unit: "s" });
    knob("cutoff", { label: "cutoff", min: 20, max: 20000, def: 1000, log: true, unit: "Hz" });
    knob("q", { label: "reso", min: 0.5, max: 10, def: 0.8, log: true });
    knob("drive", { label: "drive", min: 0, max: 1, def: 0 });
    const rev = el("button", "btn small rev" + (a.reverse ? " on" : ""), "⇄ reverse");
    rev.title = "Play this sample backwards";
    rev.setAttribute("aria-pressed", !!a.reverse);
    rev.onclick = () => { a.reverse = !a.reverse; rev.classList.toggle("on", a.reverse); rev.setAttribute("aria-pressed", a.reverse); scheduleRender({ delay: 0, play: true }); };
    const seg = makeSeg(["off", "lp", "hp", "bp"], a.filter, (v) => { a.filter = v; scheduleRender({ delay: 0, play: true }); }, true);
    seg.title = "Filter: off, low-pass, high-pass, band-pass";
    const filt = el("div", "filter-pick");
    filt.append(el("small", null, "filter"), seg, rev);
    box.append(filt, knobs);
    return box;
  }
  if (a.type !== "noise") {
    const dens = a.type === "crackle";
    knob("freq", { label: dens ? "density" : a.type === "shepard" ? "low" : "freq", min: 20, max: 8000, def: a.freq, log: true, unit: dens ? "/s" : "Hz" });
    knob("glide", { label: "glide", min: -48, max: 48, def: 0, step: 1, unit: "st", signed: true });
  }
  knob("cutoff", { label: "cutoff", min: 20, max: 20000, def: 1000, log: true, unit: "Hz" });
  knob("q", { label: "reso", min: 0.5, max: 10, def: 0.8, log: true });
  knob("attack", { label: "attack", min: 0, max: 2, def: 0.005, step: 0.005, unit: "s" });
  knob("decay", { label: "decay", min: 0.02, max: 20, def: 1.5, log: true, unit: "s" });
  knob("start", { label: "start", min: 0, max: 10, def: 0, step: 0.01, unit: "s" });
  knob("drive", { label: "drive", min: 0, max: 1, def: 0 });
  const seg = makeSeg(["off", "lp", "hp", "bp"], a.filter, (v) => { a.filter = v; scheduleRender({ delay: 0, play: true }); }, true);
  seg.title = "Filter: off, low-pass, high-pass, band-pass";
  const filt = el("div", "filter-pick");
  filt.append(el("small", null, "filter"), seg);
  box.append(filt, knobs);
  return box;
}

function layerRow(l) {
  const e = () => (state.layers[l.name] = state.layers[l.name] || {});
  const added = state.added.find((a) => a.name === l.name);
  const row = el("div", "layer" + (added ? " added" : ""));
  row.dataset.name = l.name;
  const name = el("div", "layer-name");
  name.append(el("b", null, l.name), el("small", null, sourceLabel(l.src)));
  if (added) {
    const x = el("button", "mini remove", "✕");
    x.title = "Remove this layer";
    x.onclick = () => removeLayer(l.name);
    name.querySelector("b").append(x);
  }
  const toggle = (txt, k, title) => {
    const b = el("button", "ms " + k, txt);
    b.title = title;
    b.onclick = () => { e()[k] = !e()[k]; updateLayerRows(); scheduleRender({ delay: 0, play: true }); };
    return b;
  };
  row.append(name, toggle("M", "mute", "Mute this layer"), toggle("S", "solo", "Solo: hear only soloed layers"));
  const knob = (k, opts) => makeKnob({ ...opts, value: (state.layers[l.name] || {})[k] || 0, def: 0, small: true,
    onInput: (v) => { e()[k] = v; updateLayerRows(); scheduleRender({ delay: 220, transient: true }); },
    onCommit: () => scheduleRender({ play: true }) });
  row.append(knob("gain", { label: "Gain", min: -24, max: 12, step: 0.5, unit: "dB", signed: true }));
  row.append(knob("pan", { label: "Pan", min: -1, max: 1, step: 0.01, signed: true }));
  row.append(l.filter ? knob("tone", { label: "Tone", min: -24, max: 24, step: 0.5, unit: "st", signed: true }) : el("div", "knob-gap"));
  row.append(l.osc ? knob("pitch", { label: "Pitch", min: -24, max: 24, step: 1, unit: "st", signed: true }) : el("div", "knob-gap"));
  if (!added) return row;
  const group = el("div", "layer-group");
  group.append(row, addedControls(added));
  return group;
}

function updateLayerRows() {
  const solo = Object.values(state.layers).some((e) => e && e.solo);
  document.querySelectorAll("#layers .layer[data-name]").forEach((row) => {
    const e = state.layers[row.dataset.name] || {};
    row.querySelector(".ms.mute").classList.toggle("on", !!e.mute);
    row.querySelector(".ms.solo").classList.toggle("on", !!e.solo);
    row.classList.toggle("silent", !!e.mute || (solo && !e.solo));
  });
  $("layers-reset").disabled = !layersEdited() && !state.added.length;
}

function resetLayers() {
  state.layers = {};
  state.added = [];
  layersKey = "";
  buildLayers();
  scheduleRender({ delay: 0, play: true });
}

// ---------- effects ----------
function addFx(type) {
  const values = {};
  for (const p of FX_SPECS[type].params) values[p.k] = p.def;
  state.fx.push({ type, on: true, values });
  buildFx();
  scheduleRender({ delay: 0, play: true });
}

function buildFx() {
  const list = $("fx-list");
  list.innerHTML = "";
  $("fx-empty").hidden = state.fx.length > 0;
  state.fx.forEach((f, idx) => {
    const spec = FX_SPECS[f.type];
    const card = el("div", "fx-card" + (f.on ? "" : " off"));
    const head = el("div", "fx-card-head");
    const power = el("button", "power" + (f.on ? " on" : ""));
    power.title = f.on ? "Bypass" : "Enable";
    power.onclick = () => { f.on = !f.on; buildFx(); scheduleRender({ delay: 0, play: true }); };
    head.append(power, el("span", "name", spec.label));
    const mini = (txt, title, fn, disabled) => { const b = el("button", "mini", txt); b.title = title; b.disabled = disabled; if (disabled) b.style.opacity = .25; b.onclick = fn; head.append(b); };
    mini("↑", "Move up", () => { [state.fx[idx - 1], state.fx[idx]] = [state.fx[idx], state.fx[idx - 1]]; buildFx(); scheduleRender({ delay: 0, play: true }); }, idx === 0);
    mini("↓", "Move down", () => { [state.fx[idx + 1], state.fx[idx]] = [state.fx[idx], state.fx[idx + 1]]; buildFx(); scheduleRender({ delay: 0, play: true }); }, idx === state.fx.length - 1);
    mini("✕", "Remove", () => { state.fx.splice(idx, 1); buildFx(); scheduleRender({ delay: 0, play: true }); });
    card.append(head);
    const choices = el("div", "choices"), knobs = el("div", "knob-row");
    for (const p of spec.params) {
      if (p.choices) choices.append(makeSeg(p.choices, f.values[p.k], (v) => {
        f.values[p.k] = v;
        if (p.sets && p.sets[v]) { Object.assign(f.values, p.sets[v]); buildFx(); }
        scheduleRender({ delay: 0, play: true });
      }, true));
      else if (p.flag) choices.append(makeSeg(["off", p.label || p.k], f.values[p.k] ? (p.label || p.k) : "off", (v) => { f.values[p.k] = v !== "off"; scheduleRender({ delay: 0, play: true }); }, true));
      else knobs.append(makeKnob({ label: p.label || p.k, min: p.min, max: p.max, value: f.values[p.k], def: p.def, log: p.log, step: p.step,
        unit: p.unit, signed: p.min < 0 && p.max > 0, small: true,
        onInput: (v) => { f.values[p.k] = v; scheduleRender({ delay: 220, transient: true }); }, onCommit: () => scheduleRender({ play: true }) }));
    }
    if (choices.children.length) card.append(choices);
    if (knobs.children.length) card.append(knobs);
    list.append(card);
  });
}

// "reverb hall wet=0.3, delay 280" -> cards (positional values fill the spec's pos params in order).
function parseChain(text) {
  const out = [];
  for (const item of text.split(",").map((x) => x.trim()).filter(Boolean)) {
    const [type, ...args] = item.split(/\s+/);
    const spec = FX_SPECS[type];
    if (!spec) continue;
    const values = {};
    for (const p of spec.params) values[p.k] = p.flag ? false : p.def;
    const posParams = spec.params.filter((p) => p.pos);
    let pi = 0;
    for (const a of args) {
      const eq = a.indexOf("=");
      const p = eq > 0 ? spec.params.find((q) => q.k === a.slice(0, eq)) : spec.params.find((q) => q.flag && q.k === a) || posParams[pi++];
      if (!p) continue;
      const raw = eq > 0 ? a.slice(eq + 1) : a;
      values[p.k] = p.flag ? true : p.choices ? raw : clamp(parseFloat(raw) || p.def, p.min, p.max);
    }
    out.push({ type, on: true, values });
  }
  return out;
}

function buildFxMenu() {
  const menu = $("fx-menu");
  for (const [type, spec] of Object.entries(FX_SPECS)) {
    if (!META.effects[type]) continue;
    const b = el("button", null, spec.label);
    b.append(el("small", null, spec.hint));
    b.onclick = () => { menu.hidden = true; addFx(type); };
    menu.append(b);
  }
  $("add-fx").onclick = (e) => { e.stopPropagation(); menu.hidden = !menu.hidden; };
  document.addEventListener("click", (e) => { if (!menu.contains(e.target)) menu.hidden = true; });
}

// ---------- presets ----------
function selectPreset(engine, name, { seed } = {}) {
  stop();
  state.engine = engine; state.preset = name;
  state.seed = seed !== undefined ? seed : state.seed;
  state.params = null;
  state.pitch = 0;
  state.layers = {};
  state.added = [];
  if (engine === "cinematic") state.length = META.cinematic.find((c) => c.name === name).length;
  syncAll();
  scheduleRender({ delay: 0, play: true });
}

function syncAll() {
  document.querySelectorAll(".preset-list li").forEach((li) => li.classList.toggle("on", li.dataset.name === state.preset));
  const c = META.cinematic.find((x) => x.name === state.preset);
  $("engine-tag").textContent = c ? `${c.group === "game" ? "game" : "cinematic"} · ${c.category.toLowerCase()} · 48 kHz stereo` : "retro · jsfxr";
  document.querySelectorAll(".tree-cat").forEach((s) => s.classList.toggle("has-on", !!s.querySelector("li.on")));
  $("title").textContent = niceName(state.preset);
  $("describe").textContent = c ? c.describe : "8-bit game sound. Shape it with the knobs, or mutate for variations.";
  $("seed").value = state.seed;
  $("reverse").classList.toggle("on", state.reverse);
  $("reverse").setAttribute("aria-pressed", state.reverse);
  $("sound-knobs").dataset.preset = "";
  layersKey = "";
  if (state.engine !== "cinematic") $("layers-panel").hidden = true;
  buildSoundControls();
  buildFx();
}

function newSeed() { state.seed = Math.floor(Math.random() * 999999) + 1; state.params = null; stop(); scheduleRender({ delay: 0, play: true }); $("seed").value = state.seed; }
function stepSeed(d) { state.seed = Math.max(1, state.seed + d); state.params = null; stop(); scheduleRender({ delay: 0, play: true }); $("seed").value = state.seed; }

// ---------- export: WAV, recipe or both; download or save to a folder ----------
// The recipe carries a "studio" block (preset, seed, knobs, layer edits, added layers, effects), so
// "Open recipe" brings the sound back exactly as it was, still editable. The rest of the recipe is what
// "sfx render" rebuilds the WAV from.
const WHAT_KEY = "sfx.exportWhat";
const WHAT = { WAV: "wav", Recipe: "recipe", Both: "both" };
let exportWhat = "both";
try { exportWhat = Object.values(WHAT).includes(localStorage.getItem(WHAT_KEY)) ? localStorage.getItem(WHAT_KEY) : "both"; } catch {}

// Settings to store: everything but the retro params, which the recipe already holds in full.
const studioOf = (snap) => ({ version: 1, ...snap });
const exportBase = () => (($("export-name").value || "").trim().replace(/\.(wav|json)$/i, "").replace(/[^\w\-. ]+/g, "_") || "sound");

function recipeJson() {
  const i = current.info, studio = studioOf(current.snapshot);
  const stats = { duration: i.duration, peak_db: i.peak_db, rms_db: i.rms_db, width: i.width };
  if (current.snapshot.engine === "cinematic") {
    const { info: _i, studio: _s, ...recipe } = i.recipe;
    return { name: exportBase() + ".recipe.json", data: { ...recipe, info: { preset: current.snapshot.preset, ...stats }, studio } };
  }
  const fx = fxChainOf(current.snapshot);
  return { name: exportBase() + ".sfxr.json",
    data: { preset: current.snapshot.preset, seed: current.snapshot.seed, ...stats, url: i.url, ...(fx ? { fx } : {}), params: i.params, studio } };
}

function saveBlob(blob, name) {
  const a = el("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

async function downloadNow() {
  const msg = $("export-msg");
  if (!current) { msg.className = "export-msg err"; msg.textContent = "Nothing to download yet."; return; }
  msg.className = "export-msg";
  const names = [];
  if (exportWhat !== "recipe") {
    saveBlob(new Blob([Uint8Array.from(atob(current.wavB64), (c) => c.charCodeAt(0))], { type: "audio/wav" }), exportBase() + ".wav");
    names.push(exportBase() + ".wav");
  }
  if (exportWhat !== "wav") {
    if (names.length) await new Promise((r) => setTimeout(r, 250)); // browsers drop a second download fired at once
    const r = recipeJson();
    saveBlob(new Blob([JSON.stringify(r.data, null, 2) + "\n"], { type: "application/json" }), r.name);
    names.push(r.name);
  }
  const usesSamples = current.snapshot.added && current.snapshot.added.some((a) => a.type === "sample");
  msg.textContent = `Downloaded ${names.join(" + ")}` + (usesSamples && exportWhat !== "wav" ? ". Its sample layers point at the export folder's samples/." : "");
}

async function exportNow() {
  const msg = $("export-msg");
  msg.className = "export-msg"; msg.textContent = "Saving…";
  try {
    const r = await api("/api/export", { ...requestBody(), what: exportWhat, studio: studioOf(snapshot()),
      folder: $("export-dir").value, name: $("export-name").value });
    msg.textContent = `Saved ${exportWhat === "both" ? r.file + " + recipe" : r.file}`;
  } catch (e) { msg.className = "export-msg err"; msg.textContent = e.message; }
}

// ---------- open a saved recipe ----------
const DEFAULTS = { reverse: false, fadeIn: 0, fadeOut: 0, fx: [], layers: {}, added: [], params: null, pitch: 0, intensity: 0.6 };

// Reverse, fades and effects from a chain string ("reverse, reverb hall wet=0.3, fade out 1").
function chainToState(text, into) {
  const items = String(text || "").split(",").map((x) => x.trim()).filter(Boolean);
  for (let m; items.length && (m = items[items.length - 1].match(/^fade (in|out) ([\d.]+)$/));) { into[m[1] === "in" ? "fadeIn" : "fadeOut"] = +m[2]; items.pop(); }
  if (items[0] === "reverse") { into.reverse = true; items.shift(); }
  else if (items[items.length - 1] === "reverse") { into.reverse = true; items.pop(); } // older links
  into.fx = parseChain(items.join(", "));
  return into;
}

// A studio block restores everything. Files without one (made by "sfx gen" or an older studio)
// open as their preset and seed, plus whatever settings the file names.
function studioFromFile(json) {
  if (!json || typeof json !== "object") throw new Error("Not a recipe file.");
  if (json.studio && json.studio.engine && json.studio.preset) {
    const { version: _v, ...s } = json.studio;
    return { state: s, full: true };
  }
  if (json.engine === "layer") {
    const info = json.info || {};
    if (!info.preset) throw new Error("This recipe has no preset in it (written by hand?). Render it with: sfx render <file>");
    const s = { engine: "cinematic", preset: info.preset, seed: json.seed || 1, length: json.length };
    if (info.intensity !== undefined) s.intensity = info.intensity;
    if (info.pitch) s.pitch = info.pitch;
    if (info.fx) chainToState(info.fx, s);
    return { state: s, full: false };
  }
  if (json.params) {
    const preset = META.retro.includes(json.preset) ? json.preset : META.retro[0];
    return { state: chainToState(json.fx, { engine: "retro", preset, seed: json.seed || 1, params: json.params }), full: true };
  }
  throw new Error("Not a recipe file: expected a .recipe.json or .sfxr.json from sfx.");
}

async function openRecipe(file) {
  try {
    if (file.size > 4 << 20) throw new Error("That file is too big to be a recipe.");
    let json;
    try { json = JSON.parse(await file.text()); } catch { throw new Error(`${file.name} is not valid JSON.`); }
    const { state: s, full } = studioFromFile(json);
    const known = s.engine === "cinematic" ? META.cinematic.find((c) => c.name === s.preset) : META.retro.includes(s.preset);
    if (!known) throw new Error(`This recipe uses the preset "${s.preset}", which this version doesn't have.`);
    if (s.engine === "cinematic" && !(s.length > 0)) s.length = known.length;
    stop();
    Object.assign(state, JSON.parse(JSON.stringify(DEFAULTS)), s);
    syncAll();
    revealPreset();
    playAfter = true;
    await doRender();
    $("export-name").value = file.name.replace(/(\.recipe|\.sfxr)?\.json$/i, "");
    const m = $("export-msg");
    m.className = "export-msg";
    m.textContent = full ? `Opened ${file.name}` : `Opened ${file.name}: made outside the studio, so it opens as its preset, seed and settings.`;
  } catch (e) { const m = $("export-msg"); m.className = "export-msg err"; m.textContent = e.message; }
}

const isJsonFile = (f) => f && (/\.json$/i.test(f.name) || f.type === "application/json");

// ---------- preset sidebar: groups and categories that fold, plus search ----------
// Open/closed state is kept in localStorage ("cinematic", "game/Combat", ...). Categories start closed;
// the one holding the current sound opens on start. Searching shows every match, ignoring the folds.
const OPEN_KEY = "sfx.open";
let openSet = null;
function loadOpen() {
  try { const v = JSON.parse(localStorage.getItem(OPEN_KEY)); if (Array.isArray(v)) return new Set(v); } catch {}
  return new Set(["cinematic", "game", "retro"]);
}
function saveOpen() { try { localStorage.setItem(OPEN_KEY, JSON.stringify([...openSet])); } catch {} }
const CHEV = '<svg class="chev" viewBox="0 0 10 10" aria-hidden="true"><path d="M3 1.5l3.5 3.5L3 8.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function foldable(cls, headCls, key, label, count) {
  const sec = el("section", cls);
  sec.dataset.key = key;
  const head = el("button", headCls);
  head.innerHTML = CHEV;
  head.append(el("span", null, label), el("span", "count", String(count)));
  head.setAttribute("aria-expanded", "false");
  head.onclick = () => setOpen(sec, !sec.classList.contains("open"), true);
  sec.append(head);
  return sec;
}
function setOpen(sec, on, save) {
  sec.classList.toggle("open", on);
  sec.querySelector("button").setAttribute("aria-expanded", on);
  if (!save || $("preset-filter").value.trim()) return;
  if (on) openSet.add(sec.dataset.key); else openSet.delete(sec.dataset.key);
  saveOpen();
}

function buildPresetTree() {
  openSet = loadOpen();
  const tree = $("preset-tree");
  const item = (name, engine, describe) => {
    const li = el("li", null, niceName(name));
    li.dataset.name = name;
    li.dataset.search = `${name} ${niceName(name)} ${describe || ""}`.toLowerCase();
    if (describe) li.title = describe;
    li.onclick = () => selectPreset(engine, name);
    return li;
  };
  const groups = [
    ["cinematic", "Cinematic", META.cinematic.filter((c) => c.group !== "game")],
    ["game", "Game", META.cinematic.filter((c) => c.group === "game")],
  ];
  for (const [key, label, items] of groups) {
    const g = foldable("tree-group", "group-head", key, label, items.length);
    const body = el("div", "group-body");
    const cats = new Map();
    for (const it of items) { if (!cats.has(it.category)) cats.set(it.category, []); cats.get(it.category).push(it); }
    for (const [cat, list] of cats) {
      const c = foldable("tree-cat", "cat-head", `${key}/${cat}`, cat, list.length);
      c.dataset.cat = cat.toLowerCase();
      const ul = el("ul", "preset-list");
      for (const it of list) ul.append(item(it.name, "cinematic", it.describe));
      c.append(ul);
      body.append(c);
    }
    g.append(body);
    tree.append(g);
  }
  const r = foldable("tree-group", "group-head", "retro", "Retro · 8-bit", META.retro.length);
  const body = el("div", "group-body"), c = el("section", "tree-cat open"), ul = el("ul", "preset-list");
  for (const name of META.retro) ul.append(item(name, "retro", "8-bit jsfxr sound"));
  c.append(ul); body.append(c); r.append(body); tree.append(r);
  tree.querySelectorAll("section[data-key]").forEach((s) => setOpen(s, openSet.has(s.dataset.key), false));

  $("preset-filter").placeholder = `Search ${META.cinematic.length + META.retro.length} sounds`;
  $("preset-filter").oninput = filterPresets;
  $("preset-filter").onkeydown = (e) => {
    if (e.key === "Escape") { $("preset-filter").value = ""; filterPresets(); $("preset-filter").blur(); }
    else if (e.key === "Enter") { const li = [...tree.querySelectorAll("li")].find((x) => !x.hidden); if (li) li.click(); }
  };
  $("fold-all").onclick = () => {
    $("preset-filter").value = ""; filterPresets();
    tree.querySelectorAll(".tree-cat[data-key]").forEach((s) => setOpen(s, false, true));
  };
}

// Open the category that holds the current sound and scroll it into view.
function revealPreset() {
  const li = $("preset-tree").querySelector(`li[data-name="${CSS.escape(state.preset)}"]`);
  if (!li) return;
  for (let s = li.closest("section[data-key]"); s; s = s.parentElement.closest("section[data-key]")) setOpen(s, true, true);
  li.scrollIntoView({ block: "nearest" });
}

function filterPresets() {
  const q = $("preset-filter").value.trim().toLowerCase(), words = q.split(/\s+/).filter(Boolean);
  const tree = $("preset-tree");
  let any = false;
  tree.querySelectorAll(".tree-cat").forEach((c) => {
    let n = 0;
    c.querySelectorAll("li").forEach((li) => {
      const hay = li.dataset.search + " " + (c.dataset.cat || "");
      const show = words.every((w) => hay.includes(w));
      li.hidden = !show;
      if (show) n++;
    });
    c.hidden = q && n === 0;
    const cnt = c.querySelector(".cat-head .count");
    if (cnt) cnt.textContent = q ? `${n}` : String(c.querySelectorAll("li").length);
    if (n) any = true;
  });
  tree.querySelectorAll(".tree-group").forEach((g) => {
    const n = [...g.querySelectorAll("li")].filter((li) => !li.hidden).length;
    g.hidden = q && n === 0;
    g.querySelector(".group-head .count").textContent = String(q ? n : g.querySelectorAll("li").length);
  });
  // While searching every match shows; clearing the search restores the saved folds.
  tree.querySelectorAll("section[data-key]").forEach((s) => {
    s.classList.toggle("open", q ? true : openSet.has(s.dataset.key));
    s.querySelector("button").setAttribute("aria-expanded", s.classList.contains("open"));
  });
  $("no-match").hidden = !q || any;
}

// ---------- start ----------
let toggleHelp = () => {};
async function init() {
  META = await api("/api/meta");
  // An older server sends no categories: keep the page working and group those sounds under "Other".
  for (const c of META.cinematic) if (!c.category) c.category = "Other";
  buildPresetTree();
  $("export-dir").value = META.exportDir;
  buildFxMenu();

  $("play").onclick = () => (source ? stop() : play());
  $("wave").onclick = (e) => { if (!current) return; const r = e.target.getBoundingClientRect(); play(((e.clientX - r.left) / r.width) * current.buffer.duration); };
  $("new-seed").onclick = newSeed;
  $("seed-prev").onclick = () => stepSeed(-1);
  $("seed-next").onclick = () => stepSeed(1);
  $("seed").onchange = () => { const n = parseInt($("seed").value, 10); if (n > 0) { state.seed = n; state.params = null; scheduleRender({ delay: 0, play: true }); } else $("seed").value = state.seed; };
  $("mutate").onclick = () => { stop(); playAfter = true; doRender({ mutate: true, mutateSeed: Math.floor(Math.random() * 1e9) }); };
  $("export").onclick = exportNow;
  $("download").onclick = downloadNow;
  $("export-what").append(makeSeg(Object.keys(WHAT), Object.keys(WHAT).find((k) => WHAT[k] === exportWhat), (k) => {
    exportWhat = WHAT[k];
    try { localStorage.setItem(WHAT_KEY, exportWhat); } catch {}
  }, true));
  $("open-recipe").onclick = () => $("recipe-file").click();
  $("recipe-file").onchange = (e) => { const f = e.target.files[0]; e.target.value = ""; if (f) openRecipe(f); };
  // A recipe dropped anywhere opens it (audio files dropped on the Layers panel still become sample layers).
  const hasFiles = (e) => [...e.dataTransfer.types].includes("Files");
  let dragDepth = 0;
  document.addEventListener("dragenter", (e) => { if (hasFiles(e)) { dragDepth++; const it = e.dataTransfer.items[0]; if (it && /json/.test(it.type)) document.body.classList.add("drop-recipe"); } });
  document.addEventListener("dragleave", () => { if (--dragDepth <= 0) { dragDepth = 0; document.body.classList.remove("drop-recipe"); } });
  document.addEventListener("dragover", (e) => { if (hasFiles(e)) e.preventDefault(); });
  document.addEventListener("drop", (e) => {
    e.preventDefault(); dragDepth = 0; document.body.classList.remove("drop-recipe");
    const f = e.dataTransfer.files[0];
    if (isJsonFile(f)) openRecipe(f);
  });
  $("clear-history").onclick = clearHistory;
  $("layers-reset").onclick = resetLayers;
  const lmenu = $("layer-menu");
  // Compact: a small heading per group, short labels in a two-column grid, the hint as a tooltip.
  let grid, group;
  for (const src of ADD_SOURCES) {
    if (src.group !== group) {
      group = src.group;
      lmenu.append(el("div", "menu-head", group));
      grid = lmenu.appendChild(el("div", "menu-grid"));
    }
    const b = el("button", null, src.label);
    b.title = src.hint;
    if (src.sample) b.className = "wide";
    b.onclick = () => { lmenu.hidden = true; if (src.sample) $("sample-file").click(); else addLayer(src); };
    grid.append(b);
  }
  $("sample-file").onchange = (e) => { const f = e.target.files[0]; e.target.value = ""; if (f) uploadSample(f); };
  const lp = $("layers-panel");
  lp.addEventListener("dragover", (e) => { if ([...e.dataTransfer.types].includes("Files")) { e.preventDefault(); lp.classList.add("drop"); } });
  lp.addEventListener("dragleave", (e) => { if (!lp.contains(e.relatedTarget)) lp.classList.remove("drop"); });
  lp.addEventListener("drop", (e) => {
    e.preventDefault(); lp.classList.remove("drop");
    const f = e.dataTransfer.files[0];
    if (isJsonFile(f)) return; // the document handler opens it as a recipe
    e.stopPropagation(); dragDepth = 0; document.body.classList.remove("drop-recipe");
    if (f) uploadSample(f);
  });
  $("add-layer").onclick = (e) => { e.stopPropagation(); lmenu.hidden = !lmenu.hidden; };
  document.addEventListener("click", (e) => { if (!lmenu.contains(e.target)) lmenu.hidden = true; });
  // Header menus (Help, About): one open at a time; a click outside or Esc closes them.
  const headMenus = [["help-btn", "help-menu"], ["about-btn", "about-menu"]].map(([b, m]) => ({ btn: $(b), menu: $(m) }));
  const setMenu = (open) => headMenus.forEach((h) => { h.menu.hidden = h !== open; h.btn.setAttribute("aria-expanded", h === open); });
  toggleHelp = () => setMenu(headMenus[0].menu.hidden ? headMenus[0] : null);
  for (const h of headMenus) h.btn.onclick = (e) => { e.stopPropagation(); setMenu(h.menu.hidden ? h : null); };
  document.addEventListener("click", (e) => { if (!headMenus.some((h) => h.menu.contains(e.target))) setMenu(null); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") setMenu(null); });
  $("reverse").onclick = () => {
    state.reverse = !state.reverse;
    $("reverse").classList.toggle("on", state.reverse);
    $("reverse").setAttribute("aria-pressed", state.reverse);
    stop(); scheduleRender({ delay: 0, play: true });
  };
  document.addEventListener("keydown", (e) => {
    if (e.target.tagName === "INPUT" || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === "Space") { e.preventDefault(); source ? stop() : play(); }
    else if (e.key === "n" || e.key === "N") newSeed();
    else if (e.key === "ArrowLeft") stepSeed(-1);
    else if (e.key === "ArrowRight") stepSeed(1);
    else if (e.key === "e" || e.key === "E") downloadNow();
    else if (e.key === "r" || e.key === "R") $("reverse").click();
    else if (e.key === "?") { e.preventDefault(); toggleHelp(); }
    else if (e.key === "/") { e.preventDefault(); $("preset-filter").focus(); $("preset-filter").select(); }
  });
  window.addEventListener("resize", () => { if (current) { waveCache = null; drawWave(); drawSpectrum(); } });

  // Start from the URL hash (#preset/seed) when there is one.
  const [hp, hs, hfx] = location.hash.slice(1).split("/").map(decodeURIComponent);
  if (hfx) chainToState(hfx, state);
  const cin = META.cinematic.find((c) => c.name === hp);
  if (cin || META.retro.includes(hp)) { state.engine = cin ? "cinematic" : "retro"; state.preset = hp; }
  else state.preset = META.cinematic[0].name;
  state.length = cin ? cin.length : META.cinematic[0].length;
  if (parseInt(hs, 10) > 0) state.seed = parseInt(hs, 10);
  syncAll();
  revealPreset();
  playAfter = false;
  doRender();
}

init().catch((e) => { document.body.prepend(el("pre", null, "sfx studio failed to start: " + e.message)); });
