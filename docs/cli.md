# Command line

Run the commands from `sfx-cli/` as `node sfx.js ...`, or anywhere as `sfx ...` after `npm link`.
`sfx help` prints a short version of this page.

## Commands

### `sfx gen <preset>`

Makes a new sound from a preset.

```sh
sfx gen impact_hit -o hit.wav
sfx gen impact_hit --seed 7 --intensity 0.9 --pitch -3 --length 5 -o hit.wav
sfx gen footstep_wood --count 6 -o "steps/wood_{n}.wav"
sfx gen laser --set base_freq=0.25 --set wave_type=saw -o laser.wav
```

- Layered presets (cinematic and game) take `--length`, `--intensity` and `--pitch`.
- Retro presets take `--set` and `--vol`. Run `sfx params` for the parameter list.
- `explosion`, `jump` and `powerUp` exist as both layered and retro presets. The layered one wins;
  write `retro:jump` to get the 8-bit one.
- Retro aliases: `coin`, `pickup`, `laser`, `shoot`, `boom`, `hit`, `blip`, `select`.

### `sfx render <source>`

Renders a sound from a recipe (`.recipe.json`), a retro sidecar (`.sfxr.json`), an
[sfxr.me](https://sfxr.me) link or a jsfxr base58 code.

```sh
sfx render hit.recipe.json -o hit.wav
sfx render coin.sfxr.json --set sound_vol=0.4
sfx render "https://sfxr.me/#34T6Pk..." -o tweaked.wav
```

The output is byte-identical to the original WAV. If the recipe uses sample layers, the samples
are copied next to the new file so the new recipe also renders on its own.

### `sfx mutate <file.sfxr.json | url>`

Retro only: small random changes to an existing sound. `--amount N` runs N mutate passes.

```sh
sfx mutate coin.sfxr.json --count 3
```

### `sfx fx <in.wav> --fx "..."`

Runs an effects chain on any WAV file. Room for reverb and delay tails is added, then trimmed.
`--no-tail` keeps the original length.

```sh
sfx fx door.wav --fx "reverb hall wet=0.4, eq lowcut 120" -o door_hall.wav
```

### Lists and helpers

| Command | What it does |
|---|---|
| `sfx presets` | every preset with a one-line description |
| `sfx effects` | every effect and its options |
| `sfx params` | every retro parameter, its range and what it does |
| `sfx play <file.wav>` | plays a WAV (Windows, macOS, Linux) |
| `sfx ui [--port 5177] [--out folder] [--no-open]` | opens the studio page, see [studio.md](studio.md) |

## Options

| Option | What it does |
|---|---|
| `-o, --out PATH` | output `.wav` path, or a folder. `{n}` numbers the files with `--count`; without it, `_1`, `_2`... is added. |
| `--count N` | make N variations, each with its own seed |
| `--seed N` | repeatable result |
| `--length S` | layered presets: length in seconds |
| `--intensity N` | layered presets: 0 (gentle) to 1 (huge), default 0.6 |
| `--pitch N` | layered presets: shift every frequency by N semitones (-24 to 24) |
| `--set key=val` | retro: set a parameter (`p_` prefix optional), e.g. `--set base_freq=0.2` |
| `--vol N` | retro: volume 0 to 1 |
| `--fx "a, b, ..."` | add effects. Layered: added to the recipe's master chain. Retro: makes the WAV stereo 24-bit. |
| `--amount N` | mutate strength (number of passes) |
| `--normalize` | bring every sound to the same peak (0.95) |
| `--play` | play each sound after writing it |
| `--json` | print the results as JSON |
| `--no-sidecar` | skip the `.recipe.json` / `.sfxr.json` file |

## Effects

Effects are written as a comma-separated chain and run left to right. `sfx effects` prints this list.

| Effect | Syntax |
|---|---|
| reverb | `reverb [room\|hall\|plate\|huge] wet=0.3 size=0..1 damp=0..1 predelay=ms lowcut=120 highcut=10000 width=1` |
| delay | `delay <ms> fb=0.35 wet=0.3 tone=5000 [pingpong]` |
| chorus | `chorus [mix 0..1] rate=0.8 depth=3` |
| distort | `distort <0..1> type=tanh\|hard\|fold mix=1 tone=<lowpass Hz>` |
| crush | `crush <bits> down=<sample-hold factor>` |
| compress | `compress <threshold dB> <ratio> attack=10 release=120 knee=6 makeup=<dB\|auto>` |
| limit | `limit <ceiling dB, default -1> release=80` |
| eq | `eq low_shelf\|high_shelf\|peak\|lowcut\|highcut <Hz> [gain dB] q=...` |
| lowpass / highpass | `lowpass <Hz> q=0.707 slope=12\|24` |
| pitch | `pitch <semitones>` (tape style: also changes the length) |
| reverse | `reverse` |
| fade | `fade in\|out <seconds>` |
| width | `width <0 mono .. 1 same .. 2 wide>` |
| autopan | `autopan <rate Hz> depth=1 [sweep]` |
| gain | `gain <dB>` |
| normalize | `normalize <peak dB, default -1>` |
| pad | `pad <seconds>` (adds silence at the end) |

Put `reverse` before reverb or delay to keep the tail at the end of the reversed sound.

## Automatic fixes

The tool fixes a few common problems and tells you with a `note:` line (also stored in the sidecar):

- Peaks above full scale are scaled down to 0.95 instead of clipping.
- A retro pitch floor above the start pitch would make jsfxr go silent; the floor is lowered.
- Rare invalid samples from extreme retro `random` sounds are silenced.
