"use strict";
// Effects chain. Every effect is written from standard published techniques:
//   reverb   Freeverb (Jezar at Dreampoint, public domain): 8 lowpass-feedback combs + 4 allpasses per channel
//   eq       biquads from Robert Bristow-Johnson's "Audio EQ Cookbook"
//   compress feed-forward compressor with soft knee, linked stereo
//   delay, chorus, distort, crush, pitch, width, fade, reverse: textbook building blocks
//
// A chain is a string or a list of strings: "reverb hall wet=0.3, distort 0.4, limit -1".
// Each effect: a name, positional values, then key=value options. Bare words become flags.
// Effects take and return stereo { L, R } Float64Arrays.

const { svf } = require("./filter");
const mix = require("./mix");

const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const num = (v, def, name) => {
  if (v === undefined || v === true) return def;
  const x = parseFloat(v);
  if (!Number.isFinite(x)) throw new Error(`${name}: "${v}" is not a number`);
  return x;
};
const filled = (n, v) => new Float64Array(n).fill(v);

// ---------- reverb (Freeverb) ----------
const COMBS = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617];
const ALLPASSES = [556, 441, 341, 225];
const SPREAD = 23;
const ROOMS = {
  room: { size: 0.55, damp: 0.45, predelay: 5 },
  hall: { size: 0.84, damp: 0.3, predelay: 20 },
  plate: { size: 0.78, damp: 0.1, predelay: 0 },
  huge: { size: 0.95, damp: 0.25, predelay: 35 },
};

function reverbFeedback(size) { return clamp(size, 0, 1) * 0.28 + 0.7; }

function reverb(L, R, rate, pos, kv) {
  const type = pos[0] || "hall";
  const base = ROOMS[type];
  if (!base) throw new Error(`reverb: unknown type "${type}" (${Object.keys(ROOMS).join(", ")})`);
  const size = num(kv.size, base.size, "reverb size");
  const damp = clamp(num(kv.damp, base.damp, "reverb damp"), 0, 1);
  const wet = num(kv.wet, 0.3, "reverb wet"), dry = num(kv.dry, 1, "reverb dry");
  const width = clamp(num(kv.width, 1, "reverb width"), 0, 1);
  const pre = Math.round(num(kv.predelay, base.predelay, "reverb predelay") * rate / 1000);
  const lowcut = num(kv.lowcut, 120, "reverb lowcut"), highcut = num(kv.highcut, 10000, "reverb highcut");
  const n = L.length, s = rate / 44100;
  // Reverb input: mono sum, band-limited so subs stay dry and tight, then predelayed.
  let inp = new Float64Array(n);
  for (let i = 0; i < n; i++) inp[i] = (L[i] + R[i]) * 0.015;
  if (lowcut > 0) inp = svf(inp, "hp", filled(n, lowcut), filled(n, 0.707), rate);
  if (highcut > 0) inp = svf(inp, "lp", filled(n, highcut), filled(n, 0.707), rate);
  const fb = reverbFeedback(size), d1 = damp * 0.4, d2 = 1 - d1;
  const tank = (offset) => {
    const out = new Float64Array(n);
    const combs = COMBS.map((c) => ({ buf: new Float64Array(Math.round((c + offset) * s)), i: 0, st: 0 }));
    const aps = ALLPASSES.map((a) => ({ buf: new Float64Array(Math.round((a + offset) * s)), i: 0 }));
    for (let k = 0; k < n; k++) {
      const x = k >= pre ? inp[k - pre] : 0;
      let acc = 0;
      for (const c of combs) {
        const y = c.buf[c.i];
        c.st = y * d2 + c.st * d1;
        c.buf[c.i] = x + c.st * fb;
        if (++c.i >= c.buf.length) c.i = 0;
        acc += y;
      }
      for (const a of aps) {
        const b = a.buf[a.i];
        a.buf[a.i] = acc + b * 0.5;
        acc = b - acc;
        if (++a.i >= a.buf.length) a.i = 0;
      }
      out[k] = acc;
    }
    return out;
  };
  const wl = tank(0), wr = tank(SPREAD);
  const w1 = wet * 3 * (width / 2 + 0.5), w2 = wet * 3 * ((1 - width) / 2);
  const oL = new Float64Array(n), oR = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    oL[i] = L[i] * dry + wl[i] * w1 + wr[i] * w2;
    oR[i] = R[i] * dry + wr[i] * w1 + wl[i] * w2;
  }
  return { L: oL, R: oR };
}
function reverbTail(pos, kv) {
  const base = ROOMS[pos[0] || "hall"] || ROOMS.hall;
  const fb = reverbFeedback(num(kv.size, base.size, "size"));
  return Math.min(10, (-3 / Math.log10(fb)) * (1617 / 44100) * 0.7 + 0.1);
}

