"use strict";
// World presets (group "game"): weather and ambience, creatures, vehicles. Same contract as recipes/game.js.
// Ambiences are not seamless loops: they fade in and out at the ends.

const { r2, r3, at, hit, burst, wander, scatter, mono, bed } = require("./helpers");

const PRESETS = {
  // ---------- environment ----------
  rain: {
    length: 5, group: "game", category: "Environment",
    describe: "rain: steady patter of drops over a soft hiss (intensity = drizzle to downpour)",
    build(p, L, I) {
      const env = bed(L);
      return {
        layers: [
          { name: "hiss", source: { type: "noise", color: "pink" }, filter: [{ type: "hp", cutoff: 800, q: 0.7 }, { type: "lp", cutoff: r2(5000 + 4000 * I), q: 0.7 }],
            env, gain: r2(-14 + 8 * I) },
          { name: "patter", source: { type: "crackle", density: r2(400 + 3000 * I), decay: 2.5 }, filter: { type: "bp", cutoff: r2(p.range(2500, 4000)), q: 0.6 }, env, gain: -4 },
          { name: "drops", source: { type: "crackle", density: r2(15 + 40 * I), decay: 6 }, filter: { type: "bp", cutoff: r2(p.range(1200, 2000)), q: 1.2 }, env, gain: -4 },
          { name: "splats", source: { type: "crackle", density: r2(5 + 15 * I), decay: 12 }, filter: { type: "lp", cutoff: 1200, q: 0.8 }, env, gain: -8 },
          { name: "low", source: { type: "noise", color: "brown" }, filter: { type: "lp", cutoff: 300, q: 0.7 }, env, gain: r2(-24 + 10 * I) },
        ],
        master: ["reverb room wet=0.1 lowcut=500", "eq lowcut 40", "normalize -3"],
      };
    },
  },

  wind: {
    length: 6, group: "game", category: "Environment",
    describe: "wind: gusts rising and falling, with a thin whistle (intensity = breeze to storm)",
    build(p, L, I) {
      const env = bed(L, 0.8), step = r2(p.range(0.6, 1.1));
      return {
        layers: [
          { name: "gusts", source: { type: "noise", color: "pink" }, filter: { type: "bp", cutoff: wander(p, L, step, 300, r2(800 + 1200 * I)), q: 1.2 },
            env, gain: [[0, -6], ...wander(p, L, step * 1.3, -10, 0).slice(1)], pan: wander(p, L, step * 2, -0.4, 0.4) },
          { name: "body", source: { type: "noise", color: "brown" }, filter: [{ type: "lp", cutoff: wander(p, L, step * 1.5, 150, r2(300 + 400 * I)), q: 0.8 }, { type: "hp", cutoff: 90, q: 0.7, slope: 24 }],
            env, gain: r2(-12 + 4 * I) },
          { name: "whistle", source: { type: "noise", color: "white" }, filter: { type: "bp", cutoff: wander(p, L, step * 0.8, 900, r2(1500 + 1500 * I)), q: 18 },
            env, gain: [[0, -12], ...wander(p, L, step, r2(-20 + 6 * I), r2(-6 + 4 * I)).slice(1)], pan: wander(p, L, step * 2, -0.6, 0.6) },
          { name: "air", source: { type: "noise", color: "white" }, filter: { type: "hp", cutoff: 4000, q: 0.7 }, env, gain: r2(-26 + 8 * I) },
        ],
        master: ["eq lowcut 40", "normalize -3"],
      };
    },
  },

  thunder: {
    length: 6, group: "game", category: "Environment",
    describe: "thunder: a near crack or a distant boom (seed decides), rolling away for seconds",
    build(p, L, I) {
      const near = p.chance(0.5), k = L / 6, T = (t) => at(t * k, L);
      const rolls = Array.from({ length: p.int(6, 10) }, (_, i) => {
        const off = T(p.range(0.1, 3.5)), d = r3(Math.max(0.1, p.range(0.4, 1.2) * k));
        return { name: `roll ${i + 1}`, offset: off, length: d, source: { type: "noise", color: "brown" },
          filter: { type: "lp", cutoff: r2(p.range(150, 500) * (near ? 1.4 : 0.8)), q: 0.8, slope: 24 },
          env: [[0, 0], [r3(d * 0.3), 1, -1], [d, 0, -2]], pan: r2(p.range(-0.5, 0.5)), gain: r2(p.range(-6, 0)) };
      }).filter((b) => b.offset < L - 0.05);
      return {
        layers: [
          ...(near ? [burst("crack", 0, T(0.25), "white", { type: "hp", cutoff: 600, q: 0.7 }, r2(-2 + 2 * I), { k: -5 }),
            { name: "tear", source: { type: "crackle", density: [[0, 6000], [T(0.4), 200]], decay: 2 }, filter: { type: "hp", cutoff: 1500, q: 0.7 }, env: hit(T(0.5), -3, 0.002), gain: -6 }] : []),
          { name: "boom", source: { type: "noise", color: "brown" }, filter: { type: "lp", cutoff: [[0, near ? 2000 : 500], [T(1.5), 200], [L, 80]], q: 0.8, slope: 24 },
            env: [[0, 0], [near ? 0.005 : T(0.15), 1], [T(1.5), 0.7, -2], [L, 0]], gain: 0 },
          ...rolls,
          { name: "sub", source: { type: "sine", freq: [[0, 55], [L, 30]] }, env: [[0, 0], [T(0.1), 1, -3], [T(3), 0]], gain: r2(-12 + 6 * I) },
        ],
        master: [`distort ${r2(0.1 + 0.2 * I)} mix=0.3`, "reverb huge wet=0.2 lowcut=100 highcut=3000", "eq lowcut 25", "normalize -1"], tail: 1,
      };
    },
  },

  stream: {
    length: 5, group: "game", category: "Environment",
    describe: "babbling brook: running water with bubbling and trickling (intensity = bigger river)",
    build(p, L, I) {
      const env = bed(L), n = Math.min(40, Math.round(L * (8 + 10 * I)));
      return {
        layers: [
          { name: "rush", source: { type: "noise", color: "pink" }, filter: [{ type: "bp", cutoff: r2(p.range(700, 1100)), q: 0.6 }],
            am: { rate: r2(p.range(4, 8)), depth: 0.3 }, env, gain: r2(-10 + 6 * I) },
          { name: "spray", source: { type: "noise", color: "white" }, filter: { type: "hp", cutoff: 3500, q: 0.7 }, am: { rate: 11, depth: 0.4 }, env, gain: -16 },
          { name: "trickle", source: { type: "crackle", density: r2(200 + 300 * I), decay: 3 }, filter: { type: "bp", cutoff: 2000, q: 1 }, env, gain: -10 },
          ...scatter(p, n, 0.05, Math.max(0.06, L - 0.1)).map((t, i) => {
            const f = p.range(400, 1400), d = r3(p.range(0.02, 0.05));
            return { name: `bubble ${i + 1}`, offset: t, length: d, source: { type: "sine", freq: [[0, r2(f)], [d, r2(f * p.range(1.4, 2.2))]] },
              env: [[0, 0], [0.003, 1, -3], [d, 0]], pan: r2(p.range(-0.6, 0.6)), gain: r2(p.range(-20, -10)) };
          }),
        ],
        master: ["reverb room wet=0.1 lowcut=300", "eq lowcut 60", "normalize -3"],
      };
    },
  },

  cave_drips: {
    length: 6, group: "game", category: "Environment",
    describe: "cave ambience: water drips echoing over a low, hollow air tone",
    build(p, L, I) {
      const env = bed(L, 0.8), n = Math.max(1, Math.min(16, Math.round(L * (0.8 + 1.2 * I))));
      return {
        layers: [
          { name: "air", source: { type: "noise", color: "brown" }, filter: { type: "bp", cutoff: wander(p, L, 1.5, 120, 260), q: 1.5 }, env, gain: -6 },
          { name: "hollow", source: { type: "noise", color: "pink" }, filter: { type: "bp", cutoff: r2(p.range(400, 700)), q: 6 }, env, gain: -16 },
          ...scatter(p, n, 0.1, Math.max(0.11, L - 0.4)).map((t, i) => {
            const f = p.range(900, 2200), d = r3(p.range(0.03, 0.06));
            return { name: `drip ${i + 1}`, offset: t, length: d, source: { type: "sine", freq: [[0, r2(f * 0.6)], [d, r2(f)]] },
              env: [[0, 0], [0.002, 1, -4], [d, 0]], pan: r2(p.range(-0.7, 0.7)), gain: r2(p.range(-6, 0)) };
          }),
        ],
        master: ["delay 260 fb=0.35 wet=0.2 tone=3000 pingpong", "reverb huge wet=0.4 lowcut=200", "normalize -3"], tail: 1.5,
      };
    },
  },

  birds: {
    length: 5, group: "game", category: "Environment",
    describe: "birdsong: a few birds chirping and trilling in the distance (daytime ambience)",
    build(p, L, I) {
      const birds = Array.from({ length: 2 + Math.round(2 * I) }, () => ({ f: p.range(2500, 5000), pan: r2(p.range(-0.7, 0.7)), kind: p.int(0, 2) }));
      const calls = [];
      for (const b of birds) {
        for (const t0 of scatter(p, Math.max(1, Math.round(L / p.range(1, 2))), 0.05, Math.max(0.06, L - 0.6))) {
          const notes = p.int(2, 6), gap = p.range(0.06, 0.12);
          for (let j = 0; j < notes && calls.length < 60; j++) {
            const off = r3(t0 + j * gap), d = r3(p.range(0.04, 0.09)), f = b.f * p.range(0.9, 1.1);
            if (off >= L - 0.02) break;
            const freq = b.kind === 0 ? [[0, r2(f * 0.8)], [d, r2(f * 1.3)]] : b.kind === 1 ? [[0, r2(f * 1.3)], [d, r2(f * 0.8)]]
              : [[0, r2(f)], [r3(d / 2), r2(f * 1.4)], [d, r2(f)]];
            calls.push({ name: `chirp ${calls.length + 1}`, offset: off, length: d, source: { type: "sine", freq },
              am: { rate: r2(p.range(30, 60)), depth: b.kind === 2 ? 0.6 : 0 }, env: [[0, 0], [r3(d * 0.2), 1], [d, 0]], pan: b.pan, gain: r2(p.range(-10, -3)) });
          }
        }
      }
      return {
        layers: [
          { name: "air", source: { type: "noise", color: "pink" }, filter: { type: "hp", cutoff: 1500, q: 0.7 }, env: bed(L), gain: -28 },
          ...calls,
        ],
        master: ["reverb hall wet=0.25 lowcut=800", "normalize -3"], tail: 0.8,
      };
    },
  },

  crickets: {
    length: 5, group: "game", category: "Environment",
    describe: "night crickets: pulsing chirps from a few crickets over a quiet night air",
    build(p, L, I) {
      const layers = [{ name: "night", source: { type: "noise", color: "brown" }, filter: { type: "lp", cutoff: 400, q: 0.7 }, env: bed(L), gain: -22 }];
      const n = 2 + Math.round(2 * I);
      for (let c = 0; c < n; c++) {
        const f = r2(p.range(3800, 5200)), T = p.range(0.4, 0.8), d = r3(p.range(0.1, 0.18)), pan = r2(p.range(-0.8, 0.8)), g = r2(p.range(-10, -3));
        for (let t = p.range(0, T); t < L - d && layers.length < 60; t += T * p.range(0.95, 1.05)) {
          layers.push({ name: `cricket ${c + 1}.${layers.length}`, offset: r3(t), length: d, source: { type: "sine", freq: f },
            am: { rate: r2(p.range(35, 55)), depth: 1 }, env: [[0, 0], [0.01, 1], [r3(d - 0.01), 1], [d, 0]], pan, gain: g });
        }
      }
      return { layers, master: ["reverb hall wet=0.2 lowcut=1000", "normalize -4"], tail: 0.6 };
    },
  },

  ocean_waves: {
    length: 8, group: "game", category: "Environment",
    describe: "ocean waves: slow swells washing in and pulling back over the sand",
    build(p, L, I) {
      const T = r2(p.range(3, 5) * (1 - 0.25 * I)), env = [[0, 0]];
      for (let t = 0; t < L; t += T) env.push([at(t, L), 0.15, 2], [at(t + T * 0.45, L), 1, -2], [at(t + T, L), 0.15]);
      const swell = env.filter((pt, i) => i === 0 || pt[0] > env[i - 1][0]);
      swell[swell.length - 1] = [L, 0];
      return {
        layers: [
          { name: "wash", source: { type: "noise", color: "pink" }, filter: { type: "lp", cutoff: swell.map(([t, v]) => [t, r2(500 + 4000 * v)]), q: 0.7 }, env: swell, gain: 0 },
          { name: "foam", source: { type: "noise", color: "white" }, filter: { type: "hp", cutoff: 3000, q: 0.7 }, env: swell.map(([t, v, k]) => [t, r2(v * v), k]), gain: r2(-12 + 4 * I) },
          { name: "fizz", source: { type: "crackle", density: swell.map(([t, v]) => [t, r2(100 + 2500 * v)]), decay: 2 }, filter: { type: "hp", cutoff: 2500, q: 0.7 }, env: swell, gain: -10 },
          { name: "depth", source: { type: "noise", color: "brown" }, filter: { type: "lp", cutoff: 200, q: 0.7 }, env: bed(L), gain: -10 },
        ],
        master: ["eq lowcut 30", "normalize -3"],
      };
    },
  },

  // ---------- creatures ----------
  monster_growl: {
    length: 1.8, group: "game", category: "Creatures",
    describe: "monster growl: rough throat rumble with snarling formants (intensity = roar)",
    build(p, L, I) {
      const f = p.range(55, 85) * (1 + 0.4 * I), pk = r3(L * p.range(0.3, 0.5));
      const freq = [[0, r2(f * 0.8)], [pk, r2(f * 1.2)], [at(L * 0.8, L), r2(f * 0.9)], [L, r2(f * 0.7)]];
      const rough = { rate: wander(p, L, 0.12, 18, 35), depth: r2(0.5 + 0.3 * I) };
      const env = [[0, 0, 1.5], [pk, 1, -1], [at(L * 0.8, L), 0.7, -2], [L, 0]];
      const formant = (name, cut, q, g) => ({ name, source: { type: "saw", freq }, filter: { type: "bp", cutoff: cut, q }, am: rough, env, gain: g });
      return {
        layers: [
          { name: "throat", source: { type: "saw", freq }, filter: { type: "lp", cutoff: 600, q: 1 }, am: rough, env, drive: r2(0.4 + 0.4 * I), gain: 0 },
          formant("formant 1", [[0, 400], [pk, r2(600 + 300 * I)], [L, 350]], 4, -4),
          formant("formant 2", [[0, 900], [pk, r2(1200 + 600 * I)], [L, 800]], 5, -8),
          { name: "breath", source: { type: "noise", color: "pink" }, filter: { type: "bp", cutoff: [[0, 800], [pk, 1500], [L, 600]], q: 1.5 }, am: rough, env, gain: -10 },
          { name: "sub", source: { type: "sine", freq: freq.map(([t, v]) => [t, r2(v / 2)]) }, env, gain: -8 },
        ],
        master: [`distort ${r2(0.2 + 0.3 * I)} mix=0.4`, "reverb room wet=0.15 lowcut=150", "eq lowcut 30", "normalize -1"], tail: 0.5,
      };
    },
  },

  creature_squeal: {
    length: 0.6, group: "game", category: "Creatures",
    describe: "small creature squeal / death cry: shrill falling chirp with a warble",
    build(p, L, I) {
      const f = r2(p.range(900, 1600)), pk = r3(L * 0.2);
      const freq = [[0, r2(f * 0.8)], [pk, r2(f * 1.2)], [L, r2(f * p.range(0.35, 0.55))]];
      const env = mono([[0, 0], [0.01, 1], [pk, 1, -2], [L, 0]]);
      return {
        layers: [
          { name: "voice", source: { type: "saw", freq }, filter: { type: "bp", cutoff: freq.map(([t, v]) => [t, r2(v * 2)]), q: 2 },
            am: { rate: r2(p.range(18, 30)), depth: 0.4 }, env, gain: 0 },
          { name: "pure", source: { type: "sine", freq }, env, gain: -6 },
          { name: "rasp", source: { type: "noise", color: "white" }, filter: { type: "bp", cutoff: 3000, q: 2 }, env, gain: r2(-16 + 6 * I) },
        ],
        master: ["reverb room wet=0.12 lowcut=400", "normalize -2"], tail: 0.3,
      };
    },
  },

  slime: {
    length: 0.7, group: "game", category: "Creatures",
    describe: "slime / goo: wet squelch with sticky bubbly pops",
    build(p, L, I) {
      const n = 3 + Math.round(3 * I);
      return {
        layers: [
          { name: "squelch", source: { type: "noise", color: "pink" }, filter: { type: "bp", cutoff: [[0, 300], [at(L * 0.3, L), r2(p.range(900, 1400))], [L, 400]], q: 4 },
            env: mono([[0, 0], [at(0.02, L), 1, -1], [at(L * 0.6, L), 0]]), gain: 0 },
          { name: "body", source: { type: "sine", freq: [[0, 90], [at(L * 0.3, L), 160], [L, 70]] }, env: mono([[0, 0], [at(0.02, L), 1, -2], [at(L * 0.5, L), 0]]), gain: -6 },
          ...scatter(p, n, 0, Math.max(0.01, L * 0.7)).map((t, i) => {
            const f = p.range(150, 400), d = r3(p.range(0.03, 0.07));
            return { name: `pop ${i + 1}`, ...(t ? { offset: t } : {}), length: d, source: { type: "sine", freq: [[0, r2(f)], [d, r2(f * p.range(2, 3.5))]] },
              env: [[0, 0], [0.004, 1, -2], [d, 0]], pan: r2(p.range(-0.4, 0.4)), gain: r2(p.range(-10, -3)) };
          }),
        ],
        master: ["reverb room wet=0.08 lowcut=200", "eq lowcut 50", "normalize -2"], tail: 0.2,
      };
    },
  },

  insect_buzz: {
    length: 2.5, group: "game", category: "Creatures",
    describe: "fly / bee buzzing past: whining wings that drift by in stereo",
    build(p, L, I) {
      const f = r2(p.range(170, 260)), dir = p.chance(0.5) ? 1 : -1, mid = r3(L * p.range(0.4, 0.6));
      const freq = [[0, r2(f * 1.04)], ...wander(p, L, 0.15, f * 0.95, f * 1.05).slice(1, -1), [L, r2(f * 0.94)]];
      const env = [[0, 0, 2], [mid, 1, -2], [L, 0]];
      return {
        layers: [
          { name: "wings", source: { type: "saw", freq }, filter: [{ type: "bp", cutoff: r2(f * 5), q: 1.5 }, { type: "hp", cutoff: 300, q: 0.7 }],
            am: { rate: r2(f / 2), depth: 0.3 }, env, pan: [[0, -0.8 * dir], [L, 0.8 * dir]], gain: 0 },
          { name: "drone", source: { type: "square", freq: freq.map(([t, v]) => [t, r2(v * 2)]), pw: 0.3 }, filter: { type: "lp", cutoff: 2500, q: 1 },
            env, pan: [[0, -0.8 * dir], [L, 0.8 * dir]], gain: r2(-14 + 4 * I) },
        ],
        master: ["reverb room wet=0.08 lowcut=300", "eq lowcut 60", "normalize -3"],
      };
    },
  },

  wing_flap: {
    length: 1.2, group: "game", category: "Creatures",
    describe: "wings flapping: big bird / dragon / bat beats (intensity = bigger wings)",
    build(p, L, I) {
      const T = r3(p.range(0.18, 0.28) * (1 + 0.6 * I)), flaps = [];
      for (let t = 0, i = 0; t < L - 0.05 && i < 16; t += T * p.range(0.9, 1.1), i++) {
        const d = r3(Math.min(L - t, T * 0.8));
        flaps.push({ name: `flap ${i + 1}`, ...(t ? { offset: r3(t) } : {}), length: d, source: { type: "noise", color: "pink" },
          filter: { type: "lp", cutoff: r2(p.range(800, 1400) * (1 - 0.3 * I)), q: 0.9 }, env: [[0, 0, 2], [r3(d * 0.35), 1, -3], [d, 0]], gain: r2(p.range(-3, 0)) });
        flaps.push({ name: `beat ${i + 1}`, ...(t ? { offset: r3(t + d * 0.3) } : { offset: r3(d * 0.3) }), length: r3(d * 0.5), source: { type: "sine", freq: [[0, r2(120 - 50 * I)], [r3(d * 0.5), r2(70 - 30 * I)]] },
          env: hit(r3(d * 0.5), -3, 0.01), gain: r2(-12 + 6 * I) });
      }
      return {
        layers: [...flaps.filter((l) => !l.offset || l.offset < L - 0.01),
          { name: "cloth", source: { type: "noise", color: "white" }, filter: { type: "bp", cutoff: 3000, q: 0.8 }, am: { rate: r2(1 / T), depth: 0.9 }, env: [[0, 1], [L, 0.6]], gain: -20 }],
        master: ["reverb room wet=0.1 lowcut=200", "eq lowcut 40", "normalize -2"], tail: 0.2,
      };
    },
  },

  // ---------- vehicles ----------
  car_engine: {
    length: 4, group: "game", category: "Vehicles",
    describe: "car engine: idle, a rev up and back down (intensity = harder rev)",
    build(p, L, I) {
      const idle = p.range(800, 1000), peak = idle * (2.5 + 3 * I), up = r3(L * p.range(0.3, 0.4)), down = r3(L * p.range(0.6, 0.7));
      const rpm = [[0, idle], [r3(L * 0.15), idle], [up, peak, -1], [down, peak * 0.8, 1], [r3(L * 0.95), idle]];
      const fire = rpm.map(([t, v, k]) => [t, r2(v / 60 * 2), ...(k !== undefined ? [k] : [])]);
      const env = bed(L, 0.1);
      return {
        layers: [
          { name: "pulses", source: { type: "saw", freq: fire }, filter: { type: "lp", cutoff: fire.map(([t, v]) => [t, r2(v * 8)]), q: 1.5 }, env, drive: 0.5, gain: 0 },
          { name: "rumble", source: { type: "noise", color: "brown" }, filter: { type: "lp", cutoff: fire.map(([t, v]) => [t, r2(v * 10)]), q: 0.8 },
            am: { rate: fire, depth: 0.7 }, env, gain: -4 },
          { name: "exhaust", source: { type: "square", freq: fire.map(([t, v]) => [t, r2(v / 2)]), pw: 0.3 }, filter: { type: "lp", cutoff: 300, q: 1 }, env, gain: -6 },
          { name: "intake", source: { type: "noise", color: "pink" }, filter: { type: "bp", cutoff: fire.map(([t, v]) => [t, r2(v * 25)]), q: 2 },
            env: rpm.map(([t, v]) => [t, r2((v - idle * 0.8) / (peak - idle * 0.8))]), gain: r2(-16 + 6 * I) },
        ],
        master: ["distort 0.25 mix=0.4", "eq lowcut 30", "normalize -2"],
      };
    },
  },

  jet_flyby: {
    length: 5, group: "game", category: "Vehicles",
    describe: "jet fly-by: roar building in, screaming overhead, rumbling away",
    build(p, L, I) {
      const pk = r3(L * p.range(0.4, 0.5)), dir = p.chance(0.5) ? 1 : -1, w = r2(p.range(2500, 3500));
      const env = [[0, 0, 3], [pk, 1, -2], [L, 0]];
      return {
        layers: [
          { name: "roar", source: { type: "noise", color: "pink" }, filter: { type: "lp", cutoff: [[0, 600], [pk, r2(5000 + 3000 * I)], [L, 400]], q: 0.8 },
            env, pan: [[0, -0.8 * dir], [pk, 0], [L, 0.8 * dir]], gain: 0 },
          { name: "thunder", source: { type: "noise", color: "brown" }, filter: { type: "lp", cutoff: 300, q: 0.8 }, env: [[0, 0, 2], [r3(pk * 1.1), 1, -1], [L, 0]], gain: -2 },
          { name: "whine", source: { type: "sine", freq: [[0, r2(w * 1.15)], [r3(pk * 0.9), r2(w * 1.08)], [r3(pk * 1.1), r2(w * 0.85)], [L, r2(w * 0.8)]] },
            env, pan: [[0, -0.8 * dir], [pk, 0], [L, 0.8 * dir]], gain: r2(-18 + 4 * I) },
          { name: "crackle", source: { type: "crackle", density: 300, decay: 1.5 }, filter: { type: "bp", cutoff: 2000, q: 0.7 }, env, gain: -14 },
        ],
        master: ["distort 0.15 mix=0.3", "reverb huge wet=0.15 lowcut=200", "eq lowcut 30", "normalize -1"], tail: 1,
      };
    },
  },

  helicopter: {
    length: 5, group: "game", category: "Vehicles",
    describe: "helicopter: thumping rotor blades and turbine whine passing overhead",
    build(p, L, I) {
      const rate = r2(p.range(4.5, 6.5)), pk = r3(L * 0.5), dir = p.chance(0.5) ? 1 : -1;
      const env = [[0, 0.1, 2], [pk, 1, -2], [L, 0]], pan = [[0, -0.7 * dir], [L, 0.7 * dir]];
      return {
        layers: [
          { name: "rotor", source: { type: "noise", color: "brown" }, filter: { type: "lp", cutoff: 400, q: 1 }, am: { rate, depth: 0.95 }, env, pan, gain: 0 },
          { name: "blade slap", source: { type: "noise", color: "pink" }, filter: { type: "bp", cutoff: [[0, 800], [pk, 1500], [L, 700]], q: 1 },
            am: { rate, depth: 1 }, env, pan, gain: r2(-8 + 4 * I) },
          { name: "turbine", source: { type: "sine", freq: [[0, 1650], [pk, 1600], [L, 1500]] }, env, pan, gain: -20 },
          { name: "tail rotor", source: { type: "noise", color: "white" }, filter: { type: "bp", cutoff: 2500, q: 2 }, am: { rate: r2(rate * 4.3), depth: 0.8 }, env, pan, gain: -18 },
        ],
        master: ["reverb hall wet=0.12 lowcut=200", "eq lowcut 30", "normalize -2"], tail: 0.5,
      };
    },
  },
};

module.exports = { PRESETS };
