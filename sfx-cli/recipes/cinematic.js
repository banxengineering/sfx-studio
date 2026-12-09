"use strict";
// Built-in cinematic presets. Each one turns (seed, options) into a concrete
// recipe for engines/layer.js, picking values from musical ranges so every
// seed sounds different but in the same family. The returned recipe holds only
// fixed numbers, so the saved .recipe.json re-renders the same sound exactly.
//
// Options: length (seconds), intensity (0..1, default 0.6), pitch (semitones, -24..24, default 0).

const { mulberry32, picker } = require("../dsp/rng");

const r2 = (x) => Math.round(x * 100) / 100;
const r3 = (x) => Math.round(x * 1000) / 1000;

const PRESETS = {
  // Trailer sub drop: a pitched-down sine with a noise punch, a click for
  // small speakers, and a long dark rumble tail.
  sub_boom: {
    length: 3,
    describe: "deep trailer sub drop: falling sine, punchy noise hit, long rumble tail",
    build(p, L, I) {
      const f0 = r2(p.range(70, 110)), f1 = r2(p.range(28, 38)), drop = r3(p.range(0.5, 1.1));
      const decay = r3(L * p.range(0.85, 0.98));
      return {
        layers: [
          { name: "sub", source: { type: "sine", freq: [[0, f0], [drop, f1]] },
            env: [[0, 0], [0.003, 1], [r3(0.05 + 0.1 * I), 1, -3.5], [decay, 0]],
            drive: r2(0.15 + 0.35 * I), gain: 0 },
          { name: "body", source: { type: "triangle", freq: [[0, r2(f0 * 2)], [drop, r2(f1 * 2)]] },
            filter: { type: "lp", cutoff: 500, q: 0.7 },
            env: [[0, 0], [0.002, 1, -5], [r3(p.range(0.35, 0.6)), 0]], gain: -12 },
          { name: "punch", source: { type: "noise", color: "pink" },
            filter: { type: "lp", cutoff: [[0, r2(p.range(5000, 9000))], [r3(p.range(0.1, 0.2)), 220]], q: 0.8, slope: 24 },
            env: [[0, 0], [0.001, 1, -6], [r3(p.range(0.2, 0.35)), 0]], gain: r2(-10 + 4 * I),
            fx: [`reverb hall wet=${r2(p.range(0.25, 0.45))} size=${r2(p.range(0.8, 0.9))} lowcut=200`] },
          { name: "click", source: { type: "noise", color: "white", stereo: false },
            filter: { type: "hp", cutoff: 2500, q: 0.7 },
            env: [[0, 1, -4], [0.012, 0]], gain: -18 },
          { name: "rumble", source: { type: "noise", color: "brown" },
            filter: { type: "lp", cutoff: [[0, 260], [L, 60]], q: 0.9, slope: 24 },
            env: [[0, 0], [r3(p.range(0.03, 0.08)), 1, -2], [L, 0]], gain: r2(p.range(-12, -8)) },
        ],
        master: ["eq lowcut 22", "normalize -6", `gain ${r2(3 + 4 * I)}`, "limit -1 release=150"],
      };
    },
  },

  // Noise riser: band-passed noise sweeping up with rising resonance, an airy
  // high layer panning across, a low swell, and pulses that speed up.
  riser_noise: {
    length: 4,
    describe: "rising noise sweep with speeding pulses, lands hard at the end",
    build(p, L, I) {
      const end = r3(L - 0.02);
      const dir = p.chance(0.5) ? 1 : -1;
      const pulse = p.chance(0.75);
      return {
        layers: [
          { name: "sweep", source: { type: "noise", color: "white" },
            filter: { type: "bp", cutoff: [[0, r2(p.range(250, 500))], [end, r2(p.range(7000, 11000))]],
              q: [[0, 0.8], [end, r2(2.5 + 3 * I)]] },
            ...(pulse ? { am: { rate: [[0, r2(p.range(2, 4))], [end, r2(p.range(14, 22))]],
              depth: [[0, 0], [r3(L * 0.4), 0.25], [end, r2(0.4 + 0.3 * I)]] } } : {}),
            env: [[0, 0, r2(p.range(2, 3.5))], [end, 1], [L, 0]], gain: 0 },
          { name: "air", source: { type: "noise", color: "pink" },
            filter: { type: "hp", cutoff: [[0, 3000], [end, 12000]], q: 0.7 },
            env: [[0, 0, 3], [end, 1], [L, 0]], gain: -8,
            pan: [[0, -0.6 * dir], [end, 0.6 * dir]] },
          { name: "swell", source: { type: "noise", color: "pink" },
            filter: [{ type: "lp", cutoff: [[0, 150], [end, r2(p.range(1200, 2500))]], q: 1.2 },
              { type: "hp", cutoff: 90, q: 0.7, slope: 24 }],
            env: [[0, 0, 2], [end, 1], [L, 0]], gain: r2(-12 + 4 * I) },
        ],
        master: [`reverb hall wet=${r2(p.range(0.2, 0.35))} lowcut=250`, "normalize -1"],
        tail: 2,
      };
    },
  },

  // Trailer impact: a pitched body that drops fast, a sub, a noise crack, a metal
  // ring, and a dark rumble, all driven hard, into a huge reverb tail.
  impact_hit: {
    length: 4,
    describe: "big trailer hit: dropping body, sub, crack and metal ring into a huge tail",
    build(p, L, I) {
      const f0 = r2(p.range(120, 180)), f1 = r2(p.range(40, 55)), drop = r3(p.range(0.15, 0.3));
      return {
        layers: [
          { name: "body", source: { type: "triangle", freq: [[0, f0], [at(drop, L), f1]] },
            env: [[0, 0], [0.001, 1, -5], [at(p.range(0.5, 0.8), L), 0]], drive: r2(0.4 + 0.4 * I), gain: -4 },
          { name: "sub", source: { type: "sine", freq: [[0, r2(p.range(75, 95))], [at(p.range(0.4, 0.8), L), r2(p.range(30, 38))]] },
            env: [[0, 0], [0.002, 1], [at(0.08, L), 1, -3], [at(p.range(1.5, 2.5), L), 0]], drive: r2(0.2 + 0.4 * I), gain: 0 },
          { name: "crack", source: { type: "noise", color: "white" },
            filter: { type: "bp", cutoff: [[0, r2(p.range(3000, 5000))], [at(0.08, L), 1200]], q: 0.9 },
            env: [[0, 1, -6], [at(p.range(0.12, 0.2), L), 0]], gain: r2(-5 + 5 * I) },
          { name: "metal", source: { type: "metallic", freq: r2(p.range(300, 500)) },
            filter: [{ type: "hp", cutoff: 2800, q: 0.7 }, { type: "lp", cutoff: 12000, q: 0.7 }],
            env: [[0, 1, -5], [at(p.range(0.3, 0.6), L), 0]], gain: r2(-17 + 6 * I) },
          { name: "rumble", source: { type: "noise", color: "brown" },
            filter: { type: "lp", cutoff: [[0, 400], [L, 60]], q: 0.8, slope: 24 },
            env: [[0, 0], [at(0.02, L), 1, -3], [L, 0]], gain: r2(p.range(-12, -8)) },
        ],
        master: [`reverb huge wet=${r2(p.range(0.25, 0.4))} lowcut=180`, "eq lowcut 25", "normalize -6",
          `gain ${r2(3 + 3 * I)}`, "limit -1 release=200"],
        tail: 2.5,
      };
    },
  },

  // Braam: the low brass blast of modern trailers. Detuned saws an octave up,
  // a low saw, an FM "brass" layer and a sub, a filter that opens on the attack
  // and closes on the release, plenty of drive.
  braam: {
    length: 3.5,
    describe: "low brassy trailer blast: detuned saws, filter swell, heavy drive",
    build(p, L, I) {
      const f = p.pick([41.2, 43.65, 49, 55, 58.27, 61.74, 65.41]);
      const att = at(Math.min(p.range(0.03, 0.09), L * 0.1), L), rel = at(L * 0.6, L), dec = at(Math.min(att + 0.3, rel), L);
      const bend = p.chance(0.5) ? r2(f * p.range(0.92, 0.97)) : f;
      const freq = (k) => [[0, r2(f * k)], [rel, r2(f * k)], [L, r2(bend * k)]];
      const env = [[0, 0], [att, 1], [dec, 0.85, -2], [rel, 0.75, -3], [L, 0]];
      const peak = r2(1200 + 2200 * I);
      return {
        layers: [
          { name: "saws", source: { type: "supersaw", freq: freq(2), voices: 7, detune: r2(p.range(18, 30)), spread: 0.6 },
            filter: { type: "lp", cutoff: [[0, 150], [at(Math.min(att + 0.05, rel), L), peak], [rel, r2(peak * 0.5)], [L, 250]], q: r2(p.range(1.5, 3)) },
            drive: r2(0.5 + 0.4 * I), env, gain: 0 },
          { name: "low", source: { type: "saw", freq: freq(1) },
            filter: { type: "lp", cutoff: [[0, 120], [at(att + 0.08, L), r2(600 + 800 * I)], [L, 150]], q: 1 },
            drive: 0.6, env, gain: -1 },
          { name: "brass", source: { type: "fm", freq: freq(2), ratio: 1, index: [[0, 0.5], [at(att + 0.1, L), r2(3 + 3 * I)], [L, 1]] },
            filter: { type: "lp", cutoff: 3000, q: 0.7 }, drive: 0.3, env, gain: -10 },
          { name: "sub", source: { type: "sine", freq: freq(1) }, env, gain: -4 },
          { name: "breath", source: { type: "noise", color: "pink" },
            filter: { type: "bp", cutoff: 1500, q: 0.8 },
            env: [[0, 0], [att, 1, -3], [at(0.6, L), 0]], gain: -20 },
        ],
        master: [`distort ${r2(0.2 + 0.2 * I)} mix=0.4`, `reverb hall wet=${r2(p.range(0.15, 0.25))} lowcut=250`, "eq lowcut 28", "normalize -1"],
        tail: 1.5,
      };
    },
  },

  // Whoosh: band-passed noise that sweeps up to a peak and back down while
  // panning across, with a low body, airy top and a faint doppler tone.
  whoosh: {
    length: 1.6,
    describe: "fast pass-by: noise sweep up and down, panning across the stereo field",
    build(p, L, I) {
      const pk = r3(L * p.range(0.45, 0.65)), dir = p.chance(0.5) ? 1 : -1;
      const env = [[0, 0, 2], [pk, 1, -2], [L, 0]];
      return {
        layers: [
          { name: "sweep", source: { type: "noise", color: "white" },
            filter: { type: "bp", cutoff: [[0, r2(p.range(250, 400))], [pk, r2(p.range(2500, 5000))], [L, r2(p.range(300, 500))]],
              q: [[0, 1], [pk, r2(1.5 + 2 * I)], [L, 1]] },
            env, pan: [[0, -0.8 * dir], [L, 0.8 * dir]], gain: 0 },
          { name: "body", source: { type: "noise", color: "pink" },
            filter: [{ type: "lp", cutoff: [[0, 200], [pk, r2(900 + 600 * I)], [L, 150]], q: 0.9 }, { type: "hp", cutoff: 60, q: 0.7 }],
            env, pan: [[0, -0.4 * dir], [L, 0.4 * dir]], gain: -6 },
          { name: "air", source: { type: "noise", color: "white" },
            filter: { type: "hp", cutoff: [[0, 4000], [pk, 9000], [L, 5000]], q: 0.7 },
            env: [[0, 0, 3], [pk, 1, -3], [L, 0]], pan: [[0, -0.5 * dir], [L, 0.6 * dir]], gain: -14 },
          { name: "tone", source: { type: "sine", freq: [[0, r2(p.range(250, 350))], [pk, r2(p.range(480, 600))], [L, r2(p.range(200, 280))]] },
            env, pan: [[0, -0.6 * dir], [L, 0.6 * dir]], gain: r2(p.range(-28, -20)) },
        ],
        master: [`reverb hall wet=${r2(p.range(0.15, 0.3))} lowcut=300`, "normalize -1"],
        tail: 1,
      };
    },
  },

  // Crash cymbal: six-square "metal" source high-passed, a noise wash, a
  // shimmering band, a stick transient and a low ring.
  cymbal_crash: {
    length: 4,
    describe: "crash cymbal: bright metal wash with a long shimmering decay",
    build(p, L, I) {
      return { layers: crashLayers(p, L, I), master: [`reverb plate wet=${r2(p.range(0.15, 0.25))} lowcut=600`, "normalize -1"], tail: 1.5 };
    },
  },

  // Reverse cymbal: the crash with its reverb, played backwards, so it swells up
  // and stops dead on the hit. Put it right before an impact.
  reverse_cymbal: {
    length: 3,
    describe: "reversed crash: swells up and stops dead, lead-in for a hit",
    build(p, L, I) {
      return { layers: crashLayers(p, L, I), master: [`reverb hall wet=${r2(p.range(0.25, 0.4))} lowcut=500`, "reverse", "normalize -1"], tail: 2 };
    },
  },

  // Downlifter: the opposite of a riser. A noise sweep and a sine falling away,
  // a falling Shepard tone and a rumble that fades out.
  downlifter: {
    length: 3,
    describe: "falling sweep: noise and tone dropping away into a rumble",
    build(p, L, I) {
      const dir = p.chance(0.5) ? 1 : -1;
      const env = [[0, 0], [at(0.01, L), 1, -2.5], [L, 0]];
      return {
        layers: [
          { name: "sweep", source: { type: "noise", color: "white" },
            filter: { type: "bp", cutoff: [[0, r2(p.range(6000, 9000))], [r3(L * 0.9), r2(p.range(200, 300))]], q: [[0, r2(2 + 2 * I)], [L, 0.8]] },
            env, pan: [[0, 0.5 * dir], [L, -0.5 * dir]], gain: 0 },
          { name: "drop", source: { type: "sine", freq: [[0, r2(p.range(300, 500))], [r3(L * 0.8), r2(p.range(35, 45))]] },
            env: [[0, 0], [at(0.01, L), 1, -2], [L, 0]], drive: r2(0.2 + 0.3 * I), gain: r2(-8 + 4 * I) },
          { name: "shepard", source: { type: "shepard", low: r2(p.range(50, 70)), octaves: 6, speed: r2(-p.range(0.3, 0.6)), wave: "sine" },
            filter: { type: "hp", cutoff: 80, q: 0.7 },
            env: [[0, 0], [at(0.05, L), 1, -1.5], [L, 0]], gain: -12 },
          { name: "rumble", source: { type: "noise", color: "brown" },
            filter: { type: "lp", cutoff: [[0, 500], [L, 80]], q: 0.8, slope: 24 },
            env: [[0, 0], [at(0.05, L), 1, -2], [L, 0]], gain: -10 },
        ],
        master: [`reverb hall wet=${r2(p.range(0.2, 0.3))} lowcut=250`, "eq lowcut 25", "normalize -1"],
        tail: 1.5,
      };
    },
  },

  // Synth riser: detuned saws gliding up one to two octaves while a resonant
  // filter opens, pulses speeding up, noise air on top.
  riser_synth: {
    length: 4,
    describe: "supersaw riser: pitch climbs while the filter opens, lands at the end",
    build(p, L, I) {
      const f0 = p.pick([55, 61.74, 65.41, 73.42]), up = Math.pow(2, p.range(1, 2)), end = r3(L - 0.02);
      const dir = p.chance(0.5) ? 1 : -1;
      const glide = (k) => [[0, r2(f0 * k)], [end, r2(f0 * k * up)]];
      const env = [[0, 0, 2.5], [end, 1], [L, 0]];
      const pulse = p.chance(0.6);
      return {
        layers: [
          { name: "saws", source: { type: "supersaw", freq: glide(2), voices: 7, detune: r2(p.range(20, 35)), spread: 0.8 },
            filter: { type: "lp", cutoff: [[0, 300], [end, r2(p.range(9000, 14000))]], q: [[0, 0.8], [end, r2(2 + 2 * I)]] },
            ...(pulse ? { am: { rate: [[0, r2(p.range(3, 5))], [end, r2(p.range(16, 24))]], depth: [[0, 0.2], [end, r2(0.4 + 0.3 * I)]] } } : {}),
            env, gain: 0 },
          { name: "octave", source: { type: "saw", freq: glide(1) },
            filter: { type: "lp", cutoff: [[0, 200], [end, 3000]], q: 0.9 }, env, gain: -8 },
          { name: "sub", source: { type: "sine", freq: glide(1) }, env: [[0, 0, 3], [end, 0.7], [L, 0]], gain: -10 },
          { name: "air", source: { type: "noise", color: "white" },
            filter: { type: "hp", cutoff: [[0, 2000], [end, 10000]], q: 0.7 },
            env: [[0, 0, 3], [end, 1], [L, 0]], pan: [[0, -0.6 * dir], [end, 0.6 * dir]], gain: -12 },
        ],
        master: [`reverb hall wet=${r2(p.range(0.15, 0.25))} lowcut=250`, "normalize -1"],
        tail: 1.5,
      };
    },
  },

  // Shepard riser: the "endless rise" illusion. Octave-spaced voices glide up
  // together and fade in at the bottom and out at the top, speeding up toward the end.
  riser_shepard: {
    length: 6,
    describe: "endless-rise illusion: tension that keeps climbing and speeding up",
    build(p, L, I) {
      const end = r3(L - 0.02), low = r2(p.range(40, 55));
      const speed = [[0, r2(p.range(0.25, 0.4))], [end, r2(p.range(0.8, 1.4) * (0.6 + 0.6 * I))]];
      const pulse = p.chance(0.5);
      return {
        layers: [
          { name: "saws", source: { type: "shepard", low, octaves: 7, speed, wave: "saw" },
            filter: [{ type: "lp", cutoff: [[0, 1500], [end, 8000]], q: 0.8 }, { type: "hp", cutoff: 80, q: 0.7 }],
            ...(pulse ? { am: { rate: [[0, 4], [end, r2(p.range(14, 20))]], depth: [[0, 0.1], [end, 0.5]] } } : {}),
            env: [[0, 0, -1.5], [r3(L * 0.3), 0.35, 1.5], [end, 1], [L, 0]], gain: 0 },
          { name: "sines", source: { type: "shepard", low: r2(low * 1.5), octaves: 7, speed, wave: "sine" },
            env: [[0, 0, -1.5], [r3(L * 0.3), 0.35, 1.5], [end, 1], [L, 0]], gain: -8 },
          { name: "air", source: { type: "noise", color: "pink" },
            filter: { type: "bp", cutoff: [[0, 800], [end, 6000]], q: 1.5 },
            env: [[0, 0, 3], [end, 1], [L, 0]], gain: -14 },
        ],
        master: [`reverb hall wet=${r2(p.range(0.2, 0.3))} lowcut=200`, "normalize -1"],
        tail: 1.5,
      };
    },
  },

  // Tension drone: a dark sustained bed. Low detuned saws, a clashing minor
  // second, an inharmonic FM layer, a pulsing sub and a faint metallic shimmer.
  tension_drone: {
    length: 8,
    describe: "dark sustained bed: low saws, clashing notes, slow pulse and shimmer",
    build(p, L, I) {
      const f = p.pick([36.71, 41.2, 43.65, 49, 55]);
      const env = [[0, 0, -1], [r3(L * 0.25), 1], [r3(L * 0.75), 1, -1], [L, 0]];
      return {
        layers: [
          { name: "low", source: { type: "supersaw", freq: f, voices: 5, detune: 12, spread: 0.5 },
            filter: { type: "lp", cutoff: [[0, 150], [r3(L * 0.5), r2(400 + 400 * I)], [L, 200]], q: 1.5 }, env, gain: -2 },
          { name: "cluster", source: { type: "saw", freq: r2(f * 2 * Math.pow(2, 1 / 12)) },
            filter: { type: "lp", cutoff: 600, q: 1 }, env, pan: -0.3, gain: -10 },
          { name: "fm", source: { type: "fm", freq: r2(f * 4), ratio: 1.414, index: [[0, 0.5], [L, r2(2 + 2 * I)]] },
            filter: { type: "lp", cutoff: 2500, q: 0.7 },
            am: { rate: r2(p.range(0.3, 0.7)), depth: 0.4 }, env, pan: 0.3, gain: -16 },
          { name: "sub", source: { type: "sine", freq: f }, am: { rate: r2(p.range(0.5, 1.2)), depth: 0.3 }, env, gain: -6 },
          { name: "shimmer", source: { type: "metallic", freq: r2(p.range(900, 1400)) },
            filter: { type: "bp", cutoff: 6000, q: 4 },
            am: { rate: r2(p.range(3, 5)), depth: 0.6 }, env, pan: [[0, -0.6], [L, 0.6]], gain: r2(-26 + 6 * I) },
          { name: "air", source: { type: "noise", color: "pink" },
            filter: { type: "bp", cutoff: [[0, 500], [L, 1500]], q: 2 }, env, gain: -20 },
        ],
        master: [`reverb huge wet=${r2(p.range(0.25, 0.35))} lowcut=150`, "normalize -1"],
        tail: 2,
      };
    },
  },

  // Glitch stutter: a gated pattern of short slices jumping between pitches,
  // with bitcrushed square, FM, noise and sub layers sharing one gate.
  glitch_stutter: {
    length: 1.6,
    describe: "digital stutter: gated slices jumping pitch, bitcrushed, with echoes",
    build(p, L, I) {
      const step = r3(p.range(0.03, 0.07)), root = r2(p.range(110, 220));
      const ratios = [1, 1.5, 2, 0.5, 1.189, 0.75];
      const gate = [[0, 0]], notes = [], pans = [];
      for (let t = 0; t < L - 0.005;) {
        const roll = p.chance(0.2), len = roll ? step / 2 : step;
        const d = Math.min(len, L - t), on = p.chance(0.55 + 0.3 * I) || t === 0;
        const f = r2(root * p.pick(ratios));
        if (on) {
          const hold = Math.max(0.004, d * p.range(0.5, 0.9));
          gate.push([r3(t), 0], [r3(t + 0.002), 1], [r3(t + hold - 0.002), 1], [r3(t + hold), 0]);
        }
        const q = r2(p.range(-0.7, 0.7));
        notes.push([r3(t), f], [r3(t + d - 0.0005), f]);
        pans.push([r3(t), q], [r3(t + d - 0.0005), q]);
        t += d;
      }
      gate.push([L, 0]);
      const freq = (k) => notes.map(([t, f]) => [t, r2(f * k)]);
      return {
        layers: [
          { name: "tone", source: { type: "square", freq: freq(1), pw: 0.3 },
            filter: [{ type: "lp", cutoff: r2(3000 + 3000 * I), q: 1.2 }, { type: "hp", cutoff: 40, q: 0.7 }], env: gate, pan: pans, gain: 0,
            fx: [`crush ${p.int(6, 10)} down=${p.int(2, 6)}`] },
          { name: "fm", source: { type: "fm", freq: freq(2), ratio: p.pick([1.5, 2.5, 3.5]), index: 4 }, env: gate, pan: pans.map(([t, q]) => [t, -q]), gain: -6 },
          { name: "noise", source: { type: "noise", color: "white" },
            filter: { type: "bp", cutoff: 4000, q: 1 }, env: gate, gain: -12 },
          { name: "sub", source: { type: "sine", freq: r2(root / 2) }, env: gate, gain: -8 },
        ],
        master: [`distort ${r2(0.2 + 0.3 * I)} mix=0.5`, `delay ${Math.round(step * 3000)} fb=0.3 wet=0.2 pingpong`, "eq lowcut 30", "normalize -1"],
        tail: 0.8,
      };
    },
  },
};

