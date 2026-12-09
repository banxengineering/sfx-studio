# Status

## START HERE (update 2026-12-09, later session)

**Milestone 1 is built (not committed yet).** Waiting on Rudy's verdict on the six test sounds in
`test-platformer/audio/cinematic/` (sub_boom_1..3, riser_noise_1..3, all played for him).
Next: milestone 2 (FX chain: reverb, delay, distortion, compressor, EQ, reverse, fade, `--fx`, `fx` command).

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
