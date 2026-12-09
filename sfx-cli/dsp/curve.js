"use strict";
// Automation curves. Anything that moves over time is either a plain number or
// a list of points [[t, v], [t, v, shape], ...] with t in seconds.
//
// The optional third element shapes the segment that STARTS at that point:
//   "lin"   straight line
//   "exp"   geometric (constant ratio); right for frequencies. Needs v > 0 at both ends.
//   number  curvature k: 0 = straight, > 0 = slow start then fast, < 0 = fast start then slow
//           (k = -4 is a natural-sounding decay, k = 3 a riser that builds late).
// Before the first point the curve holds the first value; after the last, the last value.
// Envelopes are curves too: [[0,0],[0.005,1],[1.5,0,-4]].

function isCurve(spec) {
  return Array.isArray(spec);
}

function validate(spec, name) {
  if (typeof spec === "number") {
    if (!Number.isFinite(spec)) throw new Error(`${name}: not a finite number`);
    return;
  }
  if (!Array.isArray(spec) || spec.length === 0)
    throw new Error(`${name}: expected a number or a list of [time, value] points`);
  let last = -Infinity;
  for (const p of spec) {
    if (!Array.isArray(p) || p.length < 2 || !Number.isFinite(p[0]) || !Number.isFinite(p[1]))
      throw new Error(`${name}: each point must be [time, value] or [time, value, shape]`);
    if (p[0] < last) throw new Error(`${name}: point times must not go backwards`);
    last = p[0];
  }
}

function shapeFn(shape, v0, v1, defaultShape) {
  if (shape === undefined) shape = defaultShape;
  if (shape === "exp" && v0 > 0 && v1 > 0) {
    const r = Math.log(v1 / v0);
    return (x) => v0 * Math.exp(r * x);
  }
  if (typeof shape === "number" && Math.abs(shape) > 1e-6) {
    const d = Math.exp(shape) - 1;
    return (x) => v0 + (v1 - v0) * (Math.exp(shape * x) - 1) / d;
  }
  return (x) => v0 + (v1 - v0) * x;
}

// Render a curve to one value per sample: Float64Array of length n.
// opts.exp: default segment shape is "exp" (used for frequency-like parameters).
function render(spec, n, rate, name = "value", opts = {}) {
  validate(spec, name);
  const out = new Float64Array(n);
  if (typeof spec === "number") { out.fill(spec); return out; }
  const pts = spec;
  const def = opts.exp ? "exp" : "lin";
  let seg = -1, fn = null, t0 = 0, t1 = 0;
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    if (t <= pts[0][0]) { out[i] = pts[0][1]; continue; }
    if (t >= pts[pts.length - 1][0]) { out[i] = pts[pts.length - 1][1]; continue; }
    if (seg < 0 || t >= t1) {
      if (seg < 0) seg = 0;
      while (t >= pts[seg + 1][0]) seg++;
      t0 = pts[seg][0]; t1 = pts[seg + 1][0];
      fn = shapeFn(pts[seg][2], pts[seg][1], pts[seg + 1][1], def);
    }
    out[i] = fn((t - t0) / (t1 - t0));
  }
  return out;
}

// Value of a curve at one time (for checks, not per sample).
function valueAt(spec, t, opts = {}) {
  if (typeof spec === "number") return spec;
  if (t <= spec[0][0]) return spec[0][1];
  for (let s = 0; s < spec.length - 1; s++) {
    const [t0, v0, shape] = spec[s];
    const [t1, v1] = spec[s + 1];
    if (t < t1) return t1 <= t0 ? v1 : shapeFn(shape, v0, v1, opts.exp ? "exp" : "lin")((t - t0) / (t1 - t0));
  }
  return spec[spec.length - 1][1];
}

// Last time point of a curve (0 for numbers).
function end(spec) {
  return Array.isArray(spec) ? spec[spec.length - 1][0] : 0;
}

module.exports = { render, valueAt, end, isCurve, validate };
