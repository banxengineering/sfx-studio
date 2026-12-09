# The studio

`sfx ui` starts a small local server and opens the studio in your browser.

```sh
sfx ui                                   # http://127.0.0.1:5177/
sfx ui --out "D:/MyGame/audio/sfx"       # default folder for Save to folder and uploaded samples
sfx ui --port 5200 --no-open
```

The server only answers on 127.0.0.1. Sounds render on it with the same code as the command line,
so a sound saved from the page and the same recipe rendered with `sfx render` are byte-identical.

![The studio](images/ui-cinematic.png)

## Sounds

The left side lists every preset by group and category. Type in the search box (or press `/`) to filter.
The header above the waveform shows the engine, the category and the format.

- **Seed.** `N` or **New seed** rolls a random seed; `←` and `→` step through seeds. Each seed is a different take.
- **Waveform and spectrum.** Click the waveform to play from that point. The four meters show how much
  energy sits in the sub, low, mid and high bands.
- **Reverse.** Plays the sound backwards. It runs before the effects, so a reverb still tails out at the end.
- **Auto-play.** Plays every new render.
- **History.** The strip at the bottom keeps recent renders. Click one to go back to it.

## Sound panel

Layered presets have Length, Intensity, Pitch, Fade in and Fade out. Retro presets have the main
jsfxr knobs (pitch, slide, envelope, filters, vibrato, duty, repeat, volume), a wave picker and
**Mutate** for small random variations. Double-click a knob to reset it.

## Layers

![Layers panel with the Add layer menu](images/ui-layers.png)

Layered sounds show each layer of the recipe. Every row has mute (M), solo (S), gain, pan,
tone (moves the layer's filter) and pitch (moves its oscillator).

**+ Add layer** adds a new layer:

- **Tones:** sine, triangle, saw, square, supersaw, FM, metallic, Shepard (endless rise).
- **Noise:** white, pink, brown, crackle.
- **Sample:** your own WAV, MP3, OGG or FLAC (up to 120 s). You can also drop the file on the panel.

A sample layer has start, trim, length, attack, fade, filter, drive and reverse; its pitch knob changes
the playback speed, like tape. Uploaded audio is saved as a WAV in `<export folder>/samples/`.

**Reset layers** undoes every layer change and removes added layers. Switching presets also drops them.

## Effects

**+ Add** puts an effect card on the stack: reverb, delay, chorus, distortion, bitcrush, compressor,
limiter, EQ, filters, pitch, width, autopan and more. They run top to bottom. Each card can be turned
off, moved up or down, or removed. See [cli.md](cli.md#effects) for what each option does.

## Export

![Export panel](images/ui-export.png)

1. Pick **WAV**, **Recipe** or **Both**. The choice is remembered.
2. Set the name.
3. Press **Download** (or `E`). The browser saves the files straight away.

**Save to folder** writes the same choice into the folder below it, which can be your game's
`audio/sfx` folder. It never overwrites; it adds `_2`, `_3` and so on.

Your browser may ask once whether the site can download several files, when you pick Both.

## Open a recipe

**Open recipe…** loads a `.recipe.json` or `.sfxr.json`. You can also drop the file anywhere on the page.

Recipes saved by the studio store everything you changed: preset, seed, knobs, layer edits, added
layers and effects. Opening one brings the sound back exactly, ready to keep editing.
Recipes made with `sfx gen` open as their preset, seed, intensity, pitch and effects.

Sample layers point at `samples/` in the export folder, so keep that folder with your recipes.

## Address bar

The address holds the preset, seed and effects, for example `#sub_boom/7/reverb hall wet=0.3`.
Bookmark it to come back to a sound. Layer edits are not in the address; save a recipe to keep those.

## Keyboard

| Key | Action |
|---|---|
| `Space` | play / stop |
| `N` | new seed |
| `←` `→` | previous / next seed |
| `R` | reverse |
| `E` | download |
| `/` | search sounds |
| `?` | help |
| `Esc` | close menus |
