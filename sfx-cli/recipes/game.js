"use strict";
// Game presets: menu/UI sounds, footsteps, foley (chopping, cutting, punches).
// Same contract as recipes/cinematic.js: build(p, L, I) turns a seeded picker,
// a length and an intensity (0..1) into a fixed layer recipe. Each seed is a new
// take of the same sound, so a few seeds make a round-robin set (footsteps!).

const r2 = (x) => Math.round(x * 100) / 100;
const r3 = (x) => Math.round(x * 1000) / 1000;
const at = (t, L) => r3(Math.max(0, Math.min(L, t)));
const semi = (f, s) => r2(f * Math.pow(2, s / 12));

// Instant attack, curved decay to silence at "dur" (k = curvature, more negative = snappier).
const hit = (dur, k = -6, a = 0.001) => [[0, 0], [r3(a), 1, k], [r3(Math.max(a + 0.001, dur)), 0]];

// A short FM tone: ratio 2 = clean chime, 3.5 = bell.
const chime = (name, f, dur, { offset = 0, ratio = 2, index = 2, gain = 0, pan = 0 } = {}) => ({
  name, ...(offset ? { offset: r3(offset) } : {}), length: r3(dur),
  source: { type: "fm", freq: r2(f), ratio, index: [[0, index], [r3(dur), 0.1]] },
  env: hit(dur, -5, 0.002), gain: r2(gain), pan: r2(pan),
});

// ---------- footsteps ----------
// One step = heel strike, then toe a few tens of ms later, a low body thump, and
// the surface's own texture (grit, crunch, board resonance, metal ring).
// Intensity: 0 = soft walk, 1 = heavy run (louder heel, shorter heel-toe gap).
function footstep(s) {
  return {
    length: s.length || 0.4,
    group: "game",
    describe: s.describe,
    build(p, L, I) {
      const gap = r3(p.range(s.gap[0], s.gap[1]) * (1 - 0.4 * I));
      const f = r2(p.range(s.f[0], s.f[1])), dec = r3(p.range(s.dec[0], s.dec[1]));
      const att = s.att || 0.001, pan = r2(p.range(-0.12, 0.12));
      const strike = (name, offset, cutoff, d, gain) => ({
        name, ...(offset ? { offset } : {}),
        source: { type: "noise", color: s.color, stereo: false },
        filter: [{ type: s.ftype || "bp", cutoff, q: s.q }, { type: "hp", cutoff: 80, q: 0.7 }],
        env: hit(d, -5, att), pan, gain: r2(gain),
      });
      const tf = r2(p.range(s.thump * 0.9, s.thump * 1.1));
      const layers = [
        strike("heel", 0, f, dec, 0),
        strike("toe", gap, r2(f * p.range(1.05, 1.4)), r3(dec * 0.7), p.range(-9, -4) - 3 * I),
        { name: "thump", source: { type: "sine", freq: [[0, r2(tf * 1.4)], [0.04, tf]] },
          env: hit(0.08, -4), pan, gain: r2(s.thumpGain + 5 * I) },
        ...s.texture(p, L, I, gap, f, pan),
      ];
      return { layers, master: [`reverb room wet=${s.room} lowcut=200`, "eq lowcut 35", "normalize -3"], tail: 0.3 };
    },
  };
}

// Grit: a burst of crackle that thins out over "dur".
const grit = (name, offset, dur, density, decay, filter, gain, pan, att = 0.002) => ({
  name, ...(offset ? { offset } : {}),
  source: { type: "crackle", density: [[0, density], [r3(dur), r2(density * 0.1)]], decay },
  filter, env: hit(dur, -3, att), pan, gain: r2(gain),
});

