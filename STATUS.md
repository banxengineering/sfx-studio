# Status

## START HERE (update 2026-12-09, fourth session)

**Milestones 1, 2 and 3 (UI) are built and committed locally (not pushed).** Next: milestone 3b (more cinematic
presets, `layer`/`chain` commands, `analyze`). Waiting on Rudy: his verdict on the UI (screenshots were taken,
he has not used it yet) and on the test sounds in `test-platformer/audio/cinematic/`.

### Milestone 3: UI (built)
- `node sfx-cli/sfx.js ui [--port 5177] [--out folder] [--no-open]`: `sfx-cli/ui/server.js` (Node http, no deps,
  127.0.0.1 only, Host header checked) + `ui/index.html`, `style.css`, `app.js` (no framework, no build).
- Rendering happens on the server with the CLI's code; the page draws, plays (Web Audio), builds fx chains.
  Export calls the CLI's own `writeSound`/`writeCinematic`; verified byte-identical with `sfx render` on the sidecar
  for both engines. Names are sanitized, files never overwritten (_2, _3).
- Page: preset list, seed box + New seed, waveform (stereo lanes when width > 0.05, click to play from a point),
  average spectrum + sub/low/mid/high energy shares, stats chips, notes, knobs (cinematic: length, intensity;
  retro: 12 jsfxr params + wave type + Mutate), effect cards (15 effects, bypass, reorder, remove), export panel,
  history strip (12; a knob drag counts as one entry), URL hash `#preset/seed/fx chain`. Keys: Space, N, arrows, E.
- Refactor: retro logic moved from sfx.js to `engines/retro.js`; `addMasterFx` into `engines/layer.js`; sfx.js
  errors throw `CliError` and it exports its writers. Verified CLI output byte-identical before/after (6 cases).
- Pitch (added after Rudy asked to "adjust frequency"): cinematic `pitch` option (-24..24 semitones) shifts every
  oscillator freq and filter cutoff in the recipe (recipes/cinematic.js `transpose`); CLI `--pitch`, UI Pitch knob.
  pitch 0 output unchanged, recipes still re-render exactly. Retro already had its Pitch knob (p_base_freq).
- Reverse button (Rudy asked): toggle next to Play (key R) appends "reverse" after all effect cards, so reverb
  becomes a reverse swell; saved in exports and in the URL hash. fx.processSound now trims leading silence when a
  chain contains reverse (outputs without reverse unchanged, verified).
- Clear history button (Rudy asked): trash icon at the right of the History strip; keeps the current sound,
  disabled when there is nothing to clear.
- Effects tail room (Rudy: "need room for the effects tail"): recipes take "tail" (extra seconds after "length",
  0..30); the mix gets the room, layers keep their lengths, trailing silence below -60 dB is trimmed (and leading
  silence when master reverses). addMasterFx sets tail from fx.tailSeconds, so CLI --fx and UI effects on cinematic
  sounds ring out (sub_boom + huge reverb: 3 s -> 7.1 s). Recipes without "tail" render unchanged (verified).
  Built-in presets' own master reverb (riser_noise) still has no tail: consider adding one in 3b.
- Effects audit (browser, all 15, both engines): all change the sound and their knobs work. Fixed: reverb card's
  room buttons didn't change size/damp/predelay (huge sounded like hall); picking a room now loads its values.
- Decided against audio/ui (license unchecked, not needed): hand-made SVG knob + canvas drawing.
- Tested with a Playwright script (scratch only, not in repo): knob drag, seeds, add/bypass fx, mutate, wave type,
  export, history restore, play; no console errors. Audio playback itself not heard by Claude.

### Milestone 2 (built)
- `sfx-cli/dsp/fx.js`: reverb (Freeverb, room/hall/plate/huge, lowcut/highcut/predelay), delay (pingpong, tone),
  chorus, distort (tanh/hard/fold), crush, compress (soft knee), limit, eq (RBJ biquads: shelves, peak, cuts),
  lowpass/highpass, pitch (resample), reverse, fade, width, gain, normalize, pad. Strict parsing with usage errors.
- Recipes: layer `fx` lists (run after pan) and `master` use the same effects. Length stays fixed in recipes.
- CLI: `--fx` on gen/render/mutate (retro: stereo 24-bit, stored in sidecar; cinematic: inserted before the
  final limit/normalize of master), `sfx fx in.wav --fx ...` (adds tail room, trims below -60 dB),
  `sfx effects`. `wav.decode` reads 8/16/24/32-bit PCM and float WAVs.