// ---------- delay ----------
function delay(L, R, rate, pos, kv) {
  const ms = num(pos[0], 300, "delay time");
  const fb = clamp(num(kv.fb, 0.35, "delay fb"), 0, 0.95), wet = num(kv.wet, 0.3, "delay wet");
  const tone = num(kv.tone, 5000, "delay tone");
  const d = Math.max(1, Math.round(ms * rate / 1000)), n = L.length;
  const bl = new Float64Array(d), br = new Float64Array(d);
  const a = 1 - Math.exp(-2 * Math.PI * tone / rate);
  let lpL = 0, lpR = 0, idx = 0;
  const oL = new Float64Array(n), oR = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const yl = bl[idx], yr = br[idx];
    lpL += a * (yl - lpL); lpR += a * (yr - lpR);
    if (kv.pingpong) { bl[idx] = (L[i] + R[i]) * 0.5 + lpR * fb; br[idx] = lpL * fb; }
    else { bl[idx] = L[i] + lpL * fb; br[idx] = R[i] + lpR * fb; }
    if (++idx >= d) idx = 0;
    oL[i] = L[i] + yl * wet; oR[i] = R[i] + yr * wet;
  }
  return { L: oL, R: oR };
}
function delayTail(pos, kv) {
  const t = num(pos[0], 300, "time") / 1000, fb = clamp(num(kv.fb, 0.35, "fb"), 0.01, 0.95);
  return Math.min(10, t * (Math.log(0.001) / Math.log(fb) + 1));
}

// ---------- chorus ----------
function chorus(L, R, rate, pos, kv) {
  const rateHz = num(kv.rate, 0.8, "chorus rate"), depth = num(kv.depth, 3, "chorus depth") * rate / 1000;
  const mixAmt = clamp(num(pos[0] !== undefined ? pos[0] : kv.mix, 0.5, "chorus mix"), 0, 1);
  const base = 15 * rate / 1000, n = L.length, size = Math.ceil(base + depth + 4);
  const run = (x, phase) => {
    const buf = new Float64Array(size), out = new Float64Array(n);
    let w = 0;
    for (let i = 0; i < n; i++) {
      buf[w] = x[i];
      const dl = base + depth * Math.sin(2 * Math.PI * (rateHz * i / rate + phase));
      let rp = w - dl; while (rp < 0) rp += size;
      const i0 = Math.floor(rp), fr = rp - i0, s0 = buf[i0], s1 = buf[(i0 + 1) % size];
      out[i] = x[i] * (1 - mixAmt * 0.5) + (s0 + (s1 - s0) * fr) * mixAmt * 0.5;
      if (++w >= size) w = 0;
    }
    return out;
  };
  return { L: run(L, 0), R: run(R, 0.25) };
}

// ---------- distortion & crush ----------
function distort(L, R, rate, pos, kv) {
  const amt = clamp(num(pos[0], 0.4, "distort amount"), 0, 1);
  const type = kv.type || "tanh", wetAmt = clamp(num(kv.mix, 1, "distort mix"), 0, 1);
  const tone = num(kv.tone, 0, "distort tone");
  const k = 1 + amt * 19;
  const shape = {
    tanh: (x) => Math.tanh(x * k) / Math.tanh(k),
    hard: (x) => clamp(x * k, -1, 1),
    fold: (x) => Math.sin(x * k * Math.PI / 2) ,
  }[type];
  if (!shape) throw new Error(`distort: unknown type "${type}" (tanh, hard, fold)`);
  const run = (x) => {
    let y = x.map((v) => v * (1 - wetAmt) + shape(v) * wetAmt);
    if (tone > 0) y = svf(y, "lp", filled(y.length, tone), filled(y.length, 0.707), rate);
    return y;
  };
  return { L: run(L), R: L === R ? null : run(R) };
}

