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

## Sound designer page

```
node sfx-cli/sfx.js ui                      # opens http://127.0.0.1:5177/ in your browser
node sfx-cli/sfx.js ui --out "D:/MyGame/audio/sfx" --port 5200 --no-open
```

Pick a preset, roll seeds (`N`, arrow keys), turn knobs, stack effects, and press `Space` to play.
Export (`E`) writes the WAV plus its sidecar into the folder shown, never overwriting. Rendering
runs on the local server with the same code as the CLI, so `sfx render` on an exported sidecar
rebuilds the identical file. The address bar holds preset, seed and effects (`#sub_boom/7/reverb hall wet=0.3`),
so a sound can be bookmarked. The server only answers on 127.0.0.1.

Cinematic sounds show a **Layers** panel: every layer of the recipe (sub, crack, saws, air...) gets
mute, solo, gain, pan, tone (moves its filter) and pitch (moves its oscillator). The changes are
written into the exported recipe, so it still re-renders exactly. Layer changes live in the history,
not in the address bar.

**+ Add layer** adds a tone, noise or crackle layer, or your own recording: pick "WAV / MP3 file"
or drop a file on the Layers panel (WAV, MP3, OGG, FLAC; up to 120 s). The browser decodes it, the
server saves it as a WAV in `<export folder>/samples/`. A sample layer has start, trim, length,
attack, fade, filter, drive and reverse; the row's pitch knob changes its speed, like a tape. In a
recipe it is `{ "type": "sample", "file": "samples/x.wav", "trim": 0, "speed": 1, "reverse": false }`,
with the path relative to the recipe. Export and `sfx render -o` copy the samples next to the new
recipe, so it re-renders on its own.

## Cinematic presets

48 kHz 24-bit stereo, layered synthesis, every seed different:
sub_boom, impact_hit, braam, whoosh, cymbal_crash, reverse_cymbal, riser_noise, riser_synth,
riser_shepard (endless-rise illusion), downlifter, tension_drone, glitch_stutter, explosion,
taiko_hit, heartbeat, horror_stinger, ticking_clock, power_down, magic_sparkle, sword_draw,
transition_swell.

## Game presets

Same engine, made for gameplay and menus. Each seed is another take, so a few seeds of a
footstep make a round-robin set. Intensity: soft walk (0) to heavy run (1).

- Menu / UI: ui_click, ui_hover, ui_confirm, ui_back, ui_error, ui_notify, ui_swipe,
  item_pickup, level_up
- Footsteps: footstep_dirt, footstep_grass, footstep_gravel, footstep_snow, footstep_stone,
  footstep_wood, footstep_metal
- Foley: chop_wood, knife_slice, knife_chop, sword_swing, punch_hit, body_fall

```
node sfx-cli/sfx.js gen impact_hit --seed 3 --intensity 0.9 -o hit.wav --play
node sfx-cli/sfx.js gen riser_shepard --length 8 --pitch -3 -o riser.wav
node sfx-cli/sfx.js gen footstep_gravel --count 5 -o steps/gravel.wav   # 5 takes
node sfx-cli/sfx.js presets     # all presets with a one-line description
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
