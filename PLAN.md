# Plan: cinematic sound engine for sfx-cli

Status: milestones 1-3, 3a and the 3b presets done (2026-12-09). Next: Rudy tests; then sample layer, layer/chain, analyze. Written 2026-12-09.

## Goal

Rudy wants trailer-grade sounds for his games: risers, sub booms, impacts, braams,
whooshes, cymbal swells, reverse cymbals, downlifters, transitions. Current output
(jsfxr) sounds 8/16-bit. Build a second engine for big, high-quality sounds, keep
jsfxr as the "retro" engine, and ship the whole thing as an open-source repo.

## Why jsfxr can't do it alone

One oscillator, crude 1-pole filters, 32-sample looped noise, mono, ~7 s max,
no reverb/delay/distortion. The lo-fi character is in the synth, not just the
missing effects. Keep it for retro sounds; don't fork or modify `jsfxr/`.

## Architecture

```
sfx-cli/
  sfx.js            CLI entry (existing; add commands)
  engines/retro.js  jsfxr wrapper (move current logic here)
  engines/layer.js  NEW cinematic engine: renders a recipe of layers
  dsp/              NEW, original code, no dependencies
    osc.js          band-limited saw/square (polyBLEP), sine, triangle, FM pair,
                    supersaw (detuned unison), metallic (6 detuned squares, 808-cymbal style)
    noise.js        white / pink / brown, proper PRNG, no looping
    env.js          ADSR + multi-point curves (linear/exp), any length
    filter.js       state-variable filter (LP/HP/BP/notch) with cutoff + resonance automation,
                    biquad shelf/peak EQ
    fx.js           reverb (Freeverb, stereo), echo/ping-pong delay, distortion (tanh/fold),
                    bitcrush, chorus, compressor, limiter, reverse, fade, pitch/stretch (resample)
    mix.js          layers with offset/gain/pan, stereo, normalize, true-peak-ish limiter
    wav.js          WAV writer: 48 kHz, 24-bit stereo (keep 16-bit 44.1 mono for retro)
  recipes/          built-in cinematic presets (JSON)
```

All DSP is written from scratch from standard published techniques (Freeverb is
public domain; SVF, polyBLEP, tanh waveshaping, delay lines are textbook). Do NOT
copy code from Vellum (`vellum_dsp`): Vellum is Rudy's commercial product and this
repo will be public.

## Recipe format (the "project file")

One JSON per sound. Layers render in parallel, then the master chain. Every value
that moves over time takes either a number or a curve `[[t, v], ...]` (seconds).

```json
{
  "engine": "layer", "length": 4.0, "seed": 7,
  "layers": [
    { "name": "sub", "source": { "type": "sine", "freq": [[0,90],[1.2,32]] },
      "env": [[0,0],[0.005,1],[1.5,0]], "gain": -3 },
    { "name": "punch", "source": { "type": "noise", "color": "pink" },
      "filter": { "type": "lp", "cutoff": [[0,8000],[0.3,300]], "q": 0.7 },
      "env": [[0,1],[0.25,0]], "fx": ["distort 0.4"] }
  ],
  "master": ["eq low_shelf 80 +3", "reverb hall size=0.9 wet=0.35", "limit -1"]
}
```

`sfx render recipe.json` → WAV. The recipe is the sidecar, so every sound is
rebuildable. jsfxr sounds can be a layer too (`"source": {"type": "sfxr", ...}`)
so retro + cinematic can mix.

## CLI additions

- `sfx gen <cinematic preset> [--length 4] [--intensity 0..1] [--seed] [--count]`
- `sfx render recipe.json`  (detects engine)
- `sfx fx in.wav --fx "reverb hall 0.4, distort 0.2" -o out.wav`  (process any WAV)
- `sfx layer a.wav b.wav@0.05 ... --fx ... -o out.wav`
- `sfx chain riser.json boom.json --at end` (riser lands exactly on the boom)
- `--fx` option on every command, including retro `gen`

## Cinematic presets (first set)