function crush(L, R, rate, pos, kv) {
  const bits = clamp(num(pos[0], 8, "crush bits"), 1, 24), down = Math.max(1, Math.round(num(kv.down, 1, "crush down")));
  const q = Math.pow(2, bits - 1);
  const run = (x) => {
    const y = new Float64Array(x.length);
    let hold = 0;
    for (let i = 0; i < x.length; i++) {
      if (i % down === 0) hold = Math.round(x[i] * q) / q;
      y[i] = hold;
    }
    return y;
  };
  return { L: run(L), R: run(R) };
}

// ---------- dynamics ----------
function compress(L, R, rate, pos, kv) {
  const thr = num(pos[0], -18, "compress threshold"), ratio = Math.max(1, num(pos[1], 4, "compress ratio"));
  const att = num(kv.attack, 10, "compress attack"), rel = num(kv.release, 120, "compress release");
  const knee = Math.max(0, num(kv.knee, 6, "compress knee"));
  const n = L.length;
  const makeup = kv.makeup === "auto" ? -(thr - thr / ratio) / 2 : num(kv.makeup, 0, "compress makeup");
  const aA = Math.exp(-1 / (rate * att / 1000)), aR = Math.exp(-1 / (rate * rel / 1000));
  let gr = 0;
  const oL = new Float64Array(n), oR = new Float64Array(n), mk = mix.dbToGain(makeup);
  for (let i = 0; i < n; i++) {
    const lvl = mix.gainToDb(Math.max(Math.abs(L[i]), Math.abs(R[i]), 1e-9));
    const over = lvl - thr;
    let want = 0;
    if (2 * over > knee) want = over * (1 - 1 / ratio);
    else if (2 * Math.abs(over) <= knee && knee > 0) want = (1 - 1 / ratio) * Math.pow(over + knee / 2, 2) / (2 * knee);
    gr = want > gr ? aA * gr + (1 - aA) * want : aR * gr + (1 - aR) * want;
    const g = mix.dbToGain(-gr) * mk;
    oL[i] = L[i] * g; oR[i] = R[i] * g;
  }
  return { L: oL, R: oR };
}

function limiter(L, R, rate, pos, kv) {
  const oL = Float64Array.from(L), oR = Float64Array.from(R);
  mix.limit(oL, oR, num(pos[0], -1, "limit ceiling"), num(kv.release, 80, "limit release"), rate);
  return { L: oL, R: oR };
}

// ---------- EQ (RBJ cookbook biquads) ----------
function biquadCoefs(type, f, gainDb, q, rate) {
  const A = Math.pow(10, gainDb / 40), w = 2 * Math.PI * clamp(f, 10, rate * 0.49) / rate;
  const cw = Math.cos(w), sw = Math.sin(w), alpha = sw / (2 * q);
  let b0, b1, b2, a0, a1, a2;
  switch (type) {
    case "peak":
      b0 = 1 + alpha * A; b1 = -2 * cw; b2 = 1 - alpha * A; a0 = 1 + alpha / A; a1 = -2 * cw; a2 = 1 - alpha / A; break;
    case "low_shelf": {
      const s = 2 * Math.sqrt(A) * alpha;
      b0 = A * ((A + 1) - (A - 1) * cw + s); b1 = 2 * A * ((A - 1) - (A + 1) * cw); b2 = A * ((A + 1) - (A - 1) * cw - s);
      a0 = (A + 1) + (A - 1) * cw + s; a1 = -2 * ((A - 1) + (A + 1) * cw); a2 = (A + 1) + (A - 1) * cw - s; break;
    }
    case "high_shelf": {
      const s = 2 * Math.sqrt(A) * alpha;
      b0 = A * ((A + 1) + (A - 1) * cw + s); b1 = -2 * A * ((A - 1) + (A + 1) * cw); b2 = A * ((A + 1) + (A - 1) * cw - s);
      a0 = (A + 1) - (A - 1) * cw + s; a1 = 2 * ((A - 1) - (A + 1) * cw); a2 = (A + 1) - (A - 1) * cw - s; break;
    }
    case "lowcut":
      b0 = (1 + cw) / 2; b1 = -(1 + cw); b2 = (1 + cw) / 2; a0 = 1 + alpha; a1 = -2 * cw; a2 = 1 - alpha; break;
    case "highcut":
      b0 = (1 - cw) / 2; b1 = 1 - cw; b2 = (1 - cw) / 2; a0 = 1 + alpha; a1 = -2 * cw; a2 = 1 - alpha; break;
    default:
      throw new Error(`eq: unknown band "${type}" (low_shelf, high_shelf, peak, lowcut, highcut)`);
  }
  return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
}

