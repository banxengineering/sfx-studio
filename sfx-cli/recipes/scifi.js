"use strict";
// Sci-fi presets (group "game"): lasers, teleports, machines, alarms. Same contract as recipes/game.js.

const { r2, r3, at, semi, hit, chime, burst, wander, scatter, mono, bed } = require("./helpers");

const PRESETS = {
  laser_blast: {
    length: 0.6, group: "game", category: "Sci-fi",
    describe: "blaster shot (not retro): falling zap, electric bite and a short echo",
    build(p, L, I) {
      const f0 = r2(p.range(1800, 3200)), f1 = r2(p.range(150, 300)), d = r3(at(p.range(0.18, 0.28), L));
      return {
        layers: [
          { name: "zap", source: { type: "saw", freq: [[0, f0, "exp"], [d, f1]] }, filter: { type: "lp", cutoff: [[0, 9000], [d, 1500]], q: 2 },
            env: hit(d, -3, 0.001), gain: 0 },
          { name: "bite", source: { type: "fm", freq: [[0, r2(f0 / 2), "exp"], [d, r2(f1 / 2)]], ratio: r2(p.range(1.4, 3.3)), index: [[0, r2(4 + 4 * I)], [d, 0.5]] },
            env: hit(d, -3, 0.001), gain: -4 },
          { name: "body", source: { type: "sine", freq: [[0, 400, "exp"], [at(0.08, L), 80]] }, env: hit(at(0.1, L), -4), gain: r2(-10 + 4 * I) },
          burst("spark", 0, 0.02, "white", { type: "hp", cutoff: 4000, q: 0.7 }, -10),
        ],
        master: [`delay ${Math.round(p.range(80, 140))} fb=0.3 wet=0.22 tone=4000 pingpong`, "reverb room wet=0.1 lowcut=400", "normalize -2"], tail: 0.5,
      };
    },
  },

  teleport: {
    length: 1.5, group: "game", category: "Sci-fi",
    describe: "teleport / warp-in: shimmering rising sweep that snaps into place",
    build(p, L, I) {
      const end = r3(L * p.range(0.7, 0.8)), f = p.pick([220, 246.94, 261.63, 293.66]);
      const env = [[0, 0, 2.5], [end, 1], [at(end + 0.02, L), 0]];
      return {
        layers: [
          { name: "sweep", source: { type: "fm", freq: [[0, r2(f / 2), "exp"], [end, r2(f * 4)]], ratio: 1.5, index: [[0, 1], [end, r2(4 + 3 * I)]] },
            am: { rate: [[0, 6], [end, 30]], depth: 0.5 }, env, gain: -2 },
          { name: "shimmer", source: { type: "supersaw", freq: [[0, f, "exp"], [end, r2(f * 8)]], voices: 7, detune: 30, spread: 0.9 },
            filter: { type: "hp", cutoff: 1500, q: 0.7 }, env, gain: -10 },
          { name: "air", source: { type: "noise", color: "white" }, filter: { type: "bp", cutoff: [[0, 1000], [end, 9000]], q: 2 }, env, gain: -10 },
          chime("arrive", semi(f, 24), at(L - end, L), { offset: end, ratio: 3.5, index: r2(2 + I), gain: -2 }),
          { name: "thump", offset: end, source: { type: "sine", freq: [[0, 160], [0.06, 60]] }, env: hit(at(0.2, L), -4), gain: r2(-8 + 4 * I) },
        ].filter((l) => !l.offset || l.offset < L - 0.01),
        master: ["chorus 0.3", "reverb hall wet=0.25 lowcut=400", "normalize -1"], tail: 1,
      };
    },
  },

  force_field: {
    length: 3, group: "game", category: "Sci-fi",
    describe: "force field / energy shield: humming power with crackling surface (holds steady)",
    build(p, L, I) {
      const f = p.pick([55, 60, 65.41]), rise = at(Math.min(0.25, L * 0.25), L);
      const env = mono([[0, 0, -2], [rise, 1], [at(L - Math.min(0.2, L * 0.25), L), 1], [L, 0]]);
      return {
        layers: [
          { name: "hum", source: { type: "saw", freq: f }, filter: { type: "lp", cutoff: r2(400 + 400 * I), q: 2 }, env, gain: -2 },
          { name: "hum 2", source: { type: "saw", freq: r2(f * 2.005) }, filter: { type: "lp", cutoff: 900, q: 1 }, am: { rate: r2(p.range(4, 8)), depth: 0.3 }, env, gain: -8 },
          { name: "tone", source: { type: "sine", freq: r2(f * 8) }, am: { rate: r2(p.range(0.5, 1.5)), depth: 0.4 }, env, gain: -14 },
          { name: "surface", source: { type: "crackle", density: r2(40 + 120 * I), decay: 0.8 }, filter: { type: "hp", cutoff: 3000, q: 0.7 }, env, gain: -8 },
          { name: "power up", source: { type: "sine", freq: [[0, 80, "exp"], [rise, r2(f * 8)]] }, env: mono([[0, 0], [0.01, 1], [rise, 0]]), gain: -8 },
        ],
        master: ["chorus 0.4", "reverb room wet=0.12 lowcut=200", "normalize -2"], tail: 0.4,
      };
    },
  },

  computer_beeps: {
    length: 1.2, group: "game", category: "Sci-fi",
    describe: "computer processing: a run of quick data beeps and chirps",
    build(p, L, I) {
      const step = r3(p.range(0.05, 0.08) * (1 - 0.3 * I)), n = Math.max(1, Math.min(30, Math.floor(L / step)));
      const scale = [0, 3, 5, 7, 10, 12, 15, 19, 24], base = p.pick([880, 987.77, 1046.5, 1174.66]);
      return {
        layers: Array.from({ length: n }, (_, i) => {
          const d = r3(step * p.range(0.4, 0.85));
          return { name: `beep ${i + 1}`, ...(i ? { offset: r3(i * step) } : {}), length: d,
            source: { type: p.chance(0.7) ? "square" : "sine", freq: semi(base, p.pick(scale)) },
            filter: { type: "lp", cutoff: 6000, q: 0.7 }, env: [[0, 0], [0.002, 1], [r3(d * 0.8), 1], [d, 0]],
            pan: r2(p.range(-0.3, 0.3)), gain: r2(p.chance(0.2) ? -10 : -4) };
        }),
        master: ["reverb room wet=0.08 lowcut=500", "normalize -6"], tail: 0.2,
      };
    },
  },

  alarm: {
    length: 3, group: "game", category: "Sci-fi",
    describe: "alarm: wailing siren or a two-tone klaxon (seed decides; faster with intensity)",
    build(p, L, I) {
      const f = r2(p.range(500, 750));
      if (p.chance(0.5)) {
        // Siren: pitch sweeps up and down.
        const T = r3(p.range(0.9, 1.4) * (1 - 0.4 * I)), pts = [];
        for (let t = 0; t <= L + T; t += T) pts.push([at(t, L), f, -1], [at(t + T * 0.5, L), r2(f * 1.6), 1]);
        const freq = pts.filter((pt, i) => i === 0 || pt[0] > pts[i - 1][0]);
        const env = bed(L, 0.02, 0.05);
        return {
          layers: [
            { name: "siren", source: { type: "square", freq, pw: 0.5 }, filter: { type: "lp", cutoff: 3000, q: 1 }, env, gain: 0 },
            { name: "siren 2", source: { type: "saw", freq: freq.map(([t, v, k]) => [t, r2(v * 1.005), k]) }, filter: { type: "lp", cutoff: 2500, q: 0.8 }, env, gain: -6 },
          ],
          master: ["reverb hall wet=0.15 lowcut=300", "eq lowcut 60", "normalize -3"], tail: 0.6,
        };
      }
      // Klaxon: two tones alternating, gated.
      const T = r3(p.range(0.35, 0.5) * (1 - 0.4 * I)), a = [[0, 0]], b = [[0, 0]];
      let k = 0;
      for (let t = 0; t + T * 0.8 <= L; t += T, k++) (k % 2 ? b : a).push([r3(t), 0], [r3(t + 0.005), 1], [r3(t + T * 0.8), 1], [r3(t + T * 0.8 + 0.005), 0]);
      if (b.length === 1) b.push([0, 0]);
      if (a.length === 1) a.push([0.005, 1], [at(L - 0.005, L), 1], [L, 0]);
      const tone = (name, fr, env) => ({ name, source: { type: "square", freq: r2(fr), pw: 0.4 }, filter: { type: "lp", cutoff: 2500, q: 1.2 }, env, gain: 0 });
      return {
        layers: [tone("high", f, a), tone("low", f * 0.8, b), { name: "growl", source: { type: "saw", freq: r2(f / 4) }, filter: { type: "lp", cutoff: 800, q: 1 }, env: [[0, 1], [L, 1]], gain: -14 }],
        master: ["distort 0.2 mix=0.3", "reverb hall wet=0.15 lowcut=300", "eq lowcut 60", "normalize -3"], tail: 0.6,
      };
    },
  },

  robot_servo: {
    length: 1, group: "game", category: "Sci-fi",
    describe: "robot / mech servo: motor whine moving up and settling, gears and a clunk",
    build(p, L, I) {
      const f = r2(p.range(180, 320)), up = r3(L * p.range(0.3, 0.45)), end = r3(L * 0.85);
      const freq = [[0, f], [up, r2(f * p.range(1.5, 2.2))], [end, r2(f * p.range(1.1, 1.4))]];
      const env = mono([[0, 0], [at(0.03, end / 3), 1], [r3(end - Math.min(0.03, end / 3)), 0.9], [end, 0]]);
      return {
        layers: [
          { name: "motor", source: { type: "saw", freq }, filter: [{ type: "bp", cutoff: r2(f * 4), q: 3 }, { type: "hp", cutoff: 200, q: 0.7 }], env, gain: 0 },
          { name: "motor hi", source: { type: "square", freq: freq.map(([t, v]) => [t, r2(v * 3)]), pw: 0.3 }, filter: { type: "bp", cutoff: 2500, q: 4 }, env, gain: -12 },
          { name: "gears", source: { type: "crackle", density: freq.map(([t, v]) => [t, r2(v * 0.6)]), decay: 1 }, filter: { type: "bp", cutoff: 3000, q: 1 }, env, gain: r2(-10 + 4 * I) },
          { name: "clunk", offset: end, source: { type: "metallic", freq: r2(p.range(250, 400)) }, filter: { type: "bp", cutoff: 1500, q: 1.5 }, env: hit(at(0.12, L), -6), gain: -6 },
          { name: "thud", offset: end, source: { type: "sine", freq: [[0, 150], [0.04, 80]] }, env: hit(at(0.1, L), -5), gain: -6 },
        ].filter((l) => !l.offset || l.offset < L - 0.01),
        master: ["reverb room wet=0.1 lowcut=300", "eq lowcut 60", "normalize -2"], tail: 0.3,
      };
    },
  },

  energy_charge: {
    length: 2, group: "game", category: "Sci-fi",
    describe: "charging up: rising whine and pulsing energy that tops out with a ping",
    build(p, L, I) {
      const f = r2(p.range(100, 160)), end = r3(L * 0.9);
      const env = [[0, 0, 1.5], [end, 1], [at(end + 0.03, L), 0]];
      return {
        layers: [
          { name: "whine", source: { type: "saw", freq: [[0, f, "exp"], [end, r2(f * 12)]] }, filter: { type: "lp", cutoff: [[0, 800], [end, 8000]], q: 3 },
            am: { rate: [[0, 4], [end, r2(25 + 15 * I)]], depth: 0.6 }, env, gain: -2 },
          { name: "sine", source: { type: "sine", freq: [[0, r2(f * 2), "exp"], [end, r2(f * 16)]] }, env, gain: -6 },
          { name: "energy", source: { type: "crackle", density: [[0, 50], [end, r2(1500 + 2000 * I)]], decay: 0.8 }, filter: { type: "hp", cutoff: 3000, q: 0.7 }, env, gain: -10 },
          { name: "sub", source: { type: "sine", freq: [[0, 40], [end, 80]] }, env, gain: -10 },
          chime("ping", r2(f * 16), at(L - end + 0.3, L), { offset: end, ratio: 3.5, index: 2, gain: -2 }),
        ].filter((l) => !l.offset || l.offset < L - 0.01),
        master: ["reverb hall wet=0.18 lowcut=400", "normalize -1"], tail: 1,
      };
    },
  },

  warp_jump: {
    length: 3, group: "game", category: "Sci-fi",
    describe: "hyperspace jump: engines spooling up, then a huge whoosh and boom away",
    build(p, L, I) {
      const j = r3(L * p.range(0.5, 0.6)), f = r2(p.range(50, 70));
      return {
        layers: [
          { name: "spool", source: { type: "supersaw", freq: [[0, f, "exp"], [j, r2(f * 8)]], voices: 5, detune: 20, spread: 0.6 },
            filter: { type: "lp", cutoff: [[0, 400], [j, 6000]], q: 1.5 }, env: [[0, 0, 2], [j, 1], [at(j + 0.05, L), 0]], gain: -4 },
          { name: "pulse", source: { type: "sine", freq: [[0, r2(f * 2)], [j, r2(f * 6)]] }, am: { rate: [[0, 3], [j, 24]], depth: 0.8 },
            env: [[0, 0, 2], [j, 1], [at(j + 0.03, L), 0]], gain: -6 },
          { name: "whoosh", offset: j, source: { type: "noise", color: "white" }, filter: { type: "bp", cutoff: [[0, 8000], [at(L - j, L), 300]], q: 1.2 },
            env: hit(at(L - j, L), -3, 0.005), pan: [[0, 0], [at(L - j, L), r2(p.range(-0.8, 0.8))]], gain: 0 },
          { name: "boom", offset: j, source: { type: "sine", freq: [[0, 90], [at(0.6, L), 30]] }, env: hit(at(1.2, L), -3, 0.003), drive: r2(0.3 + 0.4 * I), gain: -2 },
          { name: "rumble", offset: j, source: { type: "noise", color: "brown" }, filter: { type: "lp", cutoff: 300, q: 0.8 }, env: hit(at(L - j, L), -2, 0.01), gain: -6 },
        ].filter((l) => !l.offset || l.offset < L - 0.01),
        master: ["reverb huge wet=0.25 lowcut=200", "eq lowcut 25", "normalize -1"], tail: 1.5,
      };
    },
  },

  scanner: {
    length: 2, group: "game", category: "Sci-fi",
    describe: "scanner sweep: a beam humming back and forth with a soft data chirp",
    build(p, L, I) {
      const f = r2(p.range(600, 1000)), T = r3(p.range(0.6, 0.9));
      const sweep = [];
      for (let t = 0, k = 0; t <= L + T; t += T / 2, k++) sweep.push([at(t, L), r2(k % 2 ? f * 1.5 : f)]);
      const freq = sweep.filter((pt, i) => i === 0 || pt[0] > sweep[i - 1][0]);
      const env = bed(L, 0.05, 0.1);
      return {
        layers: [
          { name: "beam", source: { type: "sine", freq }, am: { rate: 30, depth: 0.3 }, env, gain: -2 },
          { name: "beam 2", source: { type: "triangle", freq: freq.map(([t, v]) => [t, r2(v / 2)]) }, filter: { type: "lp", cutoff: 1500, q: 1 }, env, gain: -8 },
          { name: "hiss", source: { type: "noise", color: "white" }, filter: { type: "bp", cutoff: freq.map(([t, v]) => [t, r2(v * 5)]), q: 4 }, env, gain: r2(-16 + 4 * I) },
          ...scatter(p, 2, 0.2, Math.max(0.21, L - 0.3)).filter((t) => t < L - 0.1).map((t, i) => chime(`chirp ${i + 1}`, r2(p.range(1800, 2600)), 0.08, { offset: t, gain: -10 })),
        ],
        master: ["reverb room wet=0.12 lowcut=400", "normalize -3"], tail: 0.3,
      };
    },
  },

  spaceship_hum: {
    length: 5, group: "game", category: "Sci-fi",
    describe: "spaceship interior / engine hum: deep throb, air handling and distant machinery",
    build(p, L, I) {
      const f = p.pick([41.2, 43.65, 46.25, 49]);
      const env = bed(L, 0.5);
      return {
        layers: [
          { name: "throb", source: { type: "saw", freq: f }, filter: { type: "lp", cutoff: r2(150 + 200 * I), q: 1.5 }, am: { rate: r2(p.range(0.3, 0.8)), depth: 0.3 }, env, gain: 0 },
          { name: "sub", source: { type: "sine", freq: r2(f / 2) }, env, gain: -4 },
          { name: "drive", source: { type: "saw", freq: r2(f * 3.01) }, filter: { type: "bp", cutoff: r2(f * 6), q: 3 }, env, gain: -10 },
          { name: "air", source: { type: "noise", color: "pink" }, filter: { type: "bp", cutoff: wander(p, L, 1, 400, 900), q: 0.8 }, env, gain: -14 },
          { name: "whine", source: { type: "sine", freq: r2(p.range(2500, 3500)) }, am: { rate: 0.3, depth: 0.6 }, env, gain: r2(-26 + 6 * I) },
        ],
        master: ["chorus 0.3", "reverb room wet=0.15 lowcut=100", "normalize -3"], tail: 0.3,
      };
    },
  },
};

module.exports = { PRESETS };