// Clamp a time to the sound length (presets keep their shapes when "length" is short).
function at(t, L) { return r3(Math.max(0, Math.min(L, t))); }

// Shared by cymbal_crash and reverse_cymbal.
function crashLayers(p, L, I) {
  const f = r2(p.range(320, 480)), decay = r3(L * (0.75 + 0.2 * I));
  return [
    { name: "metal", source: { type: "metallic", freq: f },
      filter: [{ type: "hp", cutoff: r2(p.range(5500, 7500)), q: 0.7, slope: 24 }, { type: "lp", cutoff: 16000, q: 0.7 }],
      env: [[0, 0], [0.002, 1, -4], [decay, 0]], gain: 0 },
    { name: "wash", source: { type: "noise", color: "white" },
      filter: [{ type: "hp", cutoff: [[0, 4000], [L, 6000]], q: 0.7, slope: 24 }, { type: "lp", cutoff: 15000, q: 0.7 }],
      env: [[0, 0], [0.003, 1, -3.5], [L, 0]], gain: -6 },
    { name: "shimmer", source: { type: "metallic", freq: r2(f * 1.5) },
      filter: { type: "bp", cutoff: 9000, q: 2 },
      am: { rate: r2(p.range(6, 9)), depth: 0.2 }, env: [[0, 0], [at(0.01, L), 0.6, -2], [L, 0]], gain: -12 },
    { name: "stick", source: { type: "noise", color: "white", stereo: false },
      filter: { type: "bp", cutoff: 3500, q: 1.2 }, env: [[0, 1, -6], [at(0.04, L), 0]], gain: r2(-12 + 6 * I) },
    { name: "ring", source: { type: "metallic", freq: r2(f * 0.5) },
      filter: { type: "bp", cutoff: 1200, q: 3 }, env: [[0, 1, -5], [at(1, L), 0]], gain: -16 },
  ];
}

