"use strict";
// State-variable filter, trapezoidal-integrated (the "zero-delay feedback" SVF
// described in Andrew Simper's public Cytomic technical papers). Stays stable
// and clean while cutoff and resonance sweep every sample, which is what risers
// and filter sweeps need.
//
// Types: lp, hp, bp, notch, peak. q: 0.5 (soft) .. 0.707 (flat) .. 20 (whistling).
// slope 24 runs two stages in series for a steeper 24 dB/octave cut.

const TYPES = ["lp", "hp", "bp", "notch", "peak"];

function svfStage(x, type, cutoff, q, rate) {
  const n = x.length, y = new Float64Array(n);
  let ic1 = 0, ic2 = 0;
  const nyq = rate * 0.49;
  for (let i = 0; i < n; i++) {
    const fc = Math.min(nyq, Math.max(10, cutoff[i]));
    const g = Math.tan(Math.PI * fc / rate);
    const k = 1 / Math.max(0.1, q[i]);
    const a1 = 1 / (1 + g * (g + k)), a2 = g * a1, a3 = g * a2;
    const v0 = x[i];
    const v3 = v0 - ic2;
    const v1 = a1 * ic1 + a2 * v3;
    const v2 = ic2 + a2 * ic1 + a3 * v3;
    ic1 = 2 * v1 - ic1;
    ic2 = 2 * v2 - ic2;
    switch (type) {
      case "lp": y[i] = v2; break;
      case "hp": y[i] = v0 - k * v1 - v2; break;
      case "bp": y[i] = v1 * k; break;           // unity gain at the center
      case "notch": y[i] = v0 - k * v1; break;
      case "peak": y[i] = 2 * v2 - v0 + k * v1; break;
    }
  }
  return y;
}

function svf(x, type, cutoff, q, rate, slope = 12) {
  if (!TYPES.includes(type)) throw new Error(`unknown filter type "${type}" (${TYPES.join(", ")})`);
  let y = svfStage(x, type, cutoff, q, rate);
  if (slope >= 24) {
    // Second stage with a gentle Q so the resonance peak isn't doubled.
    const q2 = new Float64Array(x.length).fill(0.54);
    y = svfStage(y, type, cutoff, q2, rate);
  }
  return y;
}

module.exports = { svf, TYPES };