function biquad(x, c) {
  const y = new Float64Array(x.length);
  let z1 = 0, z2 = 0;
  for (let i = 0; i < x.length; i++) {
    const out = c[0] * x[i] + z1;
    z1 = c[1] * x[i] - c[3] * out + z2;
    z2 = c[2] * x[i] - c[4] * out;
    y[i] = out;
  }
  return y;
}

// eq <band> <freq> [gain dB] [q=...]   e.g. "eq low_shelf 80 +3", "eq peak 2500 -4 q=2", "eq lowcut 40"
function eq(L, R, rate, pos, kv) {
  const type = pos[0];
  if (!type) throw new Error("eq needs a band: low_shelf, high_shelf, peak, lowcut, highcut");
  const f = num(pos[1], 1000, "eq freq");
  const g = (type === "lowcut" || type === "highcut") ? 0 : num(pos[2], 0, "eq gain");
  const q = num(kv.q, type.endsWith("shelf") ? 0.707 : type === "peak" ? 1 : 0.707, "eq q");
  const c = biquadCoefs(type, f, g, q, rate);
  return { L: biquad(L, c), R: L === R ? null : biquad(R, c) };
}

function filterFx(type) {
  return (L, R, rate, pos, kv) => {
    const n = L.length, f = filled(n, num(pos[0], type === "hp" ? 100 : 2000, "freq")), q = filled(n, num(kv.q, 0.707, "q"));
    const slope = num(kv.slope, 12, "slope");
    return { L: svf(L, type, f, q, rate, slope), R: L === R ? null : svf(R, type, f, q, rate, slope) };
  };
}

// ---------- time & level ----------
// pitch <semitones>: tape-style resample (changes length too). Cubic interpolation.
function pitch(L, R, rate, pos) {
  const st = num(pos[0], 0, "pitch semitones"), ratio = Math.pow(2, st / 12);
  const m = Math.max(1, Math.floor((L.length - 1) / ratio));
  const run = (x) => {
    const y = new Float64Array(m), last = x.length - 1;
    for (let i = 0; i < m; i++) {
      const p = i * ratio, k = Math.floor(p), t = p - k;
      const xm = x[Math.max(0, k - 1)], x0 = x[k], x1 = x[Math.min(last, k + 1)], x2 = x[Math.min(last, k + 2)];
      // Catmull-Rom (Hermite) interpolation
      y[i] = x0 + 0.5 * t * (x1 - xm + t * (2 * xm - 5 * x0 + 4 * x1 - x2 + t * (3 * (x0 - x1) + x2 - xm)));
    }
    return y;
  };
  return { L: run(L), R: L === R ? null : run(R) };
}

function reverse(L, R) {
  const r = (x) => Float64Array.from(x).reverse();
  return { L: r(L), R: L === R ? null : r(R) };
}

// fade in <seconds> | fade out <seconds>. Equal-power style curve.
function fade(L, R, rate, pos) {
  const dir = pos[0];
  if (dir !== "in" && dir !== "out") throw new Error('fade needs "in" or "out", e.g. "fade out 0.5"');
  const n = L.length, len = Math.min(n, Math.round(num(pos[1], 0.05, "fade seconds") * rate));
  const oL = Float64Array.from(L), oR = Float64Array.from(R);
  for (let i = 0; i < len; i++) {
    const g = Math.sin((i / len) * Math.PI / 2);
    const k = dir === "in" ? i : n - 1 - i;
    oL[k] *= g; oR[k] *= g;
  }
  return { L: oL, R: oR };
}

// width <amount>: 0 = mono, 1 = unchanged, 2 = extra wide (mid/side).
function width(L, R, rate, pos) {
  const w = clamp(num(pos[0], 1, "width"), 0, 3), n = L.length;
  const oL = new Float64Array(n), oR = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const m = (L[i] + R[i]) / 2, s = (L[i] - R[i]) / 2 * w;
    oL[i] = m + s; oR[i] = m - s;
  }
  return { L: oL, R: oR };
}

