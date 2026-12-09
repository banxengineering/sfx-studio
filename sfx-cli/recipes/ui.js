"use strict";
// More menu / UI and reward presets (group "game"). The first set lives in recipes/game.js.

const { r2, r3, at, semi, hit, chime, burst, mono } = require("./helpers");

const PRESETS = {
  // ---------- menu / UI ----------
  ui_toggle: {
    length: 0.12, group: "game", category: "UI & menus",
    describe: "switch toggle: two-part click, rising (on) or falling (off), seed decides",
    build(p, L, I) {
      const on = p.chance(0.5), f = r2(p.range(1200, 1800)), g = r3(at(p.range(0.025, 0.04), L));
      const tick = (name, off, fr, gain) => ({ name, ...(off ? { offset: off } : {}), length: 0.04,
        source: { type: "sine", freq: [[0, r2(fr * 1.2)], [0.008, r2(fr)]] }, env: hit(0.03, -7, 0.0005), gain });
      return {
        layers: [
          tick("click 1", 0, on ? f : f * 1.5, -2),
          ...(g < L - 0.005 ? [tick("click 2", g, on ? f * 1.5 : f, 0)] : []),
          burst("snap", 0, 0.006, "white", { type: "hp", cutoff: 5000, q: 0.7 }, r2(-12 + 4 * I), { length: 0.01 }),
        ],
        master: ["eq lowcut 300", "normalize -4"],
      };
    },
  },

  ui_slider: {
    length: 0.05, group: "game", category: "UI & menus",
    describe: "slider / scroll tick: tiny detent click (use several seeds for a run)",
    build(p, L, I) {
      const f = r2(p.range(2500, 4500));
      return {
        layers: [
          { name: "tick", source: { type: "sine", freq: f }, env: hit(at(0.02, L), -7, 0.0003), gain: 0 },
          burst("grain", 0, 0.004, "white", { type: "bp", cutoff: r2(f * 1.5), q: 1.5 }, r2(-10 + 4 * I)),
        ],
        master: ["eq lowcut 500", "normalize -9"],
      };
    },
  },

  ui_typing: {
    length: 1.2, group: "game", category: "UI & menus",
    describe: "dialogue text blips: a voice-like chatter of letters appearing (RPG style)",
    build(p, L, I) {
      const f = p.range(300, 700), step = r3(p.range(0.045, 0.065) * (1 - 0.3 * I)), n = Math.max(1, Math.min(40, Math.floor(L / step)));
      const scale = [0, 2, 3, 5, 7];
      return {
        layers: Array.from({ length: n }, (_, i) => {
          const pause = p.chance(0.12), d = r3(step * 0.7);
          return { name: `letter ${i + 1}`, ...(i ? { offset: r3(i * step) } : {}), length: d,
            source: { type: "square", freq: semi(f, p.pick(scale)), pw: 0.3 }, filter: { type: "lp", cutoff: 2500, q: 0.8 },
            env: [[0, 0], [0.003, 1], [d, 0, -2]], gain: pause ? -40 : r2(p.range(-3, 0)) };
        }),
        master: ["eq lowcut 150", "normalize -6"],
      };
    },
  },

  ui_purchase: {
    length: 0.9, group: "game", category: "UI & menus",
    describe: "shop purchase: drawer clunk, coins and a bright register bell",
    build(p, L, I) {
      const f = p.pick([1318.51, 1396.91, 1567.98]);
      const coins = Array.from({ length: 3 + Math.round(2 * I) }, (_, i) => {
        const off = at(0.04 + i * p.range(0.03, 0.06), L);
        return { name: `coin ${i + 1}`, offset: off, length: 0.15, source: { type: "metallic", freq: r2(p.range(600, 900)) },
          filter: { type: "hp", cutoff: 4000, q: 0.7 }, env: hit(0.12, -6), pan: r2(p.range(-0.4, 0.4)), gain: r2(p.range(-10, -5)) };
      }).filter((c) => c.offset < L - 0.01);
      const b = at(0.12, L);
      return {
        layers: [
          { name: "clunk", source: { type: "sine", freq: [[0, 200], [0.03, 120]] }, env: hit(at(0.1, L), -5), gain: -6 },
          burst("drawer", 0, 0.05, "pink", { type: "bp", cutoff: 1200, q: 1 }, -8),
          ...coins,
          ...(b < L - 0.02 ? [chime("bell", f, at(L - b, L), { offset: b, ratio: 3.5, index: r2(2 + I), gain: 0 }),
            chime("bell 2", semi(f, 7), at(L - b, L), { offset: b, ratio: 3.5, index: 1.5, gain: -6 })] : []),
        ],
        master: ["reverb room wet=0.12 lowcut=600", "normalize -3"], tail: 0.4,
      };
    },
  },

  ui_open: {
    length: 0.4, group: "game", category: "UI & menus",
    describe: "menu / inventory open: soft upward swish with a little chime",
    build(p, L, I) {
      const f = p.pick([783.99, 880, 987.77]), pk = r3(L * 0.5);
      return {
        layers: [
          { name: "swish", source: { type: "noise", color: "white" }, filter: { type: "bp", cutoff: [[0, 800], [pk, r2(p.range(4000, 6000))], [L, 3000]], q: 1.5 },
            env: [[0, 0, 2], [pk, 1, -3], [L, 0]], gain: -4 },
          { name: "lift", source: { type: "sine", freq: [[0, r2(f / 2)], [pk, f]] }, env: [[0, 0, 1], [pk, 1, -3], [L, 0]], gain: -8 },
          chime("chime", semi(f, 12), at(L - pk, L), { offset: pk, ratio: 2, index: r2(1 + I), gain: -4 }),
        ],
        master: ["reverb room wet=0.12 lowcut=500", "normalize -4"], tail: 0.3,
      };
    },
  },

  ui_countdown: {
    length: 3.6, group: "game", category: "UI & menus",
    describe: "race countdown: three short beeps and a long higher GO beep",
    build(p, L, I) {
      const f = p.pick([440, 523.25, 587.33]), T = r3(Math.min(L / 3.6, 1)), d = r3(T * 0.25);
      const beep = (name, off, fr, len, g) => ({ name, ...(off ? { offset: off } : {}), length: len,
        source: { type: "square", freq: r2(fr), pw: 0.5 }, filter: { type: "lp", cutoff: r2(2500 + 2000 * I), q: 0.8 },
        env: mono([[0, 0], [r3(Math.min(0.004, len * 0.2)), 1], [r3(len * 0.85), 1], [len, 0]]), gain: g });
      return {
        layers: [
          beep("3", 0, f, d, -2), beep("2", T, f, d, -2), beep("1", r3(2 * T), f, d, -2),
          beep("go", r3(3 * T), f * 2, r3(Math.max(0.01, Math.min(T * 0.6, L - 3 * T))), 0),
        ].filter((l) => !l.offset || l.offset < L - 0.01),
        master: ["reverb room wet=0.1 lowcut=400", "normalize -3"], tail: 0.3,
      };
    },
  },

  // ---------- rewards / feedback ----------
  powerup: {
    length: 1, group: "game", category: "Rewards",
    describe: "power-up (not retro): rising sweep, sparkling arpeggio and a glowing chord",
    build(p, L, I) {
      const f = p.pick([261.63, 293.66, 329.63]), end = r3(L * 0.5), step = r3(end / 5);
      return {
        layers: [
          { name: "sweep", source: { type: "supersaw", freq: [[0, r2(f / 2), "exp"], [end, r2(f * 2)]], voices: 5, detune: 15, spread: 0.6 },
            filter: { type: "lp", cutoff: [[0, 600], [end, 6000]], q: 1.5 }, env: [[0, 0, 1.5], [end, 1, -2], [L, 0]], gain: -4 },
          ...[0, 4, 7, 12, 16].map((s, i) => chime(`note ${i + 1}`, semi(f * 2, s), at(L - i * step, L), { offset: i * step, ratio: 2, index: r2(1.5 + I), gain: -4, pan: (i - 2) * 0.2 })),
          { name: "glow", offset: end, source: { type: "fm", freq: f * 2, ratio: 3.5, index: [[0, 2], [at(L - end, L), 0.2]] }, env: [[0, 0], [0.01, 1, -2], [at(L - end, L), 0]], gain: -6 },
          { name: "sparkle", source: { type: "crackle", density: r2(100 + 200 * I), decay: 5 }, filter: { type: "hp", cutoff: 7000, q: 0.7 }, env: [[0, 0, 2], [end, 1, -2], [L, 0]], gain: -12 },
        ].filter((l) => !l.offset || l.offset < L - 0.01),
        master: ["chorus 0.3", "reverb hall wet=0.2 lowcut=400", "normalize -2"], tail: 0.8,
      };
    },
  },

  heal: {
    length: 1.5, group: "game", category: "Rewards",
    describe: "healing / restore health: warm rising chord with soft twinkles",
    build(p, L, I) {
      const f = p.pick([261.63, 293.66, 349.23]), pk = r3(L * 0.45);
      const env = [[0, 0, 1.5], [pk, 1, -2], [L, 0]];
      return {
        layers: [
          ...[0, 4, 7, 11].map((s, i) => ({ name: `pad ${i + 1}`, source: { type: "triangle", freq: [[0, semi(f, s - 12)], [pk, semi(f, s)]] },
            filter: { type: "lp", cutoff: 2500, q: 0.7 }, env, pan: r2((i - 1.5) * 0.3), gain: -4 })),
          ...[0, 1, 2, 3].map((i) => chime(`twinkle ${i + 1}`, semi(f * 4, p.pick([0, 4, 7, 12])), at(0.5, L), { offset: at(pk * 0.3 + i * p.range(0.08, 0.15), L), ratio: 3.5, index: 1.5, gain: -10, pan: r2(p.range(-0.6, 0.6)) }))
            .filter((l) => !l.offset || l.offset < L - 0.05),
          { name: "air", source: { type: "noise", color: "white" }, filter: { type: "bp", cutoff: [[0, 2000], [pk, 8000]], q: 1 }, env, gain: r2(-20 + 4 * I) },
        ],
        master: ["chorus 0.4", "reverb hall wet=0.3 lowcut=300", "normalize -2"], tail: 1,
      };
    },
  },

  achievement: {
    length: 2, group: "game", category: "Rewards",
    describe: "achievement unlocked: bold two-chord fanfare with bells and a shimmer",
    build(p, L, I) {
      const f = p.pick([261.63, 293.66, 329.63]), t2 = r3(Math.min(L * 0.5, p.range(0.18, 0.25)));
      const chord = (pre, off, root, dur, g) => [0, 4, 7, 12].map((s, i) => ({ name: `${pre} ${i + 1}`, ...(off ? { offset: off } : {}), length: dur,
        source: { type: "supersaw", freq: semi(root, s), voices: 5, detune: 12, spread: 0.7 }, filter: { type: "lp", cutoff: [[0, r2(3000 + 3000 * I)], [dur, 1500]], q: 0.8 },
        env: [[0, 0], [0.008, 1, -2], [dur, 0]], pan: r2((i - 1.5) * 0.3), gain: r2(g - i) }));
      return {
        layers: [
          ...chord("chord a", 0, semi(f, -5), r3(t2 + 0.05), -4),
          ...(t2 < L - 0.05 ? [...chord("chord b", t2, f, at(L - t2, L), -2),
            ...[0, 7, 12].map((s, i) => chime(`bell ${i + 1}`, semi(f * 2, s), at(L - t2, L), { offset: t2, ratio: 3.5, index: 2, gain: -6, pan: (i - 1) * 0.4 })),
            { name: "boom", offset: t2, source: { type: "sine", freq: [[0, 100], [0.2, 55]] }, env: hit(at(0.6, L), -3), gain: r2(-10 + 4 * I) }] : []),
          { name: "shimmer", source: { type: "noise", color: "white" }, filter: { type: "hp", cutoff: 8000, q: 0.7 }, am: { rate: 14, depth: 0.6 },
            env: [[0, 0], [at(t2, L), 1, -2], [L, 0]], gain: -18 },
        ],
        master: ["chorus 0.25", "reverb hall wet=0.25 lowcut=300", "normalize -1"], tail: 1.2,
      };
    },
  },

  checkpoint: {
    length: 1, group: "game", category: "Rewards",
    describe: "checkpoint / save point reached: airy whoosh and two clear bells",
    build(p, L, I) {
      const f = p.pick([659.25, 698.46, 783.99]), s = r3(Math.min(L * 0.4, 0.12));
      return {
        layers: [
          { name: "whoosh", source: { type: "noise", color: "white" }, filter: { type: "bp", cutoff: [[0, 1500], [s, 6000], [L, 3000]], q: 1.5 },
            env: [[0, 0, 2], [s, 1, -3], [at(s + 0.3, L), 0]], gain: -10 },
          chime("bell 1", f, at(L, L), { ratio: 2, index: r2(1 + I) }),
          chime("bell 2", semi(f, 7), at(L - s, L), { offset: s, ratio: 2, index: r2(1 + I) }),
          chime("halo", semi(f, 19), at(L - s, L), { offset: s, ratio: 3.5, index: 1, gain: -12 }),
        ],
        master: ["reverb hall wet=0.22 lowcut=500", "normalize -2"], tail: 0.8,
      };
    },
  },

  key_pickup: {
    length: 0.6, group: "game", category: "Rewards",
    describe: "key / small metal item pickup: jingle of keys and a soft chime",
    build(p, L, I) {
      const jingles = Array.from({ length: 4 + Math.round(2 * I) }, (_, i) => {
        const off = at(i * p.range(0.02, 0.05), L);
        return { name: `jingle ${i + 1}`, ...(off ? { offset: off } : {}), length: 0.25, source: { type: "metallic", freq: r2(p.range(700, 1200)) },
          filter: { type: "hp", cutoff: 5000, q: 0.7 }, env: hit(0.2, -6), pan: r2(p.range(-0.4, 0.4)), gain: r2(p.range(-10, -4)) };
      }).filter((j) => !j.offset || j.offset < L - 0.01);
      return {
        layers: [...jingles, chime("chime", p.pick([1046.5, 1174.66, 1318.51]), at(L - 0.05, L), { offset: at(0.05, L), ratio: 3.5, index: 1.2, gain: -6 })],
        master: ["reverb room wet=0.12 lowcut=800", "normalize -3"], tail: 0.3,
      };
    },
  },

  game_over: {
    length: 2.2, group: "game", category: "Rewards",
    describe: "game over / defeat: slow falling minor notes into a low, sad chord",
    build(p, L, I) {
      const f = p.pick([392, 440, 493.88]), step = r3(Math.min(L / 5, p.range(0.28, 0.36)));
      const notes = [0, -2, -3, -7];
      return {
        layers: [
          ...notes.map((s, i) => ({ name: `note ${i + 1}`, ...(i ? { offset: r3(i * step) } : {}), length: at(i === 3 ? L - 3 * step : step * 1.3, L),
            source: { type: "triangle", freq: semi(f, s) }, filter: { type: "lp", cutoff: 2000, q: 0.7 },
            env: mono([[0, 0], [0.01, 1, -2], [at(i === 3 ? L - 3 * step : step * 1.3, L), 0]]), gain: -2 })).filter((l) => !l.offset || l.offset < L - 0.01),
          ...(3 * step < L - 0.05 ? [0, 3, 7].map((s, i) => ({ name: `chord ${i + 1}`, offset: r3(3 * step), source: { type: "saw", freq: [[0, semi(f / 2, s - 7)], [at(L - 3 * step, L), semi(f / 2, s - 7.5)]] },
            filter: { type: "lp", cutoff: [[0, r2(1200 + 800 * I)], [at(L - 3 * step, L), 300]], q: 0.8 }, env: [[0, 0], [0.02, 1, -2], [at(L - 3 * step, L), 0]], pan: (i - 1) * 0.4, gain: -8 })) : []),
        ],
        master: ["chorus 0.3", "reverb hall wet=0.25 lowcut=200", "normalize -2"], tail: 1,
      };
    },
  },
};

module.exports = { PRESETS };
