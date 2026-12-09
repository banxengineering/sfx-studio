# Architecture

Everything lives in `sfx-cli/`. It is plain Node.js (CommonJS) with one dependency, the `jsfxr` package.

```
sfx-cli/
  sfx.js              CLI entry: argument parsing, commands, WAV + sidecar writers
  samples.js          loads and copies the WAV files that sample layers use
  engines/
    retro.js          jsfxr wrapped with seeds, parameter fixes and the effects chain
    layer.js          the layered engine: renders a recipe (layers + master chain)
  dsp/                all signal processing, written from scratch, no dependencies
    osc.js            polyBLEP saw/square, sine, triangle, supersaw, FM, metallic, Shepard
    noise.js          white / pink / brown noise and crackle
    filter.js         state-variable filter (lp, hp, bp, notch, peak), 12 or 24 dB/oct
    curve.js          automation curves: [[t, v, shape], ...]
    fx.js             the effects (Freeverb reverb, delay, chorus, distortion, compressor, EQ, ...)
    mix.js            pan, drive, stats (peak, RMS, stereo width)
    rng.js            seeded PRNG (mulberry32) and seed derivation
    wav.js            16/24-bit WAV encode and decode
  recipes/            the presets
    cinematic.js      cinematic presets, categories, addLayers / applyLayerEdits for the studio
    game.js, ui.js, combat.js, scifi.js, foley.js, world.js
    helpers.js        shared building blocks (hit envelopes, chimes, noise bursts)
  ui/                 the studio
    server.js         local HTTP server (127.0.0.1 only), renders with the same engines
    index.html, app.js, style.css
  test/               effect and sample-layer tests (npm test)
```

## How a sound is made

1. **A preset builds a recipe.** Each preset is a `build(p, L, I)` function. `p` is a seeded picker,
   `L` the length and `I` the intensity. It returns plain numbers only, so the recipe saved next to the
   WAV renders the same sound later.
2. **The layer engine renders it.** For each layer: source, then filters, drive, envelope with tremolo
   and gain, then pan, then the layer's own effects. Layers are summed, then the master chain runs.
3. **The writer saves it.** `sfx.js` encodes the WAV and writes the recipe next to it.

Retro sounds take a shorter path: jsfxr renders the parameters, `engines/retro.js` fixes peaks and
silent settings, and an optional effects chain turns the result into stereo 24-bit.

## The studio

`sfx ui` starts `ui/server.js`. The page only draws, plays and sends settings. Every render happens
on the server with the same code the CLI uses, so a sound from the page and `sfx render` of its recipe
are byte-identical. Uploaded audio is decoded in the browser, then saved by the server as a WAV under
`<export folder>/samples/`.

## Rules the code keeps

- **Repeatable.** The same recipe and seed always give the same bytes. Randomness only comes from
  `dsp/rng.js`, seeded from the recipe.
- **Recipes are data.** `engines/layer.js` never reads files; sample audio is passed in.
- **No overwrites from the studio.** Save to folder adds `_2`, `_3` instead.
- **Original DSP.** Everything in `dsp/` is written for this project from standard published
  techniques. jsfxr is used as a package and not modified.
