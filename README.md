# Sound Designer

Retro game sound effects from the command line, for Godot (or any engine).

- `jsfxr/` is an untouched copy of https://github.com/chr15m/jsfxr (public domain). It holds the synth engine and the browser editor (`jsfxr/index.html`, also online at https://sfxr.me).
- `sfx-cli/sfx.js` is the command-line tool built on that engine. Claude uses it through the `sfx` skill in `~/.claude/skills/sfx/`.

## Quick start

```
node sfx-cli/sfx.js gen coin -o "D:/MyGame/audio/sfx/coin.wav" --play
node sfx-cli/sfx.js gen explosion --count 4 -o "D:/MyGame/audio/sfx/boom_{n}.wav"
node sfx-cli/sfx.js gen laser --set base_freq=0.25 --set wave_type=saw -o laser.wav
node sfx-cli/sfx.js mutate coin.sfxr.json --count 3
node sfx-cli/sfx.js render coin.sfxr.json --set sound_vol=0.4
node sfx-cli/sfx.js render "https://sfxr.me/#34T6Pk..." -o tweaked.wav
node sfx-cli/sfx.js params      # every parameter and what it does
node sfx-cli/sfx.js help
```

To type plain `sfx` from anywhere, run `npm link` once inside `sfx-cli/`.

## What you get per sound

- `name.wav`: 16-bit mono 44.1 kHz. Godot imports it automatically.
- `name.sfxr.json`: the exact parameters and seed, plus a `url` to open the sound in the sfxr.me editor. `sfx render name.sfxr.json` rebuilds the WAV byte for byte.

## Tweaking by ear

1. Open the `url` from the sidecar (or the "edit:" line the tool prints) in a browser.
2. Move the sliders until it sounds right.
3. Copy the page URL and run `sfx render "<url>" -o name.wav`.

## Fixes the tool applies automatically

- Peaks above full scale are scaled down to 0.95 instead of clipping (jsfxr presets often overshoot). `--normalize` brings every sound to that same level.
- A pitch floor (`p_freq_limit`) above the start pitch makes sfxr go silent; the tool lowers the floor and says so.
- Rare invalid samples from extreme `random` sounds are silenced.

Each fix shows up as a `note:` line and in the sidecar's `notes`.