// autopan <rate Hz> depth=0..1 [sweep]: moves the sound between the speakers with an
// equal-power balance. sweep = one pass from left to right over the whole sound (rate ignored);
// a negative depth with sweep goes right to left.
function autopan(L, R, rate, pos, kv) {
  const hz = num(pos[0], 0.5, "autopan rate"), depth = clamp(num(kv.depth, 1, "autopan depth"), -1, 1);
  const n = L.length, oL = new Float64Array(n), oR = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const p = kv.sweep ? depth * (n > 1 ? (2 * i) / (n - 1) - 1 : 0) : depth * Math.sin(2 * Math.PI * hz * i / rate);
    const a = (p + 1) * Math.PI / 4;
    oL[i] = L[i] * Math.cos(a) * Math.SQRT2;
    oR[i] = R[i] * Math.sin(a) * Math.SQRT2;
  }
  return { L: oL, R: oR };
}

function gain(L, R, rate, pos) {
  const g = mix.dbToGain(num(pos[0], 0, "gain dB"));
  return { L: L.map((v) => v * g), R: L === R ? null : R.map((v) => v * g) };
}

function normalizeFx(L, R, rate, pos) {
  const oL = Float64Array.from(L), oR = Float64Array.from(R);
  mix.normalize(oL, oR, num(pos[0], -1, "normalize dB"));
  return { L: oL, R: oR };
}

// pad <seconds>: append silence (room for a tail).
function pad(L, R, rate, pos) {
  const add = Math.round(num(pos[0], 1, "pad seconds") * rate);
  const p = (x) => { const y = new Float64Array(x.length + add); y.set(x); return y; };
  return { L: p(L), R: L === R ? null : p(R) };
}

const EFFECTS = {
  reverb: { run: reverb, tail: reverbTail, keys: ["size", "damp", "wet", "dry", "width", "predelay", "lowcut", "highcut"],
    usage: "reverb [room|hall|plate|huge] wet=0.3 size=0..1 damp=0..1 predelay=ms lowcut=120 highcut=10000 width=1" },
  delay: { run: delay, tail: delayTail, keys: ["fb", "wet", "tone", "pingpong"],
    usage: "delay <ms> fb=0.35 wet=0.3 tone=5000 [pingpong]" },
  chorus: { run: chorus, keys: ["rate", "depth", "mix"], usage: "chorus [mix 0..1] rate=0.8 depth=3 (ms)" },
  distort: { run: distort, keys: ["type", "mix", "tone"], usage: "distort <0..1> type=tanh|hard|fold mix=1 tone=<lowpass Hz>" },
  crush: { run: crush, keys: ["down"], usage: "crush <bits> down=<sample-hold factor>" },
  compress: { run: compress, keys: ["attack", "release", "knee", "makeup"],
    usage: "compress <threshold dB> <ratio> attack=10 release=120 knee=6 makeup=<dB|auto>" },
  limit: { run: limiter, keys: ["release"], usage: "limit <ceiling dB, default -1> release=80" },
  eq: { run: eq, keys: ["q"], usage: "eq low_shelf|high_shelf|peak|lowcut|highcut <Hz> [gain dB] q=..." },
  lowpass: { run: filterFx("lp"), keys: ["q", "slope"], usage: "lowpass <Hz> q=0.707 slope=12|24" },
  highpass: { run: filterFx("hp"), keys: ["q", "slope"], usage: "highpass <Hz> q=0.707 slope=12|24" },
  pitch: { run: pitch, keys: [], usage: "pitch <semitones> (tape style: also changes length)" },
  reverse: { run: reverse, keys: [], usage: "reverse" },
  fade: { run: fade, keys: [], usage: "fade in|out <seconds>" },
  width: { run: width, keys: [], usage: "width <0 mono .. 1 same .. 2 wide>" },
  autopan: { run: autopan, keys: ["depth", "sweep"], usage: "autopan <rate Hz, default 0.5> depth=1 [sweep] (sweep: one pass left to right)" },
  gain: { run: gain, keys: [], usage: "gain <dB>" },
  normalize: { run: normalizeFx, keys: [], usage: "normalize <peak dB, default -1>" },
  pad: { run: pad, keys: [], usage: "pad <seconds> (append silence)" },
};
const LEVEL_OPS = new Set(["limit", "normalize"]);

