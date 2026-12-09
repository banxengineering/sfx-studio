# sfx studio

Make sound effects for your game from the command line or in your browser.
Trailer hits, risers and whooshes, footsteps, UI clicks, spells, weapons, weather and classic 8-bit blips:
129 presets, and every seed gives you a new take.

![sfx studio: the impact_hit preset with its layers, effects and export panel](docs/images/ui-cinematic.png)

- **Two engines.** A layered synth for big, modern sounds (48 kHz, 24-bit stereo) and the jsfxr
  synth for retro 8-bit sounds (44.1 kHz, 16-bit mono).
- **Seeds, not samples.** Every sound is built from a preset plus a seed. Roll seeds until one fits,
  or use `--count 5` to make a round-robin set.
- **Recipes you can rebuild.** Next to every WAV goes a small JSON recipe. `sfx render` rebuilds the
  WAV from it byte for byte, and the studio opens it again with all your edits.
- **An effects chain.** Reverb, delay, chorus, distortion, bitcrush, compressor, limiter, EQ, filters,
  pitch, reverse, fades, stereo width and autopan, on any sound or any WAV.
- **Local and dependency-light.** Plain Node.js. The only package is jsfxr. The studio page runs on
  your own machine and only answers on 127.0.0.1.

## Listen

Twelve sounds made with sfx studio. Open a link to play it.

| Sound | Listen | Recipe | Made with |
|---|---|---|---|
| Trailer impact | [impact_hit.mp3](examples/impact_hit.mp3) | [json](examples/impact_hit.recipe.json) | `sfx gen impact_hit --seed 7` |
| Braam | [braam.mp3](examples/braam.mp3) | [json](examples/braam.recipe.json) | `sfx gen braam --seed 3` |
| Synth riser | [riser_synth.mp3](examples/riser_synth.mp3) | [json](examples/riser_synth.recipe.json) | `sfx gen riser_synth --seed 5` |
| Whoosh | [whoosh.mp3](examples/whoosh.mp3) | [json](examples/whoosh.recipe.json) | `sfx gen whoosh --seed 4` |
| Gravel footstep | [footstep_gravel.mp3](examples/footstep_gravel.mp3) | [json](examples/footstep_gravel.recipe.json) | `sfx gen footstep_gravel --seed 3` |
| Menu confirm | [ui_confirm.mp3](examples/ui_confirm.mp3) | [json](examples/ui_confirm.recipe.json) | `sfx gen ui_confirm --seed 2` |
| Level up | [level_up.mp3](examples/level_up.mp3) | [json](examples/level_up.recipe.json) | `sfx gen level_up --seed 4` |
| Sword clash | [sword_clash.mp3](examples/sword_clash.mp3) | [json](examples/sword_clash.recipe.json) | `sfx gen sword_clash --seed 6` |
| Gunshot | [gunshot.mp3](examples/gunshot.mp3) | [json](examples/gunshot.recipe.json) | `sfx gen gunshot --seed 3` |
| Fireball | [fireball.mp3](examples/fireball.mp3) | [json](examples/fireball.recipe.json) | `sfx gen fireball --seed 8` |
| Rain | [rain.mp3](examples/rain.mp3) | [json](examples/rain.recipe.json) | `sfx gen rain --seed 2` |
| Retro coin | [retro_coin.mp3](examples/retro_coin.mp3) | [json](examples/retro_coin.sfxr.json) | `sfx gen retro:pickupCoin --seed 5` |

## Install

