"use strict";
// More foley and movement presets (group "game"). The first set lives in recipes/game.js.

const { r2, r3, at, hit, grit, burst, scatter, mono } = require("./helpers");

const PRESETS = {
  // ---------- movement ----------
  jump: {
    length: 0.35, group: "game", category: "Footsteps & movement",
    describe: "jump take-off (not retro): foot scuff, cloth swish and a little upward lift",
    build(p, L, I) {
      const pk = r3(L * 0.35);
      return {
        layers: [
          burst("push", 0, 0.05, "pink", { type: "bp", cutoff: r2(p.range(500, 900)), q: 1 }, -2),
          grit("scuff", 0, 0.08, r2(2000 + 2000 * I), 1.2, { type: "bp", cutoff: 2500, q: 0.6 }, -10, 0),
          { name: "swish", source: { type: "noise", color: "white" }, filter: { type: "bp", cutoff: [[0, 1000], [pk, r2(p.range(3000, 4500))], [L, 2000]], q: 1.5 },
            env: [[0, 0, 2], [pk, 1, -3], [L, 0]], gain: -6 },
          { name: "lift", source: { type: "sine", freq: [[0, 150], [pk, r2(p.range(300, 450))]] }, env: mono([[0, 0], [0.01, 1, -3], [pk, 0]]), gain: r2(-14 + 4 * I) },
        ],
        master: ["eq lowcut 80", "normalize -3"],
      };
    },
  },

  land: {
    length: 0.45, group: "game", category: "Footsteps & movement",
    describe: "landing on the feet after a jump: two-foot thump, scuff and cloth",
    build(p, L, I) {
      const f = r2(p.range(65, 90)), g = r3(at(p.range(0.015, 0.03), L));
      return {
        layers: [
          { name: "thump", source: { type: "sine", freq: [[0, r2(f * 1.6)], [0.04, f]] }, env: hit(at(0.18, L), -4), drive: r2(0.2 + 0.3 * I), gain: 0 },
          burst("foot 1", 0, 0.06, "pink", { type: "lp", cutoff: r2(1200 + 800 * I), q: 0.8 }, -3),
          burst("foot 2", g, 0.06, "pink", { type: "lp", cutoff: r2(1400 + 800 * I), q: 0.8 }, -5),
          grit("grit", 0, 0.12, 3000, 1.5, { type: "bp", cutoff: 2200, q: 0.6 }, -12, 0),
          { name: "cloth", source: { type: "noise", color: "white" }, filter: { type: "bp", cutoff: 3000, q: 0.8 }, env: [[0, 0], [0.01, 1, -3], [at(0.15, L), 0]], gain: -16 },
        ],
        master: ["reverb room wet=0.06 lowcut=200", "eq lowcut 35", "normalize -2"], tail: 0.2,
      };
    },
  },

  // ---------- foley ----------
  door_slam: {
    length: 1.2, group: "game", category: "Foley",
    describe: "heavy door slamming shut: big wooden boom, latch rattle, room ring",
    build(p, L, I) {
      const f = r2(p.range(70, 100));
      return {
        layers: [
          { name: "boom", source: { type: "sine", freq: [[0, r2(f * 1.8)], [0.05, f]] }, env: hit(at(0.35, L), -4), drive: r2(0.3 + 0.4 * I), gain: 0 },
          burst("slam", 0, at(0.12, L), "pink", { type: "lp", cutoff: r2(1500 + 1000 * I), q: 0.8 }, -2, { k: -5 }),
          { name: "panel", source: { type: "triangle", freq: r2(p.range(180, 260)) }, env: hit(at(0.2, L), -5), gain: -8 },
          { name: "latch", offset: r3(at(0.01, L)), source: { type: "metallic", freq: r2(p.range(500, 800)) }, filter: { type: "hp", cutoff: 2500, q: 0.7 }, env: hit(at(0.1, L), -6), gain: -10 },
          { name: "rattle", offset: r3(at(0.03, L)), source: { type: "metallic", freq: r2(p.range(300, 450)) }, filter: { type: "bp", cutoff: 3000, q: 2 },
            am: { rate: r2(p.range(25, 40)), depth: 0.8 }, env: hit(at(0.25, L), -3), gain: -16 },
        ],
        master: ["reverb room wet=0.2 size=0.7 lowcut=150", "eq lowcut 35", "normalize -1"], tail: 0.6,
      };
    },
  },

  chest_open: {
    length: 1.3, group: "game", category: "Foley",
    describe: "treasure chest opening: latch clack, creaking lid, heavy lid thud at the end",
    build(p, L, I) {
      const c0 = r3(at(0.08, L)), c1 = r3(at(L * p.range(0.6, 0.75), L)), f = p.range(250, 380);
      return {
        layers: [
          { name: "latch", source: { type: "metallic", freq: r2(p.range(500, 750)) }, filter: { type: "hp", cutoff: 2000, q: 0.7 }, env: hit(at(0.08, L), -6), gain: -4 },
          burst("clack", 0, 0.02, "white", { type: "bp", cutoff: 2500, q: 1.5 }, -6),
          ...(c1 > c0 + 0.02 ? [{ name: "creak", offset: c0, length: r3(c1 - c0), source: { type: "saw", freq: [[0, r2(f)], [r3((c1 - c0) * 0.5), r2(f * 1.3)], [r3(c1 - c0), r2(f * 0.9)]] },
            filter: { type: "bp", cutoff: r2(p.range(1000, 1500)), q: 5 }, am: { rate: [[0, 25], [r3(c1 - c0), 45]], depth: 0.85 },
            env: [[0, 0], [r3((c1 - c0) * 0.2), 1], [r3((c1 - c0) * 0.8), 0.8], [r3(c1 - c0), 0]], gain: r2(-6 + 4 * I) }] : []),
          ...(c1 < L - 0.02 ? [{ name: "lid", offset: c1, source: { type: "sine", freq: [[0, 160], [0.04, 95]] }, env: hit(at(0.25, L - c1), -4), drive: 0.3, gain: 0 },
            burst("lid knock", c1, 0.05, "pink", { type: "bp", cutoff: 700, q: 1.2 }, -4)] : []),
        ],
        master: ["reverb room wet=0.14 lowcut=200", "eq lowcut 50", "normalize -2"], tail: 0.4,
      };
    },
  },

  lever: {
    length: 0.8, group: "game", category: "Foley",
    describe: "pulling a heavy lever: ratchet clicks, then a solid metal clunk",
    build(p, L, I) {
      const end = r3(L * p.range(0.55, 0.7)), n = p.int(4, 7);
      const clicks = Array.from({ length: n }, (_, i) => ({ name: `ratchet ${i + 1}`, ...(i ? { offset: r3(end * i / n) } : {}), length: 0.05,
        source: { type: "metallic", freq: r2(p.range(600, 900)) }, filter: { type: "hp", cutoff: 3000, q: 0.7 }, env: hit(0.04, -7), gain: r2(-12 + i * 0.8) }));
      return {
        layers: [
          ...clicks,
          burst("grind", 0, end, "white", { type: "bp", cutoff: 2500, q: 2 }, -22, { k: 0, a: 0.02 }),
          { name: "clunk", offset: end, source: { type: "metallic", freq: r2(p.range(200, 320)) }, filter: { type: "bp", cutoff: 1500, q: 1.2 }, env: hit(at(0.3, L), -5), gain: 0 },
          { name: "thud", offset: end, source: { type: "sine", freq: [[0, 140], [0.04, 70]] }, env: hit(at(0.15, L), -4), drive: r2(0.2 + 0.4 * I), gain: -2 },
        ].filter((l) => !l.offset || l.offset < L - 0.01),
        master: ["reverb room wet=0.15 lowcut=200", "eq lowcut 50", "normalize -2"], tail: 0.4,
      };
    },
  },

  button_press: {
    length: 0.25, group: "game", category: "Foley",
    describe: "physical button / switch: plastic click down and a lighter click up",
    build(p, L, I) {
      const f = r2(p.range(1800, 3000)), up = r3(at(p.range(0.08, 0.14), L));
      const click = (name, off, fr, g) => ({ name, ...(off ? { offset: off } : {}), length: 0.04, source: { type: "noise", color: "white", stereo: false },
        filter: { type: "bp", cutoff: fr, q: 2.5 }, env: hit(0.025, -7, 0.0003), gain: g });
      return {
        layers: [
          click("down", 0, f, 0),
          { name: "body", source: { type: "triangle", freq: r2(p.range(400, 650)) }, env: hit(at(0.04, L), -6), gain: r2(-10 + 4 * I) },
          ...(up < L - 0.01 ? [click("up", up, r2(f * 1.3), -6)] : []),
        ],
        master: ["reverb room wet=0.05 lowcut=500", "eq lowcut 150", "normalize -3"],
      };
    },
  },

  crate_break: {
    length: 1.2, group: "game", category: "Foley",
    describe: "wooden crate / barrel smashed: crack, splintering and boards clattering down",
    build(p, L, I) {
      const boards = Array.from({ length: p.int(3, 5) }, (_, i) => {
        const off = at(p.range(0.12, 0.6), L), f = r2(p.range(200, 450));
        return { name: `board ${i + 1}`, offset: off, length: 0.2, source: { type: "triangle", freq: [[0, r2(f * 1.2)], [0.02, f]] },
          env: hit(0.15, -5), pan: r2(p.range(-0.6, 0.6)), gain: r2(p.range(-12, -6)) };
      }).filter((b) => b.offset < L - 0.01);
      return {
        layers: [
          burst("crack", 0, 0.04, "white", { type: "bp", cutoff: r2(p.range(1800, 2800)), q: 1 }, r2(-2 + 3 * I)),
          { name: "thunk", source: { type: "sine", freq: [[0, 220], [0.04, 120]] }, env: hit(at(0.2, L), -4), drive: r2(0.3 + 0.3 * I), gain: 0 },
          burst("body", 0, at(0.1, L), "pink", { type: "bp", cutoff: 700, q: 1.2 }, -4),
          { name: "splinters", source: { type: "crackle", density: [[0, r2(5000 + 3000 * I)], [at(0.4, L), 150]], decay: 2 },
            filter: { type: "bp", cutoff: r2(p.range(2500, 4000)), q: 0.6 }, env: hit(at(0.5, L), -3, 0.002), gain: -5 },
          ...boards,
        ],
        master: ["reverb room wet=0.12 lowcut=200", "eq lowcut 50", "normalize -1"], tail: 0.4,
      };
    },
  },

  rock_break: {
    length: 1.5, group: "game", category: "Foley",
    describe: "rock / boulder breaking: stony crack, heavy thud, rubble and pebbles settling",
    build(p, L, I) {
      return {
        layers: [
          burst("crack", 0, 0.05, "white", { type: "bp", cutoff: r2(p.range(1200, 2000)), q: 0.8 }, r2(-2 + 3 * I)),
          { name: "thud", source: { type: "sine", freq: [[0, 140], [0.06, 55]] }, env: hit(at(0.4, L), -4), drive: r2(0.3 + 0.4 * I), gain: 0 },
          burst("body", 0, at(0.2, L), "brown", { type: "lp", cutoff: 900, q: 0.8 }, -2, { k: -4 }),
          { name: "rubble", source: { type: "crackle", density: [[0, r2(4000 + 3000 * I)], [at(0.6, L), 200]], decay: 4 },
            filter: { type: "bp", cutoff: r2(p.range(1200, 2000)), q: 0.6 }, env: hit(at(0.8, L), -2, 0.003), gain: -4 },
          ...(L > 0.4 ? [{ name: "pebbles", offset: at(0.3, L), source: { type: "crackle", density: [[0, 60], [at(L - 0.3, L), 5]], decay: 6 },
            filter: { type: "bp", cutoff: 2500, q: 1 }, env: hit(at(L - 0.3, L), -2, 0.01), gain: -8 }] : []),
        ],
        master: ["distort 0.15 mix=0.3", "reverb room wet=0.15 lowcut=150", "eq lowcut 30", "normalize -1"], tail: 0.4,
      };
    },
  },

  mining_hit: {
    length: 0.7, group: "game", category: "Foley",
    describe: "pickaxe striking stone: metal-on-rock clink, chips flying",
    build(p, L, I) {
      const f = r2(p.range(1800, 2800));
      return {
        layers: [
          burst("strike", 0, 0.02, "white", { type: "hp", cutoff: 2000, q: 0.7 }, 0, { k: -7 }),
          { name: "clink", source: { type: "metallic", freq: r2(p.range(400, 650)) }, filter: { type: "hp", cutoff: 2500, q: 0.7 }, env: hit(at(0.25, L), -6), gain: -4 },
          { name: "ring", source: { type: "sine", freq: f }, env: hit(at(0.35, L), -4), gain: -12 },
          { name: "stone", source: { type: "sine", freq: [[0, 300], [0.02, 180]] }, env: hit(at(0.08, L), -5), gain: r2(-8 + 4 * I) },
          grit("chips", 0, at(0.3, L), r2(3000 + 3000 * I), 3, { type: "bp", cutoff: 3000, q: 0.6 }, -6, 0),
        ],
        master: ["reverb room wet=0.14 lowcut=300", "eq lowcut 80", "normalize -2"], tail: 0.3,
      };
    },
  },

  dig: {
    length: 0.6, group: "game", category: "Foley",
    describe: "shovel digging into dirt: scrape, crunch and a dump of soil",
    build(p, L, I) {
      const s = r3(at(p.range(0.12, 0.2), L));
      return {
        layers: [
          { name: "scrape", source: { type: "noise", color: "white" }, filter: { type: "bp", cutoff: [[0, 2500], [s, 1500]], q: 2 },
            env: [[0, 0], [0.01, 1], [s, 0.6, -2], [at(s + 0.03, L), 0]], gain: -6 },
          { name: "blade", source: { type: "metallic", freq: r2(p.range(300, 450)) }, filter: { type: "bp", cutoff: 2500, q: 2 }, env: hit(at(s, L), -3), gain: -16 },
          grit("crunch", 0, at(s + 0.05, L), r2(5000 + 3000 * I), 1.5, [{ type: "lp", cutoff: 4000, q: 0.7 }, { type: "hp", cutoff: 500, q: 0.7 }], -2, 0),
          { name: "thud", source: { type: "sine", freq: [[0, 120], [0.04, 70]] }, env: hit(at(0.12, L), -4), gain: -8 },
          ...(s < L - 0.05 ? [grit("soil", s, at(L - s, L), 1500, 2, { type: "bp", cutoff: 1500, q: 0.6 }, -8, r2(p.range(-0.3, 0.3)), 0.01)] : []),
        ],
        master: ["reverb room wet=0.05 lowcut=200", "eq lowcut 50", "normalize -2"],
      };
    },
  },

  bounce: {
    length: 1.2, group: "game", category: "Foley",
    describe: "rubber ball bouncing: springy thumps getting quicker and softer",
    build(p, L, I) {
      const f = r2(p.range(140, 220)), g0 = p.range(0.25, 0.4), k = p.range(0.6, 0.72);
      const hits = [];
      for (let t = 0, gap = g0, i = 0; (i === 0 || t < L - 0.02) && i < 12; t += gap, gap *= k, i++) {
        hits.push({ name: `bounce ${i + 1}`, ...(t ? { offset: r3(t) } : {}), length: 0.15,
          source: { type: "sine", freq: [[0, r2(f * 1.6)], [0.02, f], [0.12, r2(f * 0.9)]] }, env: hit(0.12, -4), gain: r2(-i * (2.5 - I)) });
        hits.push(burst(`slap ${i + 1}`, r3(t), 0.012, "pink", { type: "bp", cutoff: 1500, q: 1 }, r2(-10 - i * 2), { length: 0.02 }));
        if (gap < 0.02) break;
      }
      return { layers: hits.filter((h) => !h.offset || h.offset < L - 0.01), master: ["reverb room wet=0.08 lowcut=200", "eq lowcut 60", "normalize -2"], tail: 0.2 };
    },
  },

  bubble_pop: {
    length: 0.15, group: "game", category: "Foley",
    describe: "bubble pop: quick wet bloop with a tiny snap",
    build(p, L, I) {
      const f = r2(p.range(400, 900)), d = r3(at(p.range(0.04, 0.07), L));
      return {
        layers: [
          { name: "bloop", source: { type: "sine", freq: [[0, f], [d, r2(f * p.range(2, 3))]] }, env: [[0, 0], [0.003, 1, -2], [d, 0]], gain: 0 },
          burst("snap", 0, 0.006, "white", { type: "hp", cutoff: 4000, q: 0.7 }, r2(-14 + 6 * I)),
        ],
        master: ["reverb room wet=0.06 lowcut=400", "normalize -3"],
      };
    },
  },

  page_turn: {
    length: 0.5, group: "game", category: "Foley",
    describe: "book page turning / paper rustle: crisp papery swish",
    build(p, L, I) {
      const pk = r3(L * p.range(0.3, 0.5));
      const env = [[0, 0, 2], [pk, 1, -2], [L, 0]];
      return {
        layers: [
          { name: "swish", source: { type: "noise", color: "white" }, filter: { type: "bp", cutoff: [[0, 2000], [pk, r2(p.range(4000, 6000))], [L, 3000]], q: 1 }, env, gain: -4 },
          { name: "crinkle", source: { type: "crackle", density: [[0, 500], [pk, r2(3000 + 3000 * I)], [L, 300]], decay: 0.8 }, filter: { type: "hp", cutoff: 2500, q: 0.7 }, env, gain: -4 },
          { name: "flap", offset: at(L * 0.85, L), source: { type: "noise", color: "pink", stereo: false }, filter: { type: "bp", cutoff: 1200, q: 1 }, env: hit(0.04, -5), gain: -12 },
        ].filter((l) => !l.offset || l.offset < L - 0.01),
        master: ["reverb room wet=0.05 lowcut=500", "eq lowcut 300", "normalize -4"],
      };
    },
  },

  eat_crunch: {
    length: 0.5, group: "game", category: "Foley",
    describe: "eating: crunchy bite into an apple / chips, then chewing crunches",
    build(p, L, I) {
      const chews = scatter(p, p.int(1, 3), 0.15, Math.max(0.16, L - 0.1)).filter((t) => t < L - 0.05);
      return {
        layers: [
          grit("bite", 0, at(0.12, L), r2(6000 + 4000 * I), 1.2, [{ type: "lp", cutoff: 6000, q: 0.7 }, { type: "hp", cutoff: 700, q: 0.7 }], 0, 0, 0.003),
          burst("snap", 0, 0.03, "white", { type: "bp", cutoff: 3000, q: 1 }, -6),
          ...chews.map((t, i) => grit(`chew ${i + 1}`, t, 0.08, 3000, 1.2, [{ type: "lp", cutoff: 4000, q: 0.7 }, { type: "hp", cutoff: 600, q: 0.7 }], -8, 0, 0.01)),
        ],
        master: ["eq lowcut 150", "normalize -3"],
      };
    },
  },
};

module.exports = { PRESETS };