// Shift every oscillator frequency and filter cutoff by a number of semitones.
// Values may be numbers or curves [[t, v, shape?], ...]; results stay plain numbers.
function transpose(layers, semitones) {
  for (const layer of layers) { shiftPitch(layer, semitones); shiftTone(layer, semitones); }
}

// Apply fn to a number, or to every value of a curve; results stay plain numbers.
function mapValue(v, fn) {
  return Array.isArray(v) ? v.map((pt) => [pt[0], fn(pt[1]), ...pt.slice(2)]) : typeof v === "number" ? fn(v) : v;
}
const scaler = (semitones, lo, hi) => {
  const k = Math.pow(2, semitones / 12);
  return (x) => r2(Math.max(lo, Math.min(hi, x * k)));
};
const filtersOf = (layer) => (layer.filter ? (Array.isArray(layer.filter) ? layer.filter : [layer.filter]) : []);

// Oscillator frequencies (and a Shepard source's lowest voice).
function shiftPitch(layer, semitones) {
  const src = layer.source;
  if (!src) return;
  if (src.freq !== undefined) src.freq = mapValue(src.freq, scaler(semitones, 10, 20000));
  if (src.type === "shepard" && src.low !== undefined) src.low = mapValue(src.low, scaler(semitones, 10, 2000));
}