You need [Node.js](https://nodejs.org/) 16 or newer.

```sh
git clone https://github.com/banxengineering/sfx-studio.git
cd sfx-studio/sfx-cli
npm install
npm link        # optional: puts the `sfx` command on your PATH
```

Without `npm link`, use `node sfx.js` instead of `sfx` in the examples below.

## Open the studio

```sh
sfx ui
```

This opens `http://127.0.0.1:5177/` in your browser. Pick a sound on the left and press `Space` to play it.
Press `N` for a new seed, turn the knobs, stack effects, then press **Download** (or `E`).

![Footstep gravel with a reverb, EQ and compressor chain](docs/images/ui-game.png)

What you can do on the page:

- **Shape the sound.** Length, intensity, pitch and fades for every preset. Retro sounds get the main
  jsfxr knobs, a wave picker and Mutate.
- **Edit layers.** Layered sounds show every layer (sub, crack, body, tail...) with mute, solo, gain, pan,
  tone and pitch. **+ Add layer** adds a tone, a noise or your own WAV/MP3 recording.
- **Stack effects.** Effects run top to bottom. Reverse goes first, so reverb tails still ring out at the end.
- **Export.** Choose WAV, Recipe or Both and press **Download**. **Save to folder** writes the same files
  into a folder of your choice, such as your game's `audio/sfx` folder, and never overwrites a file.
- **Open a recipe.** **Open recipe…** (or dropping a `.json` on the page) brings a saved sound back,
  edits and all.

<p>
  <img src="docs/images/ui-layers.png" alt="The Layers panel with the + Add layer menu open" width="49%">
  <img src="docs/images/ui-export.png" alt="The Export panel: WAV, Recipe or Both, Download and Save to folder" width="27%">
</p>

The full guide is in [docs/studio.md](docs/studio.md).

## Use the command line

```sh
sfx gen impact_hit -o hit.wav --play                 # one sound, then play it
sfx gen footstep_gravel --count 5 -o steps/gravel.wav  # five takes: gravel_1.wav ... gravel_5.wav
sfx gen riser_shepard --length 8 --pitch -3 -o riser.wav
sfx gen sub_boom --intensity 0.9 --fx "reverb huge wet=0.3" -o boom.wav
sfx gen coin --seed 42 -o coin.wav                   # retro 8-bit
sfx render hit.recipe.json -o hit_again.wav          # rebuild a sound from its recipe
sfx fx voice.wav --fx "pitch -5, distort 0.3, reverb hall" -o monster.wav
sfx presets                                          # every preset, with a one-line description
```

Every command and option is in [docs/cli.md](docs/cli.md).

## Presets

| Group | Presets | Examples |
|---|---|---|
| Cinematic | 26 | `sub_boom`, `impact_hit`, `braam`, `whoosh`, `riser_shepard`, `reverse_cymbal`, `tension_drone`, `horror_stinger` |
| Game | 92 | `ui_click`, `ui_confirm`, `level_up`, `footstep_wood`, `sword_clash`, `gunshot`, `fireball`, `rain`, `monster_growl`, `jet_flyby` |
| Retro | 11 | `pickupCoin`, `laserShoot`, `explosion`, `powerUp`, `hitHurt`, `jump`, `blipSelect` |

The full list, by category, is in [docs/presets.md](docs/presets.md).

![A retro jsfxr sound with its knobs](docs/images/ui-retro.png)

## What you get for each sound

| File | What it is |
|---|---|
| `name.wav` | The sound. Layered sounds: 48 kHz, 24-bit stereo. Retro sounds: 44.1 kHz, 16-bit mono (stereo 24-bit once effects are added). |
| `name.recipe.json` | Layered sounds: the full layer recipe, editable by hand. |
| `name.sfxr.json` | Retro sounds: the jsfxr parameters, the seed and an [sfxr.me](https://sfxr.me) link to tweak it in jsfxr's own editor. |

The recipe format is documented in [docs/recipes.md](docs/recipes.md). You can write your own sounds
in it from scratch.

## Using the sounds in Godot

Export into your project, for example `res://audio/sfx/`. Godot imports WAV files on its own.

```gdscript
@onready var hit: AudioStreamPlayer = $Hit   # stream = res://audio/sfx/impact_hit_7.wav

func _on_enemy_hit() -> void:
    hit.pitch_scale = randf_range(0.95, 1.05)   # a little variation each time
    hit.play()
```

For footsteps, export a few seeds and pick one at random each step, or use an `AudioStreamRandomizer`.
The files are plain WAVs, so Unity, Unreal, GameMaker and the web work the same way.

## Docs

- [docs/studio.md](docs/studio.md): the browser studio, panel by panel
- [docs/cli.md](docs/cli.md): every command and option
- [docs/presets.md](docs/presets.md): all 129 presets
- [docs/recipes.md](docs/recipes.md): recipe format, layer sources, curves and effects
- [docs/architecture.md](docs/architecture.md): how the code is laid out
- [CONTRIBUTING.md](CONTRIBUTING.md): running the tests and adding presets

## Credits

- The retro engine is [jsfxr](https://github.com/chr15m/jsfxr) by Chris McCormick, a port of
  [sfxr](https://www.drpetter.se/project_sfxr.html) by DrPetter. jsfxr is released into the public domain (Unlicense).
- The layered engine, the effects and the studio are written from scratch for this project from
  standard published techniques (polyBLEP oscillators, state-variable filters, Freeverb-style reverb).

## License

[MIT](LICENSE)
