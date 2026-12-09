"use strict";
// Oscillators. Each takes per-sample parameter arrays (from curve.render) and
// returns { L, R } Float64Arrays. Mono sources return the same array for L and R.
//
// Saw and square use polyBLEP (a short polynomial correction at each jump in
// the waveform) so high notes and fast sweeps don't alias into digital grit.

const TWO_PI = 2 * Math.PI;

// polyBLEP residual for a discontinuity at phase 0. t = phase (0..1), dt = phase step.
function blep(t, dt) {
  if (t < dt) { const x = t / dt; return x + x - x * x - 1; }
  if (t > 1 - dt) { const x = (t - 1) / dt; return x * x + x + x + 1; }
  return 0;
}

function mono(a) { return { L: a, R: a }; }

function sine(freq, rate, phase0 = 0) {
  const n = freq.length, out = new Float64Array(n);
  let ph = phase0;
  for (let i = 0; i < n; i++) {
    out[i] = Math.sin(TWO_PI * ph);
    ph += freq[i] / rate; ph -= Math.floor(ph);
  }
  return mono(out);
}

function triangle(freq, rate, phase0 = 0) {
  // Triangle harmonics fall off at 1/n^2, so the naive shape aliases very little.
  const n = freq.length, out = new Float64Array(n);
  let ph = phase0;
  for (let i = 0; i < n; i++) {
    out[i] = 1 - 4 * Math.abs(ph - 0.5);
    ph += freq[i] / rate; ph -= Math.floor(ph);
  }
  return mono(out);
}

function sawInto(out, freq, rate, phase0, gain, detuneRatio = 1) {
  let ph = phase0;
  for (let i = 0; i < out.length; i++) {
    const dt = Math.min(0.5, (freq[i] * detuneRatio) / rate);
    out[i] += gain * (2 * ph - 1 - blep(ph, dt));
    ph += dt; ph -= Math.floor(ph);
  }
}

function saw(freq, rate, phase0 = 0) {
  const out = new Float64Array(freq.length);
  sawInto(out, freq, rate, phase0, 1);
  return mono(out);
}

function squareInto(out, freq, pw, rate, phase0, gain, freqScale = 1) {
  let ph = phase0;
  for (let i = 0; i < out.length; i++) {
    const dt = Math.min(0.5, (freq[i] * freqScale) / rate);
    const w = Math.min(0.95, Math.max(0.05, pw ? pw[i] : 0.5));
    let v = ph < w ? 1 : -1;
    v += blep(ph, dt);
    let t2 = ph - w; if (t2 < 0) t2 += 1;
    v -= blep(t2, dt);
    out[i] += gain * v;
    ph += dt; ph -= Math.floor(ph);
  }
}

function square(freq, pw, rate, phase0 = 0) {
  const out = new Float64Array(freq.length);
  squareInto(out, freq, pw, rate, phase0, 1);
  return mono(out);
}

// Detuned unison saws spread across the stereo field (the classic trance/trailer "supersaw").
// detune: total spread in cents between the lowest and highest voice. spread: stereo width 0..1.
function supersaw(freq, rate, { voices = 7, detune = 25, spread = 0.8 }, rand) {
  const n = freq.length, L = new Float64Array(n), R = new Float64Array(n);
  voices = Math.max(1, Math.min(16, Math.round(voices)));
  const tmp = new Float64Array(n);
  const norm = 1 / Math.sqrt(voices);
  for (let v = 0; v < voices; v++) {
    const pos = voices === 1 ? 0 : v / (voices - 1) * 2 - 1;  // -1..1
    const ratio = Math.pow(2, (pos * detune / 2) / 1200);
    tmp.fill(0);
    sawInto(tmp, freq, rate, rand(), norm, ratio);
    const pan = pos * spread;  // constant-power pan
    const a = (pan + 1) * Math.PI / 4;
    const gl = Math.cos(a) * Math.SQRT2, gr = Math.sin(a) * Math.SQRT2;
    for (let i = 0; i < n; i++) { L[i] += tmp[i] * gl; R[i] += tmp[i] * gr; }
  }
  return { L, R };
}

// Two-operator FM: a sine carrier phase-modulated by a sine at freq * ratio.
// index (curve) = modulation depth; higher = brighter, more metallic/brassy.
function fm(freq, ratio, index, rate) {
  const n = freq.length, out = new Float64Array(n);
  let pc = 0, pm = 0;
  for (let i = 0; i < n; i++) {
    const mod = Math.sin(TWO_PI * pm);
    out[i] = Math.sin(TWO_PI * pc + index[i] * mod);
    pc += freq[i] / rate; pc -= Math.floor(pc);
    pm += (freq[i] * ratio[i]) / rate; pm -= Math.floor(pm);
  }
  return mono(out);
}

// Six detuned square waves at inharmonic ratios, the classic analog-drum-machine
// cymbal/hi-hat source. Usually high-passed and band-passed afterwards.
const METAL_RATIOS = [1, 1.4828, 1.8003, 2.5461, 2.6303, 3.8968];
function metallic(freq, rate, rand) {
  const out = new Float64Array(freq.length);
  for (const r of METAL_RATIOS) squareInto(out, freq, null, rate, rand(), 1 / 6, r);
  return mono(out);
}

// Shepard tone: one voice per octave, all gliding up (or down) together. Each voice's
// loudness follows a raised-cosine bell over the octave range, so voices fade in at the
// bottom and out at the top and the sum seems to rise forever. speed (per-sample array):
// octaves per second, negative = falling. wave: "sine" (pure) or "saw" (brighter, band-limited).
function shepard(n, rate, { low = 40, octaves = 6, wave = "sine" }, speed, rand) {
  octaves = Math.max(2, Math.min(10, Math.round(octaves)));
  const out = new Float64Array(n);
  const pos = new Float64Array(n);  // glide position in octaves, wrapped to 0..octaves
  let p = 0;
  for (let i = 0; i < n; i++) { pos[i] = p; p += speed[i] / rate; p -= Math.floor(p / octaves) * octaves; }
  const norm = 2 / octaves;
  for (let v = 0; v < octaves; v++) {
    let ph = rand();
    for (let i = 0; i < n; i++) {
      let x = pos[i] + v; if (x >= octaves) x -= octaves;
      const f = low * Math.pow(2, x);
      const dt = Math.min(0.5, f / rate);
      const amp = norm * (0.5 - 0.5 * Math.cos(2 * Math.PI * x / octaves));
      out[i] += amp * (wave === "saw" ? 2 * ph - 1 - blep(ph, dt) : Math.sin(TWO_PI * ph));
      ph += dt; ph -= Math.floor(ph);
    }
  }
  return mono(out);
}

module.exports = { sine, triangle, saw, square, supersaw, fm, metallic, shepard };
