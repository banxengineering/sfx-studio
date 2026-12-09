"use strict";
// Mixing helpers: dB conversion, constant-power pan, soft drive, peak limiter,
// normalize and render statistics.

const dbToGain = (db) => Math.pow(10, db / 20);
const gainToDb = (g) => (g > 0 ? 20 * Math.log10(g) : -Infinity);

// Constant-power pan/balance. pan: per-sample array, -1 = left, 0 = center, 1 = right.
// At center both channels keep unity gain.
function applyPan(L, R, pan) {
  const outL = new Float64Array(L.length), outR = new Float64Array(L.length);
  for (let i = 0; i < L.length; i++) {
    const a = (Math.max(-1, Math.min(1, pan[i])) + 1) * Math.PI / 4;
    outL[i] = L[i] * Math.cos(a) * Math.SQRT2;
    outR[i] = R[i] * Math.sin(a) * Math.SQRT2;
  }
  return { L: outL, R: outR };
}

// tanh saturation. amount 0..1 (per-sample array). Output level is matched so
// a full-scale input stays near full scale; quiet parts get louder (denser).
function drive(x, amount) {
  const y = new Float64Array(x.length);
  for (let i = 0; i < x.length; i++) {
    const k = 1 + Math.max(0, amount[i]) * 9;
    y[i] = amount[i] > 0 ? Math.tanh(x[i] * k) / Math.tanh(k) : x[i];
  }
  return y;
}

// Sliding-window minimum (monotonic deque), window [i - w, i + w].
function windowMin(g, w) {
  const n = g.length, out = new Float64Array(n), dq = new Int32Array(n);
  let head = 0, tail = 0, next = 0;
  for (let i = 0; i < n; i++) {
    const hi = Math.min(n - 1, i + w);
    while (next <= hi) {
      while (tail > head && g[dq[tail - 1]] >= g[next]) tail--;
      dq[tail++] = next++;
    }
    while (dq[head] < i - w) head++;
    out[i] = g[dq[head]];
  }
  return out;
}

// Offline lookahead peak limiter. Never lets |sample| exceed the ceiling,
// with smooth gain changes (no clicks) and a release so it doesn't pump.
// Works on the whole buffer at once, so the "lookahead" is free.
function limit(L, R, ceilingDb = -1, releaseMs = 80, rate = 48000) {
  const n = L.length, ceil = dbToGain(ceilingDb);
  const w = Math.max(1, Math.round(rate * 0.003));
  const need = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const p = Math.max(Math.abs(L[i]), Math.abs(R[i]));
    need[i] = p > ceil ? ceil / p : 1;
  }
  // Min over +-w, then a box average over +-w: every averaged value is <= the
  // gain each covered sample needs, so the ceiling holds and edges are smooth.
  const m = windowMin(need, w);
  const pre = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) pre[i + 1] = pre[i] + m[i];
  const rel = 1 - Math.exp(-1 / (rate * releaseMs / 1000));
  let g = 1, reduced = 0;
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - w), b = Math.min(n, i + w + 1);
    const s = (pre[b] - pre[a]) / (b - a);
    g = Math.min(s, g + (1 - g) * rel);
    if (g < 0.999) reduced++;
    L[i] *= g; R[i] *= g;
    // Floating-point guard: hard ceiling.
    if (L[i] > ceil) L[i] = ceil; else if (L[i] < -ceil) L[i] = -ceil;
    if (R[i] > ceil) R[i] = ceil; else if (R[i] < -ceil) R[i] = -ceil;
  }
  return reduced / Math.max(1, n);
}

function peakOf(L, R) {
  let p = 0;
  for (let i = 0; i < L.length; i++) p = Math.max(p, Math.abs(L[i]), Math.abs(R[i]));
  return p;
}

function scale(L, R, g) {
  for (let i = 0; i < L.length; i++) { L[i] *= g; R[i] *= g; }
}

function normalize(L, R, targetDb = -1) {
  const p = peakOf(L, R);
  if (p > 0) scale(L, R, dbToGain(targetDb) / p);
}

// Short fades so nothing starts or ends with a click.
function edgeFades(L, R, rate, inMs = 0.5, outMs = 5) {
  const ni = Math.min(L.length, Math.round(rate * inMs / 1000));
  const no = Math.min(L.length, Math.round(rate * outMs / 1000));
  for (let i = 0; i < ni; i++) { const g = i / ni; L[i] *= g; R[i] *= g; }
  for (let i = 0; i < no; i++) {
    const k = L.length - 1 - i, g = i / no;
    L[k] *= g; R[k] *= g;
  }
}

function stats(L, R, rate) {
  const n = L.length;
  let peak = 0, sumSq = 0, dcL = 0, dcR = 0, mid = 0, side = 0, lr = 0, ll = 0, rr = 0, clipped = 0;
  for (let i = 0; i < n; i++) {
    const l = L[i], r = R[i];
    peak = Math.max(peak, Math.abs(l), Math.abs(r));
    if (Math.abs(l) >= 1 || Math.abs(r) >= 1) clipped++;
    sumSq += (l * l + r * r) / 2;
    dcL += l; dcR += r;
    const m = (l + r) / 2, s = (l - r) / 2;
    mid += m * m; side += s * s;
    lr += l * r; ll += l * l; rr += r * r;
  }
  const rms = Math.sqrt(sumSq / Math.max(1, n));
  const r1 = (x) => Math.round(x * 10) / 10;
  return {
    duration: +(n / rate).toFixed(3),
    peak_db: r1(gainToDb(peak)),
    rms_db: r1(gainToDb(rms)),
    crest_db: r1(gainToDb(peak) - gainToDb(rms)),
    dc: +(Math.max(Math.abs(dcL), Math.abs(dcR)) / Math.max(1, n)).toFixed(5),
    width: +(side / Math.max(1e-12, mid + side)).toFixed(3),           // 0 = mono, 0.5 = fully uncorrelated
    correlation: +(lr / Math.max(1e-12, Math.sqrt(ll * rr))).toFixed(3), // 1 = mono, 0 = wide, <0 = phase trouble
    clipped,
  };
}

module.exports = { dbToGain, gainToDb, applyPan, drive, limit, peakOf, scale, normalize, edgeFades, stats };