// "reverb hall wet=0.3, distort 0.4" or ["reverb hall wet=0.3", "distort 0.4"] -> [{name, pos, kv, text}]
function parse(chain) {
  if (!chain) return [];
  const items = Array.isArray(chain) ? chain : String(chain).split(",");
  return items.map((s) => String(s).trim()).filter(Boolean).map((text) => {
    const [name, ...args] = text.split(/\s+/);
    const fx = EFFECTS[name];
    if (!fx) throw new Error(`unknown effect "${name}". Effects: ${Object.keys(EFFECTS).join(", ")}`);
    const pos = [], kv = {};
    for (const a of args) {
      const eqi = a.indexOf("=");
      if (eqi > 0) kv[a.slice(0, eqi)] = a.slice(eqi + 1);
      else if (fx.keys.includes(a)) kv[a] = true;
      else pos.push(a);
    }
    for (const k of Object.keys(kv))
      if (!fx.keys.includes(k)) throw new Error(`${name}: unknown option "${k}". Usage: ${fx.usage}`);
    return { name, pos, kv, text };
  });
}

// How many seconds of tail the chain adds (reverb and delay ring out).
function tailSeconds(steps) {
  let t = 0;
  for (const s of steps) if (EFFECTS[s.name].tail) t += EFFECTS[s.name].tail(s.pos, s.kv);
  return t;
}

function run(steps, L, R, rate) {
  for (const s of steps) {
    try {
      const out = EFFECTS[s.name].run(L, R, rate, s.pos, s.kv);
      L = out.L; R = out.R || out.L;
    } catch (e) {
      throw new Error(e.message.startsWith(s.name) ? e.message : `${s.text}: ${e.message}`);
    }
  }
  return { L, R };
}

// Cut trailing near-silence (below -60 dB), keeping a short fade.
function trimTail(L, R, rate) {
  const thr = mix.dbToGain(-60);
  let end = L.length;
  while (end > 1 && Math.abs(L[end - 1]) < thr && Math.abs(R[end - 1]) < thr) end--;
  end = Math.min(L.length, end + Math.round(rate * 0.01));
  return { L: L.slice(0, end), R: R.slice(0, end) };
}

// Cut leading near-silence (below -60 dB), keeping 10 ms before the first sound.
function trimHead(L, R, rate) {
  const thr = mix.dbToGain(-60);
  let start = 0;
  while (start < L.length - 1 && Math.abs(L[start]) < thr && Math.abs(R[start]) < thr) start++;
  start = Math.max(0, start - Math.round(rate * 0.01));
  return { L: L.slice(start), R: R.slice(start) };
}

// Process a finished sound (retro output or any WAV): optional tail room, the
// chain, trailing-silence trim, and a safety limiter if it would clip.
// The tail room is padded on before the chain runs, so a reverse moves it to the front. When reverb or
// delay come after the last reverse, give them their own room right after it.
function roomAfterReverse(steps) {
  const last = steps.map((s) => s.name).lastIndexOf("reverse");
  if (last < 0 || (steps[last + 1] && steps[last + 1].name === "pad")) return;
  const t = tailSeconds(steps.slice(last + 1));
  if (t > 0) steps.splice(last + 1, 0, ...parse(`pad ${Math.round(t * 100) / 100}`));
}

function processSound(chain, L, R, rate, { tail = true } = {}) {
  const notes = [];
  const steps = parse(chain);
  if (tail) roomAfterReverse(steps);
  if (tail) {
    const t = tailSeconds(steps);
    if (t > 0) { const p = pad(L, R, rate, [String(t)]); L = p.L; R = p.R || p.L; }
  }
  ({ L, R } = run(steps, L, R, rate));
  if (tail) ({ L, R } = trimTail(L, R, rate));
  // A reverse moves the tail room to the front: trim that too.
  if (tail && steps.some((s) => s.name === "reverse")) ({ L, R } = trimHead(L, R, rate));
  if (L === R) R = Float64Array.from(L);
  if (mix.peakOf(L, R) > mix.dbToGain(-0.3)) {
    mix.limit(L, R, -0.3, 80, rate);
    notes.push("effects pushed the level over full scale; a safety limiter caught it at -0.3 dB");
  }
  mix.edgeFades(L, R, rate, 0, 5);
  return { L, R, notes };
}

module.exports = { EFFECTS, LEVEL_OPS, parse, run, tailSeconds, processSound };
