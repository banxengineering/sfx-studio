# Recipes

Every layered sound is a recipe: a JSON file listing layers that play at the same time, followed by a
master effects chain. `sfx gen` writes one next to each WAV as `name.recipe.json`. You can edit it by
hand, or write one from scratch, and render it:

```sh
sfx render my_sound.recipe.json -o my_sound.wav
```

The same recipe always renders the same WAV, byte for byte.

## A small example

```json
{
  "engine": "layer",
  "length": 3,
  "seed": 7,
  "layers": [
    {
      "name": "sub",
      "source": { "type": "sine", "freq": [[0, 90], [1.2, 32]] },
      "env": [[0, 0], [0.005, 1], [1.5, 0, -4]],
      "drive": 0.3,
      "gain": -3
    },
    {
      "name": "punch",
      "source": { "type": "noise", "color": "pink" },
      "filter": { "type": "lp", "cutoff": [[0, 8000], [0.3, 300]], "q": 0.7, "slope": 24 },
      "env": [[0, 1], [0.25, 0]]
    }
  ],
  "master": ["reverb hall wet=0.3", "limit -1"]
}
```

A falling sine for the sub, a burst of pink noise whose filter closes fast for the punch, then a hall
reverb and a limiter.

## Top level

| Key | Meaning | Default |
|---|---|---|
| `engine` | always `"layer"` | |
| `length` | length in seconds. Leave room for reverb tails. | |
| `seed` | seeds every random part (noise, detune, crackle) | 0 |
| `rate` | sample rate | 48000 |
| `bits` | 16 or 24 | 24 |
| `layers` | list of layers, see below | |
| `master` | effects chain run on the mix, as a list of strings | none |

`sfx gen` also writes an `info` block (preset, loudness stats), and the studio adds a `studio` block
with its own settings so **Open recipe** can restore them. Both are ignored when rendering.

## Curves

Any value that can move over time takes either a number or a curve: a list of `[time, value]`
points, with time in seconds.

```json
"freq": [[0, 90], [1.2, 32]]
"env":  [[0, 0], [0.005, 1], [1.5, 0, -4]]
```

An optional third value shapes the segment that starts at that point:

- `"lin"`: a straight line.
- `"exp"`: constant ratio, the natural choice for frequencies. Both ends must be above 0.
- a number: curvature. 0 is straight, below 0 starts fast and slows down (`-4` is a natural decay),
  above 0 starts slow and speeds up (`3` is a riser that builds late).

Before the first point the curve holds the first value; after the last point, the last value.
Frequencies and filter cutoffs move exponentially by default.

## Layers

| Key | Meaning |
|---|---|
| `name` | label, shown in the studio's Layers panel |
| `source` | what makes the sound, see below |
| `offset` | start time in seconds (default 0) |
| `length` | layer length in seconds (default: to the end) |
| `filter` | one filter or a list: `{ "type": "lp", "cutoff": 800, "q": 0.7, "slope": 12 }`. Types: `lp`, `hp`, `bp`, `notch`, `peak`. Slope 12 or 24. |
| `drive` | saturation, 0 to 1 (curve) |
| `am` | tremolo: `{ "rate": 4, "depth": 0.5 }` (both curves) |
| `env` | volume envelope, a curve from 0 to 1 |
| `gain` | level in dB (curve) |
| `pan` | -1 left to 1 right (curve) |
| `fx` | effects chain for this layer only, run after pan |
| `mute` | `true` to silence the layer |

## Sources

| Type | Options |
|---|---|
| `sine`, `triangle`, `saw` | `freq` (Hz, curve), `phase` |
| `square` | `freq`, `pw` pulse width (curve, 0.5 = square) |
| `supersaw` | `freq`, `voices`, `detune`, `spread`: detuned unison saws |
| `fm` | `freq`, `ratio`, `index` (curves): two-operator FM |
| `metallic` | `freq`: six detuned squares, cymbal and bell tones |
| `shepard` | `low` (Hz), `octaves`, `speed` (octaves per second, curve), `wave` (`sine` or `saw`): endless rise |
| `noise` | `color` (`white`, `pink`, `brown`), `stereo` (default true) |
| `crackle` | `density` (grains per second, curve), `decay` (ms), `stereo`: fire, vinyl, gravel |
| `sample` | `file`, `trim` (seconds skipped), `speed` (curve, 2 = an octave up), `reverse` |

### Sample layers

```json
{ "name": "door", "source": { "type": "sample", "file": "samples/door.wav", "trim": 0.1, "speed": 1, "reverse": false } }
```

`file` is relative to the recipe; keep samples in a `samples/` folder next to it. `sfx render -o` and the
studio's Save to folder copy the samples next to the new recipe, so it keeps rendering on its own.

## Effects

`master` and a layer's `fx` take a list of effect strings, or one comma-separated string:

```json
"master": ["reverse", "reverb huge wet=0.4", "eq lowcut 40", "limit -1"]
```

The effect list and options are in [cli.md](cli.md#effects). Effects run in order. Put `reverse` before a
reverb to get a reversed sound whose tail still rings out at the end.

## Retro sidecars

Retro sounds are saved as `name.sfxr.json` instead: the jsfxr parameters (`params`), the `seed`, any
`fx` chain, and a `url` that opens the sound in [sfxr.me](https://sfxr.me). `sfx render` rebuilds the
WAV from it, and you can paste an edited sfxr.me link back into `sfx render` as well.
