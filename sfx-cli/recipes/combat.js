"use strict";
// Combat and magic presets (group "game"). Same contract as recipes/game.js.

const { r2, r3, at, semi, hit, chime, burst, mono } = require("./helpers");

const PRESETS = {
  // ---------- combat ----------
  sword_clash: {
    length: 1.2, group: "game", category: "Combat",
    describe: "blades clashing: hard metal strike with a bright, beating ring",
    build(p, L, I) {
      const f = r2(p.range(1400, 2200)), m = r2(p.range(350, 550));
      return {
        layers: [
          burst("strike", 0, 0.03, "white", { type: "hp", cutoff: 2500, q: 0.7 }, r2(-2 + 3 * I)),
          { name: "clang", source: { type: "metallic", freq: m }, filter: { type: "hp", cutoff: 1500, q: 0.7 }, env: hit(at(0.35, L), -5), gain: -4 },
          { name: "ring", source: { type: "sine", freq: f }, am: { rate: r2(p.range(5, 9)), depth: 0.35 }, env: hit(at(L, L), -3, 0.002), gain: -4 },
          { name: "ring 2", source: { type: "sine", freq: r2(f * p.range(1.47, 1.53)) }, am: { rate: r2(p.range(7, 11)), depth: 0.4 }, env: hit(at(L * 0.7, L), -3, 0.002), gain: -9 },
          { name: "ring 3", source: { type: "sine", freq: r2(f * 2.76) }, env: hit(at(L * 0.4, L), -4, 0.002), gain: -14 },
          { name: "grind", source: { type: "noise", color: "white" }, filter: { type: "bp", cutoff: r2(p.range(4000, 6000)), q: 3 },
            env: hit(at(0.12, L), -3, 0.002), gain: r2(-16 + 6 * I) },
        ],
        master: ["reverb plate wet=0.16 lowcut=800", "eq lowcut 200", "normalize -2"], tail: 0.6,
      };
    },
  },

  shield_block: {
    length: 0.7, group: "game", category: "Combat",
    describe: "hit blocked by a shield: heavy wooden/metal thud with a dull clank",
    build(p, L, I) {
      const b = r2(p.range(110, 160)), m = r2(p.range(200, 320));
      return {
        layers: [
          { name: "thud", source: { type: "sine", freq: [[0, r2(b * 1.8)], [0.04, b]] }, env: hit(at(0.25, L), -4), drive: r2(0.3 + 0.4 * I), gain: 0 },
          burst("impact", 0, 0.06, "pink", { type: "bp", cutoff: r2(p.range(700, 1100)), q: 1 }, -3),
          { name: "clank", source: { type: "metallic", freq: m }, filter: { type: "bp", cutoff: 2000, q: 1.5 }, env: hit(at(0.3, L), -5), gain: r2(-12 + 5 * I) },
          { name: "wood", source: { type: "triangle", freq: r2(p.range(350, 480)) }, env: hit(at(0.08, L), -5), gain: -10 },
          burst("rattle", r3(at(0.02, L)), 0.15, "white", { type: "bp", cutoff: 3500, q: 2 }, -18, { k: -3 }),
        ],
        master: [`distort ${r2(0.1 + 0.2 * I)} mix=0.3`, "reverb room wet=0.12 lowcut=200", "eq lowcut 50", "normalize -2"], tail: 0.3,
      };
    },
  },

  arrow_shot: {
    length: 0.7, group: "game", category: "Combat",
    describe: "bow shot: string twang and a thin whoosh leaving",
    build(p, L, I) {
      const f = r2(p.range(110, 170)), w = r3(Math.min(L * 0.8, p.range(0.25, 0.4)));
      return {
        layers: [
          { name: "twang", source: { type: "saw", freq: [[0, r2(f * 1.15)], [0.02, f]] }, filter: { type: "lp", cutoff: [[0, 3000], [at(0.3, L), 600]], q: 2 },
            am: { rate: r2(p.range(18, 26)), depth: 0.3 }, env: hit(at(0.35, L), -5), gain: 0 },
          { name: "string", source: { type: "triangle", freq: r2(f * 2) }, env: hit(at(0.2, L), -5), gain: -8 },
          burst("release", 0, 0.012, "white", { type: "bp", cutoff: 2500, q: 1.5 }, r2(-8 + 4 * I)),
          { name: "whoosh", offset: 0.01, source: { type: "noise", color: "white" },
            filter: { type: "bp", cutoff: [[0, r2(p.range(3000, 5000))], [w, r2(p.range(1200, 2000))]], q: 4 },
            env: mono([[0, 0], [0.02, 1, -2], [w, 0]]), pan: [[0, 0], [w, r2(p.range(-0.5, 0.5))]], gain: -6 },
        ],
        master: ["reverb room wet=0.1 lowcut=300", "eq lowcut 70", "normalize -2"], tail: 0.3,
      };
    },
  },

  arrow_impact: {
    length: 0.5, group: "game", category: "Combat",
    describe: "arrow hitting a wooden target: sharp thunk and a shaft quiver",
    build(p, L, I) {
      const b = r2(p.range(160, 240)), q = r2(p.range(28, 40));
      return {
        layers: [
          burst("hit", 0, 0.02, "white", { type: "bp", cutoff: r2(p.range(1800, 2800)), q: 1.2 }, r2(-2 + 3 * I)),
          { name: "thunk", source: { type: "sine", freq: [[0, r2(b * 1.5)], [0.03, b]] }, env: hit(at(0.15, L), -5), drive: r2(0.2 + 0.3 * I), gain: 0 },
          { name: "knock", source: { type: "triangle", freq: r2(p.range(500, 750)) }, env: hit(at(0.06, L), -6), gain: -8 },
          { name: "quiver", offset: 0.01, source: { type: "triangle", freq: r2(p.range(180, 260)) }, filter: { type: "bp", cutoff: 900, q: 2 },
            am: { rate: q, depth: 0.9 }, env: hit(at(L - 0.01, L), -2, 0.005), gain: -12 },
        ],
        master: ["reverb room wet=0.08 lowcut=200", "eq lowcut 60", "normalize -2"], tail: 0.2,
      };
    },
  },

  gunshot: {
    length: 1.2, group: "game", category: "Combat",
    describe: "pistol shot: sharp crack, punchy body, slapback echo off the walls",
    build(p, L, I) {
      const f = r2(p.range(110, 150));
      return {
        layers: [
          burst("crack", 0, 0.08, "white", { type: "hp", cutoff: r2(p.range(1200, 1800)), q: 0.7 }, 4, { k: -6 }),
          burst("snap", 0, 0.015, "white", { type: "hp", cutoff: 4000, q: 0.7 }, r2(-4 + 4 * I)),
          burst("body", 0, at(0.15, L), "pink", { type: "lp", cutoff: r2(p.range(2500, 4000)), q: 0.8 }, -2, { k: -5 }),
          { name: "thump", source: { type: "sine", freq: [[0, r2(f * 1.8)], [0.05, r2(f * 0.5)]] }, env: hit(at(0.18, L), -4), drive: r2(0.4 + 0.4 * I), gain: -6 },
          { name: "mech", source: { type: "metallic", freq: r2(p.range(700, 1000)) }, filter: { type: "hp", cutoff: 3000, q: 0.7 }, env: hit(0.03, -6), gain: -18 },
          { name: "tail", offset: r3(at(0.01, L)), source: { type: "noise", color: "pink" }, filter: { type: "lp", cutoff: [[0, 1500], [at(L, L), 200]], q: 0.7 },
            env: hit(at(L * 0.8, L), -4, 0.01), gain: r2(-14 + 4 * I) },
        ],
        master: [`distort ${r2(0.4 + 0.3 * I)} mix=0.6`, "compress -18 6 attack=0.5 release=80", `delay ${Math.round(p.range(70, 140))} fb=0.25 wet=0.2 tone=2500`,
          "reverb hall wet=0.12 lowcut=200", "eq lowcut 40", "normalize -1"], tail: 0.6,
      };
    },
  },

  shotgun: {
    length: 1.6, group: "game", category: "Combat",
    describe: "shotgun blast: wide heavy boom with a long rolling tail",
    build(p, L, I) {
      const f = r2(p.range(70, 95));
      return {
        layers: [
          { name: "blast", source: { type: "noise", color: "white" }, filter: { type: "lp", cutoff: [[0, 12000], [at(0.08, L), 3000], [at(0.4, L), 500]], q: 0.7 },
            env: hit(at(0.45, L), -5), drive: r2(0.5 + 0.3 * I), gain: 0 },
          { name: "thump", source: { type: "sine", freq: [[0, r2(f * 2)], [0.07, f]] }, env: hit(at(0.3, L), -4), drive: r2(0.4 + 0.4 * I), gain: 0 },
          { name: "body", source: { type: "noise", color: "brown" }, filter: { type: "lp", cutoff: 500, q: 0.8 }, env: hit(at(0.4, L), -3), gain: -2 },
          burst("crack", 0, 0.03, "white", { type: "hp", cutoff: 2500, q: 0.7 }, -6),
          { name: "roll", offset: r3(at(0.05, L)), source: { type: "noise", color: "brown" }, filter: { type: "lp", cutoff: [[0, 400], [at(L, L), 90]], q: 0.8 },
            am: { rate: r2(p.range(5, 9)), depth: 0.4 }, env: [[0, 0], [at(0.1, L), 1, -3], [at(L * 0.95, L), 0]], gain: r2(-10 + 4 * I) },
        ],
        master: [`distort ${r2(0.3 + 0.3 * I)} mix=0.5`, "compress -20 5 attack=1 release=150", "reverb hall wet=0.15 lowcut=150", "eq lowcut 30", "normalize -1"], tail: 0.8,
      };
    },
  },

  reload: {
    length: 0.9, group: "game", category: "Combat",
    describe: "gun reload: mag out, mag in, slide rack (metal clicks and clacks)",
    build(p, L, I) {
      const t = [0, r3(p.range(0.22, 0.32)), r3(p.range(0.5, 0.6)), r3(p.range(0.62, 0.7))].map((x) => at(x * L / 0.9, L));
      const click = (name, off, f, cut, g) => [
        { name, ...(off ? { offset: off } : {}), length: 0.12, source: { type: "metallic", freq: r2(f) }, filter: { type: "hp", cutoff: cut, q: 0.7 }, env: hit(0.08, -7), gain: r2(g) },
        burst(`${name} snap`, off, 0.015, "white", { type: "bp", cutoff: r2(cut * 1.2), q: 1.5 }, r2(g - 2), { length: 0.03 }),
      ];
      return {
        layers: [
          ...click("mag out", t[0], p.range(400, 600), 1800, -4),
          ...click("mag in", t[1], p.range(300, 450), 1500, 0),
          { name: "seat", offset: t[1], length: 0.1, source: { type: "sine", freq: [[0, 220], [0.03, 140]] }, env: hit(0.08, -5), gain: r2(-10 + 4 * I) },
          ...click("slide back", t[2], p.range(500, 700), 2200, -3),
          ...click("slide fwd", t[3], p.range(450, 650), 2000, 0),
          burst("slide", t[2], r3(Math.max(0.02, t[3] - t[2])), "white", { type: "bp", cutoff: 4000, q: 2 }, -16, { k: 0, a: 0.005 }),
        ].filter((l) => !l.offset || l.offset < L - 0.005),
        master: ["reverb room wet=0.08 lowcut=400", "eq lowcut 100", "normalize -3"], tail: 0.2,
      };
    },
  },

  bullet_impact: {
    length: 0.6, group: "game", category: "Combat",
    describe: "bullet hitting a wall: hard snap, debris spray, sometimes a ricochet whine",
    build(p, L, I) {
      const ric = p.chance(0.5), f = r2(p.range(2500, 4000)), d = r3(at(p.range(0.3, 0.45), L));
      return {
        layers: [
          burst("snap", 0, 0.02, "white", { type: "hp", cutoff: 2000, q: 0.7 }, 0, { k: -7 }),
          burst("hit", 0, 0.06, "pink", { type: "bp", cutoff: r2(p.range(1000, 1800)), q: 1 }, -4),
          { name: "debris", source: { type: "crackle", density: [[0, r2(4000 + 3000 * I)], [at(0.25, L), 100]], decay: 2 },
            filter: { type: "bp", cutoff: 2500, q: 0.6 }, env: hit(at(0.3, L), -3, 0.002), gain: -6 },
          ...(ric ? [{ name: "ricochet", offset: r3(at(0.01, L)), source: { type: "sine", freq: [[0, f], [d, r2(f * 0.55)]] },
            am: { rate: r2(p.range(20, 40)), depth: 0.15 }, env: [[0, 0], [0.005, 1, -2], [d, 0]], pan: [[0, 0], [d, r2(p.range(-0.8, 0.8))]], gain: -8 }] : []),
        ],
        master: ["distort 0.3 mix=0.4", "reverb room wet=0.12 lowcut=300", "eq lowcut 80", "normalize -2"], tail: 0.3,
      };
    },
  },

  // ---------- magic ----------
  fireball: {
    length: 1.6, group: "game", category: "Magic",
    describe: "fireball cast: ignition whoosh into a roaring, crackling flight",
    build(p, L, I) {
      const pk = r3(L * p.range(0.2, 0.3)), dir = p.chance(0.5) ? 1 : -1;
      const env = [[0, 0, 2], [pk, 1, -2], [L, 0]];
      return {
        layers: [
          { name: "ignite", source: { type: "noise", color: "white" }, filter: { type: "bp", cutoff: [[0, 800], [pk, 4000], [L, 1000]], q: 1.2 },
            env: [[0, 0, 3], [pk, 1, -4], [at(pk + 0.3, L), 0]], gain: -4 },
          { name: "roar", source: { type: "noise", color: "brown" }, filter: { type: "lp", cutoff: [[0, 300], [pk, r2(900 + 600 * I)], [L, 250]], q: 1 },
            am: { rate: r2(p.range(6, 12)), depth: 0.3 }, env, drive: r2(0.3 + 0.3 * I), gain: 0 },
          { name: "flame", source: { type: "noise", color: "pink" }, filter: { type: "bp", cutoff: [[0, 600], [pk, 1800], [L, 700]], q: 1 },
            env, pan: [[0, -0.5 * dir], [L, 0.5 * dir]], gain: -6 },
          { name: "crackle", source: { type: "crackle", density: r2(80 + 120 * I), decay: 1.5 }, filter: { type: "hp", cutoff: 1500, q: 0.7 }, env, gain: -6 },
          { name: "sub", source: { type: "sine", freq: [[0, 60], [pk, 90], [L, 45]] }, env, gain: r2(-12 + 4 * I) },
        ],
        master: ["reverb hall wet=0.15 lowcut=200", "eq lowcut 35", "normalize -1"], tail: 0.6,
      };
    },
  },

  ice_spell: {
    length: 1.8, group: "game", category: "Magic",
    describe: "ice / frost spell: crystal chimes, cracking freeze and a cold breath",
    build(p, L, I) {
      const n = 4 + Math.round(3 * I);
      return {
        layers: [
          ...Array.from({ length: n }, (_, i) => {
            const off = i === 0 ? 0 : at(p.range(0, L * 0.45), L);
            return chime(`crystal ${i + 1}`, r2(p.range(2000, 5000)), Math.max(0.05, at(p.range(0.5, 1), L - off)),
              { offset: off, ratio: r2(p.range(3.1, 5.7)), index: r2(p.range(1, 2)), gain: r2(p.range(-12, -6)), pan: r2(p.range(-0.7, 0.7)) });
          }),
          { name: "freeze", source: { type: "crackle", density: [[0, 200], [at(L * 0.4, L), r2(2000 + 3000 * I)], [L, 50]], decay: 3 },
            filter: { type: "hp", cutoff: 3000, q: 0.7 }, env: [[0, 0, 2], [at(L * 0.4, L), 1, -3], [L, 0]], gain: -6 },
          { name: "breath", source: { type: "noise", color: "white" }, filter: { type: "bp", cutoff: [[0, 3000], [L, 6000]], q: 1.5 },
            env: [[0, 0, 1], [at(L * 0.3, L), 1, -2], [L, 0]], gain: -12 },
          { name: "shimmer", source: { type: "metallic", freq: r2(p.range(1200, 1800)) }, filter: { type: "hp", cutoff: 7000, q: 0.7 },
            am: { rate: 9, depth: 0.5 }, env: [[0, 0], [at(0.1, L), 1, -2], [L, 0]], gain: -18 },
        ],
        master: ["chorus 0.3", "reverb huge wet=0.3 lowcut=600", "normalize -1"], tail: 1.5,
      };
    },
  },

  lightning: {
    length: 2.5, group: "game", category: "Magic",
    describe: "lightning bolt: electric crackle, violent crack, thunder rolling off",
    build(p, L, I) {
      const zap = r3(at(Math.min(L * 0.4, p.range(0.12, 0.25)), L));
      return {
        layers: [
          { name: "buzz", source: { type: "fm", freq: r2(p.range(60, 120)), ratio: r2(p.range(5, 9)), index: [[0, 12], [zap, 4]] },
            filter: { type: "hp", cutoff: 400, q: 0.7 }, am: { rate: r2(p.range(40, 70)), depth: 0.8 }, env: [[0, 0, 2], [zap, 1], [at(zap + 0.15, L), 0]], gain: -6 },
          { name: "sizzle", source: { type: "crackle", density: [[0, 500], [zap, 6000], [at(zap + 0.4, L), 100]], decay: 0.6 },
            filter: { type: "hp", cutoff: 2500, q: 0.7 }, env: [[0, 0, 1], [zap, 1, -3], [at(zap + 0.5, L), 0]], gain: -6 },
          burst("crack", zap, at(0.12, L), "white", { type: "hp", cutoff: 800, q: 0.7 }, r2(-1 + 2 * I), { k: -6 }),
          { name: "thunder", offset: zap, source: { type: "noise", color: "brown" }, filter: { type: "lp", cutoff: [[0, 1200], [at(L - zap, L), 120]], q: 0.8 },
            am: { rate: r2(p.range(3, 6)), depth: 0.5 }, env: [[0, 0], [0.01, 1, -2], [at(L - zap, L), 0]], drive: r2(0.2 + 0.4 * I), gain: -2 },
          { name: "boom", offset: zap, source: { type: "sine", freq: [[0, 80], [at(0.5, L), 35]] }, env: hit(at(0.8, L), -3), gain: r2(-10 + 4 * I) },
        ],
        master: ["distort 0.25 mix=0.4", "reverb huge wet=0.25 lowcut=200", "eq lowcut 30", "normalize -1"], tail: 1.5,
      };
    },
  },

  dark_spell: {
    length: 2.2, group: "game", category: "Magic",
    describe: "dark / curse spell: low growling swell with eerie whispers and a cold hit",
    build(p, L, I) {
      const f = p.pick([55, 58.27, 61.74, 65.41]), pk = r3(L * p.range(0.55, 0.7));
      const env = [[0, 0, 2.5], [pk, 1, -3], [L, 0]];
      return {
        layers: [
          ...[0, 1, 6].map((s, i) => ({ name: `growl ${i + 1}`, source: { type: "saw", freq: [[0, semi(f, s - 0.3)], [L, semi(f, s + 0.3)]] },
            filter: { type: "lp", cutoff: [[0, 200], [pk, r2(900 + 900 * I)], [L, 200]], q: 2 }, am: { rate: r2(p.range(5, 9)), depth: 0.3 },
            env, pan: r2((i - 1) * 0.5), gain: -4 })),
          { name: "whisper", source: { type: "noise", color: "white" }, filter: [{ type: "bp", cutoff: [[0, 2500], [pk, 1200], [L, 3000]], q: 4 }, { type: "hp", cutoff: 600, q: 0.7 }],
            am: { rate: [[0, 3], [L, 9]], depth: 0.8 }, env, pan: [[0, -0.6], [L, 0.6]], gain: -10 },
          { name: "whisper 2", source: { type: "noise", color: "white" }, filter: { type: "bp", cutoff: [[0, 1800], [pk, 3200], [L, 1500]], q: 5 },
            am: { rate: [[0, 4], [L, 7]], depth: 0.8 }, env, pan: [[0, 0.6], [L, -0.6]], gain: -12 },
          { name: "hit", offset: pk, source: { type: "sine", freq: [[0, 90], [at(0.4, L), 35]] }, env: hit(at(0.6, L), -4), drive: 0.4, gain: r2(-6 + 4 * I) },
        ],
        master: [`distort ${r2(0.15 + 0.2 * I)} mix=0.4`, "reverb huge wet=0.35 lowcut=150", "eq lowcut 30", "normalize -1"], tail: 1.5,
      };
    },
  },
};

module.exports = { PRESETS };