// Filter cutoffs.
function shiftTone(layer, semitones) {
  for (const f of filtersOf(layer)) if (f.cutoff !== undefined) f.cutoff = mapValue(f.cutoff, scaler(semitones, 20, 20000));
}

// Per-layer changes from the UI, applied to a built recipe so the saved recipe holds them.
// edits: { "<layer name>": { mute, solo, gain (dB, added), pan (-1..1, added), tone (semitones,
// filter cutoffs), pitch (semitones, oscillators) } }. Unknown names are ignored. Any solo mutes
// the layers that aren't soloed.
const LAYER_EDIT_RANGES = { gain: [-48, 24], pan: [-2, 2], tone: [-36, 36], pitch: [-36, 36] };
function applyLayerEdits(recipe, edits) {
  if (!edits || typeof edits !== "object") return recipe;
  const layers = recipe.layers;
  const keyOf = (l, i) => l.name || `layer ${i + 1}`;
  const solo = layers.some((l, i) => edits[keyOf(l, i)] && edits[keyOf(l, i)].solo);
  layers.forEach((l, i) => {
    const e = edits[keyOf(l, i)] || {};
    const val = (k) => {
      if (e[k] === undefined || e[k] === 0) return 0;
      const x = +e[k], [lo, hi] = LAYER_EDIT_RANGES[k];
      if (!(x >= lo && x <= hi)) throw new Error(`layer "${keyOf(l, i)}": ${k} must be between ${lo} and ${hi}`);
      return x;
    };
    if (e.mute || (solo && !e.solo)) l.mute = true;
    const gain = val("gain"), pan = val("pan"), tone = val("tone"), pitch = val("pitch");
    if (gain) l.gain = mapValue(l.gain !== undefined ? l.gain : 0, (g) => r2(g + gain));
    if (pan) l.pan = mapValue(l.pan !== undefined ? l.pan : 0, (q) => r2(Math.max(-1, Math.min(1, q + pan))));
    if (tone) shiftTone(l, tone);
    if (pitch) shiftPitch(l, pitch);
  });
  if (layers.every((l) => l.mute)) throw new Error("every layer is muted: unmute one to hear the sound");
  return recipe;
}