- Presets now use reverb (boom punch layer, riser master). `npm test` runs 35 effect checks
  (EQ within 0.01 dB, reverb decays at size=1, limiter ceiling, error messages).
- Verified: cinematic and retro+fx re-render byte-identical; retro output without fx unchanged.

### Milestone 1 (built)
- `sfx-cli/dsp/`: rng, curve (automation + envelopes, shapes lin/exp/curvature), osc (polyBLEP saw/square,
  sine, triangle, supersaw, 2-op FM, metallic), noise (white/pink/brown, stereo), filter (SVF lp/hp/bp/notch/peak,
  12/24 dB), mix (pan, tanh drive, lookahead limiter, normalize, stats), wav (16/24-bit, any channels).
- `sfx-cli/engines/layer.js`: renders a recipe; master ops for now: gain, normalize, limit. Unknown fx are
  skipped with a note.
- `sfx-cli/recipes/cinematic.js`: presets sub_boom, riser_noise (seeded, `--length`, `--intensity`).
- CLI: `sfx gen sub_boom`, `sfx render x.recipe.json` (exact re-render verified with cmp), presets list both engines.
- Measured: booms >95% energy below 250 Hz; risers had sub mud, fixed with an HP on the swell layer.
- Small deviation from PLAN.md: no env.js; envelopes are curves (dsp/curve.js). Retro code still lives in sfx.js
  (engines/retro.js move not done).

## Earlier handoff (2026-12-09)

### Done this session
- Cloned jsfxr into `jsfxr/` (untouched, gitignored; re-clone from https://github.com/chr15m/jsfxr if missing).
- Built `sfx-cli/sfx.js`: retro sound CLI on jsfxr. Commands gen / render / mutate / presets / params / play; seeds, `--count`, `--set`, `--normalize`, `--play`, `--json`; `.sfxr.json` sidecar with sfxr.me edit link; byte-identical re-render (33/33 presets x seeds tested); auto fixes for clipping, silent pitch floor, NaN samples.
- Global Claude skill `C:\Users\rudy\.claude\skills\sfx\SKILL.md` (workflow, words-to-parameters table, Godot wiring).
- Test sounds in `test-platformer/audio/sfx/`: 18 platformer sounds, 4 risers, 4 booms, all played for Rudy.
- Wrote PLAN.md: second "cinematic" engine (layers, real filters, 48k/24-bit stereo, full FX chain, trailer presets, recipe JSON files), open-source packaging.
- First commit in this repo: see `git log`.

### Rudy's verdicts
- Current sounds "sound almost like 16-bit video game"; wants "Sonic Booms and big movie trailer type sounds": risers, cymbals, transitions, "need higher quality".
- "If you need to modify the overall library, let's do that and then I can make it open source."
- Agreed effects live in our own code, not in jsfxr.

### Open questions (unanswered)
- Which test sounds he liked (jump/coin/hurt/etc. picks) – never answered; moved on to cinematic.
- Any changes to PLAN.md before building.

### Rules for this project
- Write all DSP from scratch from standard techniques. Never copy Vellum (`vellum_dsp`) code: Vellum is his commercial product and this repo goes public.
- Don't modify `jsfxr/`. Don't copy jsfxr Pro.
- Nothing goes to GitHub until Rudy says so.

### Offered, not built
- Everything in PLAN.md (FX chain, layer/chain commands, analyze, cinematic presets, npm packaging, generic skill).
- `npm link` for a global `sfx` command.

### How to test
```
node sfx-cli/sfx.js gen sub_boom --count 3 --seed 1 -o test-platformer/audio/cinematic/sub_boom_{n}.wav --play
node sfx-cli/sfx.js render test-platformer/audio/cinematic/sub_boom_1.recipe.json -o r.wav   # identical (cmp)
node sfx-cli/sfx.js gen coin --play
node sfx-cli/sfx.js gen explosion --count 3 --seed 1 -o test-platformer/audio/sfx/boom_{n}.wav
node sfx-cli/sfx.js render <file>.sfxr.json -o r.wav   # should be byte-identical (cmp)
```
Playback on Windows: `(New-Object Media.SoundPlayer "<file.wav>").PlaySync()` in PowerShell.