const PRESETS = {
  // ---------- menu / UI ----------
  ui_click: {
    length: 0.08, group: "game",
    describe: "crisp menu click: tiny tick with a little body",
    build(p, L, I) {
      const f = r2(p.range(2200, 3800)), b = r2(p.range(650, 1100));
      return {
        layers: [
          { name: "tick", source: { type: "sine", freq: [[0, r2(f * 1.2)], [0.01, f]] }, env: hit(at(0.03, L), -7, 0.0005), gain: 0 },
          { name: "body", source: { type: "triangle", freq: [[0, r2(b * 1.3)], [0.015, b]] }, env: hit(at(0.045, L), -6, 0.0005), gain: r2(-8 + 4 * I) },
          { name: "snap", source: { type: "noise", color: "white", stereo: false },
            filter: { type: "hp", cutoff: 5000, q: 0.7 }, env: [[0, 1, -8], [at(0.006, L), 0]], gain: r2(-12 + 4 * I) },
        ],
        master: ["eq lowcut 200", "normalize -3"],
      };
    },
  },

  ui_hover: {
    length: 0.1, group: "game",
    describe: "soft hover blip for moving across menu items",
    build(p, L, I) {
      const f = r2(p.range(900, 1700));
      return {
        layers: [
          { name: "blip", source: { type: "sine", freq: [[0, r2(f * 0.92)], [0.03, f]] }, env: [[0, 0], [0.004, 1, -4], [at(0.07, L), 0]], gain: 0 },
          { name: "octave", source: { type: "sine", freq: r2(f * 2) }, env: [[0, 0], [0.003, 1, -6], [at(0.04, L), 0]], gain: r2(-16 + 6 * I) },
        ],
        master: ["eq lowcut 300", "normalize -8"],
      };
    },
  },

  ui_confirm: {
    length: 0.35, group: "game",
    describe: "positive two-note chime: select, accept, OK",
    build(p, L, I) {
      const f = p.pick([523.25, 587.33, 659.25, 698.46, 783.99]), up = p.pick([4, 5, 7]), step = r3(p.range(0.05, 0.08));
      const d = at(L - step, L);
      return {
        layers: [
          chime("note 1", f, d, { index: r2(1 + I) }),
          chime("note 2", semi(f, up), d, { offset: step, index: r2(1 + I) }),
          chime("sparkle", semi(f, up + 12), at(0.15, L), { offset: step, ratio: 3.5, index: 1.5, gain: -14 }),
        ],
        master: ["reverb room wet=0.12 lowcut=500", "normalize -3"], tail: 0.3,
      };
    },
  },

  ui_back: {
    length: 0.3, group: "game",
    describe: "soft falling two-note: back, cancel, close",
    build(p, L, I) {
      const f = p.pick([523.25, 587.33, 659.25, 698.46]), down = p.pick([-3, -4, -5]), step = r3(p.range(0.05, 0.07));
      const d = at(L - step, L);
      return {
        layers: [
          chime("note 1", f, d, { index: 0.8 }),
          chime("note 2", semi(f, down), d, { offset: step, index: 0.8 }),
          { name: "tap", source: { type: "noise", color: "pink", stereo: false }, filter: { type: "bp", cutoff: 1500, q: 1 },
            env: hit(0.02, -6), gain: r2(-16 + 4 * I) },
        ],
        master: ["eq highcut 6000", "reverb room wet=0.1 lowcut=500", "normalize -5"], tail: 0.3,
      };
    },
  },

  ui_error: {
    length: 0.35, group: "game",
    describe: "denied / wrong: harsh double buzz or a low falling 'dun-dun' (seed decides)",
    build(p, L, I) {
      if (p.chance(0.5)) {
        // Double buzz: two dissonant tones gated twice, second one a little lower.
        const f = r2(p.range(140, 200)), s = p.range(0.85, 1.15), cut = r2(1500 + 2000 * I);
        const T = (t) => at(t * s, L);
        const gate = [[0, 0], [T(0.003), 1], [T(0.09), 1, -2], [T(0.11), 0], [T(0.15), 0], [T(0.153), 1], [T(0.25), 1, -2], [T(0.29), 0]];
        const pitch = (k) => [[0, r2(f * k)], [T(0.13), r2(f * k)], [T(0.131), r2(f * k * 0.94)]];
        return {
          layers: [
            { name: "buzz", source: { type: "square", freq: pitch(1), pw: 0.4 }, filter: { type: "lp", cutoff: cut, q: 1.2 }, env: gate, gain: 0 },
            { name: "clash", source: { type: "saw", freq: pitch(1.06) }, filter: { type: "lp", cutoff: cut, q: 0.8 }, env: gate, gain: -5 },
            { name: "sub", source: { type: "sine", freq: pitch(0.5) }, env: gate, gain: -8 },
          ],
          master: [`distort ${r2(0.15 + 0.3 * I)} mix=0.5`, "eq lowcut 60", "normalize -3"],
        };
      }
      // Dun-dun: two low soft tones falling a minor third / tritone.
      const f = p.pick([196, 220, 246.94, 261.63]), down = p.pick([-3, -6]), step = r3(p.range(0.11, 0.15));
      const tone = (name, fr, off) => ({ name, ...(off ? { offset: off } : {}), source: { type: "triangle", freq: r2(fr) },
        filter: { type: "lp", cutoff: r2(1200 + 1500 * I), q: 0.9 }, env: [[0, 0], [0.004, 1, -3], [at(L - off, L), 0]], gain: 0 });
      return {
        layers: [
          tone("tone 1", f, 0), tone("tone 2", semi(f, down), step),
          { name: "sub", offset: step, source: { type: "sine", freq: r2(semi(f, down) / 2) }, env: hit(at(L - step, L), -3, 0.004), gain: -8 },
        ],
        master: ["reverb room wet=0.1 lowcut=300", "normalize -3"], tail: 0.2,
      };
    },
  },

  ui_notify: {
    length: 0.8, group: "game",
    describe: "friendly three-note bell: message, quest update, unlock",
    build(p, L, I) {
      const f = p.pick([659.25, 698.46, 783.99, 880]), step = r3(p.range(0.07, 0.1));
      const chord = p.pick([[0, 4, 7], [0, 7, 12], [0, 5, 9], [7, 4, 12]]);
      return {
        layers: [
          ...chord.map((s, i) => chime(`note ${i + 1}`, semi(f, s), at(L - i * step, L),
            { offset: i * step, ratio: p.pick([2, 3.5]), index: r2(1.5 + I), pan: (i - 1) * 0.25, gain: -i })),
          chime("low", f / 2, at(L, L), { index: 0.5, gain: -12 }),
        ],
        master: ["reverb plate wet=0.2 lowcut=500", "normalize -3"], tail: 0.6,
      };
    },
  },

  ui_swipe: {
    length: 0.25, group: "game",
    describe: "quick airy swish for menu slides, page turns, panels opening",
    build(p, L, I) {
      const pk = r3(L * p.range(0.35, 0.55)), dir = p.chance(0.5) ? 1 : -1;
      const env = [[0, 0, 2], [pk, 1, -3], [L, 0]];
      return {
        layers: [
          { name: "air", source: { type: "noise", color: "white" },
            filter: { type: "bp", cutoff: [[0, r2(p.range(800, 1500))], [pk, r2(p.range(4000, 7000))], [L, 2500]], q: r2(1 + 1.5 * I) },
            env, pan: [[0, -0.5 * dir], [L, 0.5 * dir]], gain: 0 },
          { name: "body", source: { type: "noise", color: "pink" }, filter: { type: "bp", cutoff: [[0, 400], [pk, 1200], [L, 500]], q: 1 },
            env, gain: -8 },
        ],
        master: ["eq lowcut 200", "normalize -4"],
      };
    },
  },

  item_pickup: {
    length: 0.45, group: "game",
    describe: "item / coin pickup: quick upward sparkle",
    build(p, L, I) {
      const f = p.pick([880, 987.77, 1046.5, 1174.66]), step = r3(p.range(0.04, 0.06));
      const run = p.pick([[0, 7, 12], [0, 4, 7, 12], [0, 5, 12]]);
      return {
        layers: [
          ...run.map((s, i) => chime(`note ${i + 1}`, semi(f, s), at(L - i * step, L),
            { offset: i * step, ratio: 2, index: r2(1 + I), gain: -i * 0.5 })),
          { name: "zip", source: { type: "sine", freq: [[0, r2(f / 2)], [at(0.08, L), r2(f * 1.5)]] }, env: hit(at(0.1, L), -3, 0.003), gain: -10 },
          { name: "glitter", source: { type: "crackle", density: r2(150 + 200 * I), decay: 4 },
            filter: { type: "hp", cutoff: 7000, q: 0.7 }, env: hit(at(L, L), -2, 0.01), gain: -14 },
        ],
        master: ["reverb plate wet=0.15 lowcut=800", "normalize -3"], tail: 0.4,
      };
    },
  },

  level_up: {
    length: 1.4, group: "game",
    describe: "level up / victory: rising major arpeggio into a shimmering chord",
    build(p, L, I) {
      const f = p.pick([261.63, 293.66, 329.63, 349.23, 392]), step = r3(Math.min(L / 8, p.range(0.07, 0.1)));
      const notes = [0, 4, 7, 12], hold = r3(notes.length * step);
      return {
        layers: [
          ...notes.map((s, i) => ({ name: `note ${i + 1}`, ...(i ? { offset: r3(i * step) } : {}),
            source: { type: "supersaw", freq: semi(f, s), voices: 5, detune: 14, spread: 0.6 },
            filter: { type: "lp", cutoff: [[0, 5000], [at(L - i * step, L), 1200]], q: 0.8 },
            env: [[0, 0], [0.005, 1, -2], [at(L - i * step, L), 0]], gain: r2(-4 - i) })),
          ...[0, 4, 7].map((s, i) => chime(`bell ${i + 1}`, semi(f * 2, s), at(L - hold, L),
            { offset: hold, ratio: 3.5, index: r2(2 + I), gain: -6, pan: (i - 1) * 0.4 })),
          { name: "sub", source: { type: "sine", freq: r2(f / 2) }, env: [[0, 0], [0.01, 1, -2], [at(L, L), 0]], gain: -10 },
          { name: "shimmer", source: { type: "noise", color: "white" }, filter: { type: "hp", cutoff: 8000, q: 0.7 },
            am: { rate: 14, depth: 0.6 }, env: [[0, 0, 2], [at(hold, L), 1, -2], [L, 0]], gain: r2(-20 + 6 * I) },
        ],
        master: ["chorus 0.3", "reverb hall wet=0.25 lowcut=300", "normalize -2"], tail: 1,
      };
    },
  },

  // ---------- footsteps (each seed = another take; use 4-6 seeds as a round-robin set) ----------
  footstep_dirt: footstep({
    describe: "footstep on dirt / earth: soft thud with a little grit",
    color: "pink", f: [320, 520], q: 0.8, dec: [0.06, 0.09], gap: [0.05, 0.08], thump: 70, thumpGain: -4, room: 0.05,
    texture: (p, L, I, gap, f, pan) => [
      grit("grit", 0, 0.09, r2(2000 + 2000 * I), 1.2, { type: "bp", cutoff: 1800, q: 0.6 }, -12, pan),
      grit("toe grit", gap, 0.06, 1500, 1.2, { type: "bp", cutoff: 2200, q: 0.6 }, -16, pan),
    ],
  }),
  footstep_grass: footstep({
    describe: "footstep on grass / leaves: soft swish and crisp blades",
    color: "white", f: [2000, 3200], q: 0.6, dec: [0.09, 0.13], att: 0.008, gap: [0.06, 0.09], thump: 65, thumpGain: -14, room: 0.03,
    texture: (p, L, I, gap, f, pan) => [
      grit("blades", 0, 0.12, r2(3000 + 3000 * I), 0.6, { type: "hp", cutoff: 2500, q: 0.7 }, -10, pan, 0.006),
      grit("toe blades", gap, 0.1, 2500, 0.6, { type: "hp", cutoff: 3000, q: 0.7 }, -13, pan, 0.006),
    ],
  }),
  footstep_gravel: footstep({
    describe: "footstep on gravel: loud stony crunch",
    color: "pink", f: [800, 1300], q: 0.7, dec: [0.07, 0.1], gap: [0.05, 0.08], thump: 75, thumpGain: -12, room: 0.05,
    texture: (p, L, I, gap, f, pan) => [
      grit("stones", 0, r3(p.range(0.15, 0.2)), r2(4000 + 4000 * I), 2.5, { type: "bp", cutoff: r2(p.range(2000, 3200)), q: 0.5 }, -3, pan),
      grit("toe stones", gap, 0.12, 3500, 2.5, { type: "bp", cutoff: r2(p.range(2400, 3600)), q: 0.5 }, -6, pan),
    ],
  }),
  footstep_snow: footstep({
    describe: "footstep in snow: packed squeaky crunch",
    color: "pink", ftype: "lp", f: [900, 1400], q: 0.7, dec: [0.1, 0.14], att: 0.01, gap: [0.07, 0.1], thump: 60, thumpGain: -14, room: 0.02,
    texture: (p, L, I, gap, f, pan) => [
      grit("crunch", 0, r3(p.range(0.14, 0.18)), r2(8000 + 4000 * I), 0.4,
        [{ type: "lp", cutoff: r2(p.range(3000, 4500)), q: 0.9 }, { type: "hp", cutoff: 500, q: 0.7 }], -2, pan, 0.015),
      grit("toe crunch", gap, 0.12, 7000, 0.4, [{ type: "lp", cutoff: 4000, q: 0.9 }, { type: "hp", cutoff: 600, q: 0.7 }], -5, pan, 0.012),
    ],
  }),
  footstep_stone: footstep({
    describe: "hard shoe on stone / concrete: crisp click in a hard room",
    color: "white", f: [1800, 2800], q: 1.2, dec: [0.03, 0.05], gap: [0.05, 0.08], thump: 90, thumpGain: -15, room: 0.14,
    texture: (p, L, I, gap, f, pan) => [
      grit("scuff", 0, 0.04, 1500, 1, { type: "hp", cutoff: 3000, q: 0.7 }, -16, pan),
      { name: "knock", source: { type: "triangle", freq: r2(p.range(350, 500)) }, env: hit(0.03, -6), pan, gain: r2(-14 + 4 * I) },
    ],
  }),
  footstep_wood: footstep({
    describe: "footstep on wooden floor: hollow board knock",
    color: "pink", f: [600, 950], q: 1.4, dec: [0.04, 0.06], gap: [0.05, 0.08], thump: 100, thumpGain: -6, room: 0.1,
    texture: (p, L, I, gap, f, pan) => {
      const b = r2(p.range(170, 260)), k = r2(p.range(450, 700));
      const board = (name, off, g) => ({ name, ...(off ? { offset: off } : {}), source: { type: "sine", freq: [[0, r2(b * 1.08)], [0.02, b]] },
        env: hit(r3(p.range(0.1, 0.15)), -5), pan, gain: g });
      return [
        board("board", 0, -4), board("toe board", gap, -10),
        { name: "knock", source: { type: "triangle", freq: k }, env: hit(0.05, -6), pan, gain: -10 },
        ...(p.chance(0.3) ? [{ name: "creak", offset: r3(gap * 0.5), source: { type: "saw", freq: [[0, r2(p.range(300, 420))], [0.12, r2(p.range(250, 330))]] },
          filter: { type: "bp", cutoff: 1400, q: 4 }, am: { rate: 45, depth: 0.7 }, env: [[0, 0], [0.03, 1], [0.13, 0]], pan, gain: -22 }] : []),
      ];
    },
  }),
  footstep_metal: footstep({
    describe: "footstep on metal grate / catwalk: clank with a ringing tail",
    color: "white", f: [1500, 2400], q: 1.5, dec: [0.035, 0.05], gap: [0.05, 0.08], thump: 80, thumpGain: -8, room: 0.15,
    texture: (p, L, I, gap, f, pan) => {
      const m = r2(p.range(280, 520)), ring = r2(p.range(900, 1500));
      return [
        { name: "clank", source: { type: "metallic", freq: m }, filter: { type: "hp", cutoff: 1800, q: 0.7 }, env: hit(r3(p.range(0.25, 0.4)), -6), pan, gain: r2(-10 + 3 * I) },
        { name: "toe clank", offset: gap, source: { type: "metallic", freq: r2(m * 1.07) }, filter: { type: "hp", cutoff: 2000, q: 0.7 }, env: hit(0.2, -6), pan, gain: -15 },
        { name: "ring", source: { type: "sine", freq: ring }, env: hit(0.3, -4), pan, gain: -16 },
        { name: "ring 2", source: { type: "sine", freq: r2(ring * 2.76) }, env: hit(0.18, -4), pan, gain: -20 },
      ];
    },
  }),

  // ---------- foley ----------
  chop_wood: {
    length: 0.8, group: "game",
    describe: "axe into wood: sharp crack, hollow thunk, splinters",
    build(p, L, I) {
      const b = r2(p.range(140, 220)), k = r2(p.range(420, 700));
      return {
        layers: [
          { name: "crack", source: { type: "noise", color: "white", stereo: false }, filter: { type: "bp", cutoff: r2(p.range(2000, 3200)), q: 1.2 },
            env: hit(0.025, -6, 0.0005), gain: r2(-4 + 4 * I) },
          { name: "thunk", source: { type: "sine", freq: [[0, r2(b * 1.5)], [0.03, b]] }, env: hit(at(0.18, L), -5), drive: r2(0.2 + 0.4 * I), gain: 0 },
          { name: "knock", source: { type: "triangle", freq: [[0, r2(k * 1.1)], [0.02, k]] }, env: hit(at(0.09, L), -6), gain: -6 },
          { name: "body", source: { type: "noise", color: "pink", stereo: false }, filter: { type: "bp", cutoff: r2(p.range(500, 800)), q: 1.5 },
            env: hit(at(0.07, L), -5), gain: -6 },
          { name: "splinters", source: { type: "crackle", density: [[0, r2(4000 + 3000 * I)], [at(0.2, L), 100]], decay: 1.8 },
            filter: { type: "bp", cutoff: r2(p.range(2500, 4000)), q: 0.6 }, env: hit(at(0.25, L), -3, 0.003), gain: -8 },
        ],
        master: [`reverb room wet=${r2(p.range(0.08, 0.15))} lowcut=200`, "eq lowcut 50", "normalize -2"], tail: 0.4,
      };
    },
  },

  knife_slice: {
    length: 0.5, group: "game",
    describe: "blade slicing through: fast swish with a metallic shing",
    build(p, L, I) {
      const pk = r3(Math.min(L * 0.4, p.range(0.08, 0.14))), m = r2(p.range(2500, 3800));
      return {
        layers: [
          { name: "swish", source: { type: "noise", color: "white" },
            filter: { type: "bp", cutoff: [[0, r2(p.range(1500, 2500))], [pk, r2(p.range(5000, 8000))], [at(pk * 2, L), 3000]], q: r2(2 + 2 * I) },
            env: [[0, 0, 2], [pk, 1, -4], [at(pk * 2.2, L), 0]], pan: [[0, -0.3], [at(pk * 2, L), 0.3]], gain: 0 },
          { name: "shing", offset: r3(pk * 0.6), source: { type: "metallic", freq: r2(p.range(500, 800)) },
            filter: [{ type: "hp", cutoff: 4000, q: 0.7 }, { type: "lp", cutoff: 14000, q: 0.7 }], env: hit(at(L * 0.7, L), -4, 0.003), gain: r2(-10 + 4 * I) },
          { name: "ring", offset: r3(pk * 0.6), source: { type: "sine", freq: m }, am: { rate: 6, depth: 0.2 }, env: hit(at(L * 0.8, L), -3, 0.003), gain: -16 },
          { name: "cut", offset: r3(pk * 0.8), source: { type: "crackle", density: [[0, 5000], [0.06, 300]], decay: 0.8 },
            filter: { type: "lp", cutoff: 4000, q: 0.7 }, env: hit(0.07, -3, 0.003), gain: -12 },
        ],
        master: ["reverb plate wet=0.12 lowcut=1000", "normalize -2"], tail: 0.4,
      };
    },
  },

  knife_chop: {
    length: 0.25, group: "game",
    describe: "knife chopping on a cutting board: tap, board knock, veg crunch",
    build(p, L, I) {
      const b = r2(p.range(280, 450));
      return {
        layers: [
          { name: "tap", source: { type: "noise", color: "white", stereo: false }, filter: { type: "bp", cutoff: r2(p.range(1500, 2500)), q: 2 },
            env: hit(0.02, -6, 0.0005), gain: 0 },
          { name: "board", source: { type: "sine", freq: [[0, r2(b * 1.15)], [0.015, b]] }, env: hit(at(0.08, L), -5), gain: r2(-4 + 2 * I) },
          { name: "board 2", source: { type: "triangle", freq: r2(b * 2.3) }, env: hit(at(0.04, L), -6), gain: -12 },
          { name: "crunch", source: { type: "crackle", density: [[0, r2(3000 + 5000 * I)], [at(0.06, L), 200]], decay: 1 },
            filter: [{ type: "lp", cutoff: 5000, q: 0.7 }, { type: "hp", cutoff: 800, q: 0.7 }], env: hit(at(0.07, L), -3, 0.002), gain: r2(-12 + 6 * I) },
        ],
        master: ["reverb room wet=0.08 lowcut=300", "eq lowcut 80", "normalize -3"], tail: 0.2,
      };
    },
  },

  sword_swing: {
    length: 0.45, group: "game",
    describe: "weapon swing: tight swish with a whistle, passes left to right",
    build(p, L, I) {
      const pk = r3(L * p.range(0.35, 0.5)), dir = p.chance(0.5) ? 1 : -1, w = r2(p.range(600, 1000));
      const env = [[0, 0, 3], [pk, 1, -4], [L, 0]];
      return {
        layers: [
          { name: "swish", source: { type: "noise", color: "white" },
            filter: { type: "bp", cutoff: [[0, 600], [pk, r2(p.range(2500, 4000))], [L, 800]], q: r2(2.5 + 2 * I) },
            env, pan: [[0, -0.6 * dir], [L, 0.6 * dir]], gain: 0 },
          { name: "body", source: { type: "noise", color: "pink" }, filter: { type: "lp", cutoff: [[0, 300], [pk, 1200], [L, 300]], q: 1 },
            env, pan: [[0, -0.3 * dir], [L, 0.3 * dir]], gain: r2(-10 + 4 * I) },
          { name: "whistle", source: { type: "sine", freq: [[0, r2(w * 0.7)], [pk, r2(w * 1.3)], [L, r2(w * 0.8)]] },
            env, pan: [[0, -0.6 * dir], [L, 0.6 * dir]], gain: -20 },
        ],
        master: ["eq lowcut 100", "normalize -2"],
      };
    },
  },

  punch_hit: {
    length: 0.4, group: "game",
    describe: "punch / melee hit: low body thump, fleshy slap, sharp snap",
    build(p, L, I) {
      const f = r2(p.range(90, 140));
      return {
        layers: [
          { name: "thump", source: { type: "sine", freq: [[0, r2(f * 1.6)], [0.05, r2(f * 0.6)]] }, env: hit(at(0.18, L), -4), drive: r2(0.3 + 0.5 * I), gain: 0 },
          { name: "slap", source: { type: "noise", color: "pink", stereo: false }, filter: { type: "bp", cutoff: r2(p.range(900, 1600)), q: 1 },
            env: hit(at(0.06, L), -5), gain: -4 },
          { name: "snap", source: { type: "noise", color: "white", stereo: false }, filter: { type: "hp", cutoff: 3500, q: 0.7 },
            env: hit(0.012, -6, 0.0005), gain: r2(-12 + 6 * I) },
          { name: "body", source: { type: "noise", color: "brown" }, filter: { type: "lp", cutoff: 400, q: 0.8 }, env: hit(at(0.15, L), -4), gain: -6 },
        ],
        master: [`distort ${r2(0.1 + 0.25 * I)} mix=0.4`, "reverb room wet=0.08 lowcut=300", "eq lowcut 40", "normalize -2"], tail: 0.2,
      };
    },
  },

  body_fall: {
    length: 0.9, group: "game",
    describe: "landing / body hitting the ground: heavy thud, cloth, dirt",
    build(p, L, I) {
      const f = r2(p.range(55, 75)), b = r3(p.range(0.04, 0.08));
      return {
        layers: [
          { name: "thud", source: { type: "sine", freq: [[0, r2(f * 1.8)], [0.06, f]] }, env: hit(at(0.35, L), -4), drive: r2(0.2 + 0.4 * I), gain: 0 },
          { name: "impact", source: { type: "noise", color: "pink", stereo: false }, filter: { type: "lp", cutoff: r2(900 + 900 * I), q: 0.8 },
            env: hit(at(0.12, L), -5), gain: -4 },
          { name: "bounce", offset: r3(at(0.12 + b, L)), source: { type: "sine", freq: r2(f * 1.2) }, env: hit(0.15, -5), gain: -12 },
          { name: "cloth", source: { type: "noise", color: "white" }, filter: { type: "bp", cutoff: 3000, q: 0.8 },
            env: [[0, 0], [0.01, 1, -3], [at(0.25, L), 0]], gain: -16 },
          { name: "dirt", source: { type: "crackle", density: [[0, 3000], [at(0.3, L), 100]], decay: 1.5 },
            filter: { type: "bp", cutoff: 2000, q: 0.6 }, env: hit(at(0.3, L), -3, 0.004), gain: -12 },
        ],
        master: ["reverb room wet=0.08 lowcut=200", "eq lowcut 30", "normalize -2"], tail: 0.3,
      };
    },
  },
  // ---------- more foley / feedback ----------
  coin_collect: {
    length: 0.6, group: "game",
    describe: "coin / gem collect (not retro): metal clink plus a bright two-note ding",
    build(p, L, I) {
      const f = p.pick([987.77, 1046.5, 1174.66, 1318.51]), up = p.pick([5, 7]), step = r3(Math.min(L * 0.4, p.range(0.05, 0.07)));
      const m = r2(p.range(2200, 3200));
      return {
        layers: [
          { name: "clink", source: { type: "metallic", freq: r2(m / 4) }, filter: { type: "hp", cutoff: 4000, q: 0.7 },
            env: hit(at(0.12, L), -6, 0.0005), gain: r2(-8 + 4 * I) },
          { name: "tick", source: { type: "sine", freq: m }, env: hit(at(0.05, L), -6, 0.0005), gain: -10 },
          chime("ding 1", f, at(0.12, L), { ratio: 3.5, index: r2(1.2 + I), gain: -2 }),
          chime("ding 2", semi(f, up), at(L - step, L), { offset: step, ratio: 3.5, index: r2(1.2 + I) }),
          chime("body", semi(f, up - 12), at(L - step, L), { offset: step, ratio: 2, index: 0.6, gain: -12 }),
        ],
        master: ["reverb plate wet=0.14 lowcut=900", "normalize -3"], tail: 0.4,
      };
    },
  },

  hurt: {
    length: 0.45, group: "game",
    describe: "player takes damage: dull thud with a bitter falling tone",
    build(p, L, I) {
      const f = r2(p.range(260, 380)), b = r2(p.range(80, 120)), fall = r3(Math.min(L, p.range(0.22, 0.32)));
      return {
        layers: [
          { name: "thud", source: { type: "sine", freq: [[0, r2(b * 1.8)], [0.05, b]] }, env: hit(at(0.18, L), -4), drive: r2(0.3 + 0.4 * I), gain: 0 },
          { name: "tone", source: { type: "square", freq: [[0, f], [fall, r2(f * 0.55)]], pw: 0.35 },
            filter: { type: "lp", cutoff: [[0, r2(2500 + 2000 * I)], [fall, 700]], q: 1.4 }, env: [[0, 0], [0.004, 1, -2], [fall, 0]], gain: -5 },
          { name: "sour", source: { type: "saw", freq: [[0, r2(f * 1.07)], [fall, r2(f * 0.58)]] },
            filter: { type: "lp", cutoff: 1800, q: 0.8 }, env: [[0, 0], [0.004, 1, -2], [fall, 0]], gain: -10 },
          { name: "smack", source: { type: "noise", color: "pink", stereo: false }, filter: { type: "bp", cutoff: r2(p.range(1000, 1600)), q: 1 },
            env: hit(0.05, -5), gain: r2(-8 + 4 * I) },
        ],
        master: [`distort ${r2(0.1 + 0.3 * I)} mix=0.4`, "eq lowcut 50", "normalize -2"],
      };
    },
  },

  door_creak: {
    length: 1.8, group: "game",
    describe: "wooden door creaking open: stick-slip squeak over a groaning hinge, latch click first",
    build(p, L, I) {
      // The creak pitch wanders: a few seeded points across the length.
      const f0 = p.range(170, 240) * (1 + 0.35 * I);
      const pts = [0, 0.25, 0.5, 0.75, 1].map((t) => [r3(L * (0.03 + 0.94 * t)), r2(f0 * p.range(0.8, 1.3))]);
      const wob = [[0, r2(p.range(18, 28))], [r3(L * 0.5), r2(p.range(35, 55))], [L, r2(p.range(20, 30))]];
      const env = [[0, 0], [r3(Math.min(0.06, L * 0.1)), 0, 2], [r3(L * 0.3), 1], [r3(L * 0.75), 0.8, -2], [L, 0]];
      const fr = (k) => pts.map(([t, v]) => [t, r2(v * k)]);
      const q = r2(4 + 3 * I);
      return {
        layers: [
          { name: "latch", source: { type: "metallic", freq: r2(p.range(600, 900)) }, filter: { type: "hp", cutoff: 2500, q: 0.7 },
            env: hit(at(0.05, L), -6, 0.0005), gain: -10 },
          { name: "squeak", source: { type: "saw", freq: fr(1) }, filter: [{ type: "bp", cutoff: r2(p.range(1000, 1500)), q }, { type: "hp", cutoff: 300, q: 0.7 }],
            am: { rate: wob, depth: 0.85 }, env, gain: 0 },
          { name: "squeak hi", source: { type: "saw", freq: fr(2.02) }, filter: { type: "bp", cutoff: r2(p.range(2400, 3200)), q: r2(q + 2) },
            am: { rate: wob, depth: 0.9 }, env, gain: r2(-12 + 6 * I) },
          { name: "groan", source: { type: "triangle", freq: fr(0.5) }, filter: { type: "lp", cutoff: 500, q: 1.5 },
            am: { rate: wob, depth: 0.6 }, env, gain: -10 },
          { name: "wood", source: { type: "noise", color: "pink", stereo: false }, filter: { type: "bp", cutoff: 450, q: 1.5 }, env, gain: -16 },
        ],
        master: ["reverb room wet=0.15 lowcut=200", "eq lowcut 60", "normalize -3"], tail: 0.4,
      };
    },
  },

  glass_break: {
    length: 1.4, group: "game",
    describe: "glass smashing: sharp impact, ringing shards, tinkling pieces landing",
    build(p, L, I) {
      const shardRing = Array.from({ length: 5 }, (_, i) => {
        const off = r3(at(p.range(0, 0.06) + i * p.range(0.01, 0.04), L)), d = r3(at(p.range(0.3, 0.7), L - off));
        return chime(`shard ${i + 1}`, r2(p.range(2500, 6000)), Math.max(0.05, d),
          { offset: off, ratio: r2(p.range(2.7, 5.4)), index: r2(p.range(1, 2.5)), gain: r2(p.range(-14, -8)), pan: r2(p.range(-0.6, 0.6)) });
      });
      const land = r3(at(p.range(0.25, 0.4), L));
      return {
        layers: [
          { name: "impact", source: { type: "noise", color: "white" }, filter: { type: "hp", cutoff: 1500, q: 0.7 },
            env: hit(at(0.08, L), -6, 0.0005), gain: 0 },
          { name: "crack", source: { type: "noise", color: "white", stereo: false }, filter: { type: "bp", cutoff: r2(p.range(3000, 4500)), q: 1.5 },
            env: hit(0.02, -6, 0.0005), gain: r2(-4 + 4 * I) },
          { name: "body", source: { type: "sine", freq: [[0, 220], [0.04, 110]] }, env: hit(at(0.1, L), -5), gain: r2(-12 + 6 * I) },
          { name: "shatter", source: { type: "crackle", density: [[0, r2(5000 + 4000 * I)], [at(0.3, L), 300]], decay: 6 },
            filter: { type: "hp", cutoff: 3000, q: 0.7 }, env: hit(at(0.45, L), -3, 0.001), gain: -4 },
          { name: "shimmer", source: { type: "metallic", freq: r2(p.range(900, 1400)) }, filter: { type: "hp", cutoff: 6000, q: 0.7 },
            env: hit(at(0.6, L), -4, 0.001), gain: -12 },
          ...shardRing,
          ...(land > L - 0.05 ? [] : [{ name: "tinkle", offset: land, source: { type: "crackle", density: [[0, 60], [at(L - land, L), 10]], decay: 8 },
            filter: { type: "hp", cutoff: 4000, q: 0.7 }, env: hit(at(L - land, L), -2, 0.005), gain: -8 }]),
        ],
        master: ["reverb room wet=0.18 lowcut=800", "normalize -2"], tail: 0.5,
      };
    },
  },

  water_splash: {
    length: 1, group: "game",
    describe: "object hitting water: plunge, bubbly bloops, falling spray",
    build(p, L, I) {
      // Bubbles that would start after the end (very short lengths) are left out.
      const bloops = Array.from({ length: p.int(3, 5) }, (_, i) => {
        const off = r3(at(0.03 + p.range(0, 0.25) + i * 0.02, L)), f = p.range(350, 900), d = r3(p.range(0.03, 0.06));
        return { name: `bubble ${i + 1}`, offset: off, source: { type: "sine", freq: [[0, r2(f)], [d, r2(f * p.range(1.8, 2.6))]] },
          env: [[0, 0], [0.003, 1, -3], [d, 0]], pan: r2(p.range(-0.4, 0.4)), gain: r2(p.range(-12, -6)) };
      }).filter((b) => b.offset < L - 0.01);
      return {
        layers: [
          { name: "plunge", source: { type: "noise", color: "pink" }, filter: { type: "lp", cutoff: [[0, r2(3000 + 3000 * I)], [at(0.25, L), 500]], q: 1 },
            env: hit(at(0.3, L), -4, 0.002), gain: 0 },
          { name: "thump", source: { type: "sine", freq: [[0, 140], [0.06, 70]] }, env: hit(at(0.12, L), -4), gain: r2(-10 + 6 * I) },
          { name: "bloop", source: { type: "sine", freq: [[0, r2(p.range(180, 260))], [at(0.08, L), r2(p.range(600, 900))]] },
            env: [[0, 0], [0.005, 1, -3], [at(0.09, L), 0]], gain: -4 },
          ...bloops,
          { name: "spray", source: { type: "noise", color: "white" }, filter: { type: "hp", cutoff: 2500, q: 0.7 },
            env: [[0, 0], [at(0.03, L), 1, -2], [L, 0]], gain: r2(-12 + 4 * I) },
          ...(L < 0.2 ? [] : [{ name: "drops", offset: 0.12, source: { type: "crackle", density: [[0, r2(300 + 400 * I)], [at(L - 0.12, L), 20]], decay: 4 },
            filter: { type: "bp", cutoff: 2500, q: 0.8 }, env: hit(r3(L - 0.12), -2, 0.01), gain: -8 }]),
        ],
        master: ["reverb room wet=0.1 lowcut=300", "eq lowcut 40", "normalize -2"], tail: 0.3,
      };
    },
  },

  fire: {
    length: 4, group: "game",
    describe: "campfire / torch: low roar with crackles and the odd pop (intensity = bigger fire)",
    build(p, L, I) {
      const pops = Array.from({ length: Math.min(24, Math.max(1, Math.round(L * (0.8 + 1.5 * I)))) }, (_, i) => {
        const off = r3(at(p.range(0.05, L - 0.1), L));
        return { name: `pop ${i + 1}`, offset: off, source: { type: "noise", color: "white", stereo: false },
          filter: { type: "bp", cutoff: r2(p.range(1200, 3500)), q: 1.2 }, env: hit(r3(p.range(0.01, 0.03)), -6, 0.0005),
          pan: r2(p.range(-0.5, 0.5)), gain: r2(p.range(-8, -2)) };
      });
      const sway = [[0, 0.9], [at(L * 0.3, L), 1], [at(L * 0.6, L), 0.85], [L, 1]];
      return {
        layers: [
          { name: "roar", source: { type: "noise", color: "brown" }, filter: { type: "lp", cutoff: r2(300 + 500 * I), q: 0.8 },
            am: { rate: r2(p.range(0.4, 0.8)), depth: 0.35 }, env: sway, gain: r2(-6 + 4 * I) },
          { name: "breath", source: { type: "noise", color: "pink" }, filter: { type: "bp", cutoff: r2(p.range(700, 1100)), q: 0.7 },
            am: { rate: r2(p.range(1.5, 3)), depth: 0.5 }, env: sway, gain: -14 },
          { name: "crackle", source: { type: "crackle", density: r2(25 + 60 * I), decay: 1.5 },
            filter: { type: "hp", cutoff: 1500, q: 0.7 }, env: sway, gain: -2 },
          { name: "embers", source: { type: "crackle", density: r2(200 + 300 * I), decay: 0.6 },
            filter: { type: "hp", cutoff: 5000, q: 0.7 }, env: sway, gain: -14 },
          ...pops,
        ],
        master: ["eq lowcut 40", "normalize -3"],
      };
    },
  },
};

module.exports = { PRESETS };