// Layers the user adds in the UI: a source plus simple controls, turned into a plain recipe layer
// (so the saved recipe re-renders exactly). spec: { name, type, color (noise), freq (Hz), glide
// (semitones over the layer), filter "off"|"lp"|"hp"|"bp", cutoff, q, attack, decay, start (s), drive }.
// The global pitch moves them like the preset's own layers; the sound grows to fit them.
const ADD_TYPES = ["sine", "triangle", "saw", "square", "supersaw", "fm", "metallic", "shepard", "noise"];
const ADD_RANGES = { freq: [20, 8000], glide: [-48, 48], cutoff: [20, 20000], q: [0.5, 10], attack: [0, 5],
  decay: [0.01, 30], start: [0, 30], drive: [0, 1] };
function addLayers(recipe, specs, pitch = 0) {
  if (!Array.isArray(specs)) throw new Error("added layers must be a list");
  if (specs.length > 8) throw new Error("at most 8 added layers");
  const names = new Set(recipe.layers.map((l) => l.name));
  specs.forEach((s, i) => {
    const where = `added layer ${i + 1}`;
    const num = (k, def) => {
      const v = s[k] === undefined ? def : +s[k], [lo, hi] = ADD_RANGES[k];
      if (!(v >= lo && v <= hi)) throw new Error(`${where}: ${k} must be between ${lo} and ${hi}`);
      return v;
    };
    const type = String(s.type);
    if (!ADD_TYPES.includes(type)) throw new Error(`${where}: unknown source "${type}" (${ADD_TYPES.join(", ")})`);
    const name = String(s.name || `+${type}`).slice(0, 40);
    if (names.has(name)) throw new Error(`${where}: the name "${name}" is already used`);
    names.add(name);
    const a = r3(num("attack", 0.005)), len = r3(a + num("decay", 1.5)), start = r3(num("start", 0));
    const f = num("freq", 110), g = num("glide", 0);
    const freq = g ? [[0, r2(f)], [len, r2(Math.max(10, Math.min(20000, f * Math.pow(2, g / 12))))]] : r2(f);
    let source;
    switch (type) {
      case "noise": source = { type, color: ["white", "pink", "brown"].includes(s.color) ? s.color : "white" }; break;
      case "shepard": source = { type, low: r2(Math.min(2000, f)), octaves: 6, speed: r2((g || 24) / 12 / Math.max(0.1, len)), wave: "saw" }; break;
      case "supersaw": source = { type, freq, voices: 7, detune: 25, spread: 0.7 }; break;
      case "fm": source = { type, freq, ratio: 2, index: [[0, 3], [len, 0.5]] }; break;
      default: source = { type, freq };
    }
    const layer = { name, ...(start ? { offset: start } : {}), length: len, source };
    if (s.filter && s.filter !== "off") {
      if (!["lp", "hp", "bp"].includes(s.filter)) throw new Error(`${where}: filter must be off, lp, hp or bp`);
      layer.filter = { type: s.filter, cutoff: r2(num("cutoff", 1000)), q: r2(num("q", 0.8)) };
    }
    const drive = num("drive", 0);
    if (drive) layer.drive = r2(drive);
    layer.env = [[0, 0], [a, 1, -4], [len, 0]];
    layer.gain = -6;
    if (pitch) { shiftPitch(layer, pitch); shiftTone(layer, pitch); }
    recipe.layers.push(layer);
    recipe.length = Math.min(60, Math.max(recipe.length, r3(start + len)));
  });
  return recipe;
}

function build(name, seed, opts = {}) {
  const preset = PRESETS[name];
  if (!preset) return null;
  const length = opts.length !== undefined ? +opts.length : preset.length;
  if (!(length > 0.1 && length <= 60)) throw new Error("--length must be between 0.1 and 60 seconds");
  const intensity = Math.max(0, Math.min(1, opts.intensity !== undefined ? +opts.intensity : 0.6));
  const p = picker(mulberry32(seed));
  const body = preset.build(p, length, intensity);
  const pitch = opts.pitch !== undefined ? +opts.pitch : 0;
  if (!(pitch >= -24 && pitch <= 24)) throw new Error("--pitch must be between -24 and 24 semitones");
  if (pitch) transpose(body.layers, pitch);
  return { engine: "layer", length, seed, rate: 48000, bits: 24, ...body };
}

module.exports = { PRESETS, build, applyLayerEdits, addLayers, ADD_TYPES, names: Object.keys(PRESETS) };