riser_noise, riser_shepard (endless-rise illusion), riser_synth (supersaw + opening filter),
downlifter, sub_boom, impact_hit (sub + noise + distortion + long tail), braam
(detuned brass-like saws, distortion, LP), whoosh (band-passed noise sweep + stereo pan),
cymbal_crash (metallic osc + HP noise), reverse_cymbal (crash reversed, swell into hit),
transition_swell, tension_drone, glitch_stutter.
Each preset randomizes within musical ranges by seed, like jsfxr presets do.

## Quality checks (Claude can't hear)

- Render stats per sound: peak, RMS/loudness, length, stereo width, DC offset, clipping.
- `sfx analyze file.wav`: spectrum summary (energy in sub/low/mid/high bands) so Claude
  can sanity-check "boom has sub energy", "cymbal is mostly highs".
- Rudy listens and picks; `--play` and auditioning stay the main loop.
- Honest ceiling: synthesis can get close to trailer libraries but those use recorded
  layers. Later option: a `"source": {"type": "sample", "file": ...}` layer for user samples.

## UI (added 2026-12-09, Rudy: "keep it simple but I want our UI to look better than the original")

"The original" = jsfxr's sfxr.me page. Goal: one local page, clearly better looking, no clutter.

- Launch: `sfx ui` starts a tiny local server (Node http, no framework) and opens the browser.
- The page imports the SAME `dsp/`, `engines/layer.js`, `recipes/` modules as the CLI (they are plain JS;
  keep `fs`/`Buffer` out of them), so a sound made in the UI renders identically from the CLI.
- Screen: left = preset list (retro + cinematic) and big "New seed" button; center = waveform + spectrum
  of the current sound, Play (space bar), length / intensity knobs; right = effects as a short stack of
  cards with knobs. Export button writes WAV + recipe/sidecar into a chosen folder.
- Re-render on every change (sounds are short; measure render time, debounce if needed). Playback via the
  plain Web Audio API (no Howler). History strip of the last ~10 sounds to compare and go back.
- Look: dark, calm, one accent color, real knobs/meters, smooth waveform drawing, generous spacing. Design
  for Rudy first; screenshots for him to judge before polishing.
- Controls: audio/ui (audio-ui.dev) headless vanilla primitives IF its license is MIT-compatible (check
  its repo first; site didn't say). Styled audio/ui needs React 19 + Tailwind 4: avoid, too heavy for
  "simple". Fallback: hand-made knob + canvas waveform/spectrum (small).
- Not now: per-layer curve editor (later, maybe audio/ui Plot), Elementary (would be a second engine),
  Howler (Web Audio is enough).

## Milestones

1. DSP core (osc, noise, env, SVF filter, wav 24-bit stereo) + `layer` engine + render. Test: sub_boom, riser_noise.
2. FX chain (reverb, delay, distortion, compressor, limiter, EQ, reverse, fade) + `--fx` + `fx` command.
3. UI (section above): `sfx ui`, presets + seeds + knobs + effects + waveform/spectrum + export. DONE: renders on the
   local server instead of in the page (same result, no bundling), hand-made knobs, audio/ui not used.
3a. UI layer controls (mute/solo, gain, pan, tone, pitch per cinematic layer). DONE.
3b. Cinematic presets (list above; DONE except transition_swell), `layer` and `chain` commands, `analyze`.
4. Update the `sfx` skill (`~/.claude/skills/sfx/SKILL.md`) with the cinematic engine and recipe-writing guidance.
5. Open-source packaging: depend on `jsfxr` from npm (not `../jsfxr`), README for strangers, MIT for our
   code with credit to jsfxr (Unlicense) and sfxr (DrPetter), example sounds, a generic version of the
   skill without Rudy's paths, optional npm publish. Nothing pushed to GitHub until Rudy says so.

## Context

- Current tool works: retro presets, seeds, byte-identical re-render, sfxr.me URL round trip,
  auto fixes (peak scaling, silent pitch floor, NaN samples). See README.md.
- Test sounds: `test-platformer/audio/sfx/` (18 game sounds + 4 risers + 4 booms from jsfxr).
- jsfxr Pro (pro.sfxr.me) is a paid hosted version: same synth plus saved sound packs. Our recipe
  files cover saving; don't copy Pro.
