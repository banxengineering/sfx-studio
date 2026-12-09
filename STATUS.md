# Status

## START HERE (handoff 2026-12-09, tenth session: export/open recipe, docs, first push)

**Pushed** to https://github.com/banxengineering/sfx-studio (public), branch `main`. Rudy OK'd the push.

**Done this session**
- Export panel: WAV / Recipe / Both switch; **Download** saves the choice in one click (E); **Save to folder**
  writes the same choice. Rudy asked for this after editing gunshot and finding no way to keep his edits.
- Recipes carry a `studio` block (whole page state). **Open recipe…** or dropping a .json on the page restores it
  exactly (tested: audio identical after reopen, cinematic and retro; `sfx render` of the download = the WAV).
  Recipes from `sfx gen` open as preset + seed + intensity/pitch/fx (gen now writes those into `info`).
- `sfx gen retro:jump`: the retro preset when a layer preset has the same name (explosion, jump, powerUp).
- Retro engine now uses the npm `jsfxr` 1.4.1 package (byte-identical to the old local clone); `jsfxr/` stays
  ignored and optional. Fresh clone + `npm install` + `npm test` checked.
- Docs: new README with screenshots (`docs/images/`), `docs/studio.md`, `cli.md`, `presets.md` (generated from
  `sfx presets`), `recipes.md`, `architecture.md`, CONTRIBUTING.md, LICENSE. Rudy chose **MIT** and to keep
  PLAN.md / STATUS.md public at the root.

**Next steps**
1. Rudy restarts his UI server (port 5177) and tries Download / Open recipe on his gunshot edit, plus last session's
   untested work (sample layer, reverse tail, Help menu, 118 presets).
2. Animals, crowd, record scratch presets (eighth session's plan below).
3. Screenshots: regenerate with the Playwright script approach in this file if the UI changes (viewport 1600x1000,
   export folder field set to D:/MyGame/audio/sfx so no local paths show).

## Earlier (2026-12-09, ninth session: menu, sample layer, reverse tail, header)

Committed locally, **nothing pushed**. Tree clean. Rudy has not heard or seen any of it yet.

**Done this session**
- 1f7c318 Smaller "+ Add layer" menu: Tones / Noise / Sample headings, two-column grid, hints as tooltips (no scrolling).
- cf59db4 Sample layer: add your own WAV/MP3/OGG/FLAC from the menu or by dropping it on the Layers panel; saved to
  `<export folder>/samples/`; start/trim/length/attack/fade/filter/drive/reverse, pitch knob = speed; export and
  `sfx render -o` copy samples next to the recipe. New `samples.js`, `test/sample.test.js` (in `npm test`).
- d432ca8 Reverse keeps the reverb tail at the END. Rudy: "if you have reverse, you still have to have the reverb
  tail... Don't put it on the front end and still need to be on the back end." The Reverse button now puts `reverse`
  first; the cinematic master moves it to the front (so preset reverbs tail too); retro / `sfx fx` pad after it.
  Saved as a feedback memory.
- d7d1e8c Header: "sfx studio" links home (reloads fresh, first preset); shortcut strip replaced by a **Help** menu
  next to About (keys + tips); one menu open at a time, Esc / click outside closes, `?` opens Help.

**Open questions**: none waiting on Rudy.

**Next steps, in order**
1. Rudy restarts his UI server (port 5177; it runs old code) and tests: sample layer, Reverse + reverb, header/Help,
   and the 118 presets. Tune from his verdicts (all tuning so far is by numbers).
2. Animals, crowd, record scratch presets (plan in the eighth session's step 0b below). New sidebar categories
   "Animals", "Crowd", "Record & tape". Scratch on a sample layer needs a speed curve (UI has only the pitch knob).
3. Older: A/B explosion_rolling vs his reference; seamless loop option (rain, wind, fire, hums); `sfx analyze`.

**Offered, not built / known gaps**
- Waveform thumbnail on sample layers; keeping added layers when switching presets (they are dropped, samples too).
- With Reverse on, metal_hit (and other presets with a master reverb) now swell then decay instead of building to
  the very end; that follows from the tail-at-the-end rule.

**How to test**
- `cd sfx-cli && npm test` (effects + sample tests).
- Own test server, never Rudy's: `node sfx.js ui --port 5190 --no-open --out <scratch>/exp`; stop it by port after.
- Playwright lives in the session scratchpad (`npm i playwright@1.65` in a scratch folder; browsers already in
  `%LOCALAPPDATA%\ms-playwright`). Preset regression: render every preset x seeds 1,7 and hash L/R, compare with a
  `git worktree` of the previous commit (last hash ba0d5725...).

**Details of this session's work**

Rudy: "continue and compact the add layer drop down". Committed locally, **nothing pushed**. He has not tried it.

- **Compact "+ Add layer" menu**: Tones / Noise / Sample headings, two-column grid, hints moved to tooltips.
  213 px tall, no scrolling (was a 360 px scroll box of 12 two-line rows). Noise entries keep the layer names
  "+white noise" etc.
- **Sample layer (next step 0 from the eighth session, built)**: menu entry "WAV / MP3 file…" and drag and drop
  on the Layers panel. The browser decodes (decodeAudioData), resamples to 48 kHz (OfflineAudioContext) and POSTs
  float32 PCM to `/api/sample`. The server saves a 24-bit WAV to `<export folder>/samples/<name>-<hash8>.wav`
  (normalized if the decode overshoots 0 dBFS; max 120 s; 64 MB body cap).
  - Engine: source `{ type: "sample", file, trim, speed (curve), reverse }`, linear-interpolated playback.
    The audio is passed in (`renderRecipe(recipe, { samples })`); `engines/layer.js` never reads files.
  - New `sfx-cli/samples.js`: `load(recipe, dir)` (cached by mtime) and `copy(recipe, from, to)` (never
    overwrites a different file; renames to _2 and points the recipe at it). `writeCinematic` copies samples
    next to the output, then renders from there, so every exported sidecar renders on its own.
  - addLayers: `type: "sample"` accepts only `samples/<name>.wav` (no "..", no absolute paths). Env = short
    attack, flat, linear fade at the end (keeps the sample's own shape). The row's pitch knob = speed.
  - UI controls: start, trim, length, attack, fade, cutoff, reso, drive, filter, reverse.
  - Switching presets drops added layers, sample layers included (same as before).
- **Checked**: new `test/sample.test.js` (15 checks: playback, speed, trim, reverse, silence after end, path
  rejection, pitch -> speed, load, copy) is in `npm test`; all pass. All 118 presets x 2 seeds are byte-identical to
  before. Playwright: WAV via the menu, MP3 dropped on the panel, reverse, export (samples/ folder written),
  no page errors. `sfx render` of the exported sidecar into another folder copies the samples, and the audio is
  byte-identical.
- **Reverse keeps the reverb tail at the END** (Rudy: "if you have reverse, you still have to have the reverb
  tail... not on the front end"). The Reverse button now puts `reverse` FIRST in the chain (was last, which turned
  the tail into a front swell with nothing after). Cinematic: `addMasterFx` moves a reverse to the very front of
  the master, so the preset's own master reverb also tails after it; the existing pad gives room. Retro and
  `sfx fx`: `processSound` pads after the last reverse when reverb/delay follow. Old `#.../reverb..., reverse`
  links still load. Sample-layer reverse is in the source, so effects already come after it. Measured: tails at
  the end on all three paths; presets byte-identical; npm test passes.
- **Rudy must restart his UI server** (port 5177) to get the sample upload and the menu.

## Earlier (2026-12-09, eighth session: full preset library + folding sidebar)

Rudy: "finish all presets and I will then test... if you need to add accordion and collapse do so".
Committed locally, **nothing pushed**. He has not heard any of it yet.

- **68 new presets, 118 total** (26 cinematic, 92 game) + 11 retro. Every preset now has a `category`.
  - Cinematic: reverse_boom, metal_hit, trailer_stomp, suspense_pulse.
  - UI & menus: ui_toggle, ui_slider, ui_typing, ui_purchase, ui_open, ui_countdown.
  - Rewards: powerup, heal, achievement, checkpoint, key_pickup, game_over.
  - Footsteps & movement: jump, land. Combat: sword_clash, shield_block, arrow_shot, arrow_impact, gunshot,
    shotgun, reload, bullet_impact. Magic: fireball, ice_spell, lightning, dark_spell.
  - Sci-fi: laser_blast, teleport, force_field, computer_beeps, alarm, robot_servo, energy_charge, warp_jump,
    scanner, spaceship_hum. Foley: door_slam, chest_open, lever, button_press, crate_break, rock_break,
    mining_hit, dig, bounce, bubble_pop, page_turn, eat_crunch.
  - Environment: rain, wind, thunder, stream, cave_drips, birds, crickets, ocean_waves (not seamless loops).
    Creatures: monster_growl, creature_squeal, slime, insect_buzz, wing_flap. Vehicles: car_engine, jet_flyby, helicopter.
- **Files**: new `recipes/helpers.js` (shared r2/at/hit/chime/grit/burst/wander/scatter/mono/bed; game.js now
  uses it), `recipes/ui.js`, `combat.js`, `scifi.js`, `foley.js`, `world.js`. Categories for older presets: the
  CATEGORY map in cinematic.js. `build()` now clamps curve times that a very short length pushes backwards
  (fixed 0.02 s errors in sub_boom, riser_noise, riser_shepard, taiko_hit, sword_draw; valid curves untouched).
- **UI sidebar**: Cinematic / Game / Retro fold, each category folds (chevron + count). Search box on top
  (`/` focuses, Enter picks the first match, Esc clears; matches name, description, category). Folds are saved
  in localStorage; the category of the current sound opens on start. Collapse-all button. Engine tag shows the
  category ("game · combat · 48 kHz stereo"). CLI `presets` lists by category. Server meta sends `category`.
- **Checked**: all 118 presets x 12 cases (5 seeds, length 0.02/0.15/10, intensity 0/1, pitch +-12): no errors,
  NaN or clipping (only DC readings on 20 ms slices of low rumbles). The 50 old presets are byte-identical.
  Band energy per new preset looked at; gunshot brightened and wind's sub cut after that. npm test passes.
  Playwright: tree, folds, search, Enter, collapse-all, reload persistence, no page errors.
- **Takes**: 2 per new preset in `test-platformer/audio/game/` and `test-platformer/audio/cinematic/`.
- Rudy's old UI server (port 5177, `--out test-platformer/audio/ui`) was still running old server code;
  Claude was not allowed to restart it. **Rudy must restart it** or the sidebar won't group.

- **Late fixes**: (1) app.js no longer crashes when the server sends no categories (an old server process,
  pid 30868 started hidden by an earlier session, kept serving 2 presets; Claude restarted it with Rudy's OK,
  now hidden with `--no-open`). (2) **Effects after a reverse had no tail** (Rudy: reverse_cymbal + max reverb,
  no tail): `addMasterFx` now puts `pad <tail>` after the last reverse when reverb/delay follow it, and the master
  chain keeps output longer than the recipe. reverse_cymbal + huge reverb: 3.4 s -> 11.3 s. Old presets
  byte-identical; reverb/delay/reverse added to all 118 presets: no errors.

### Next steps
0. **Rudy asked (build next): WAV/MP3 upload in "+ Add layer"** (the PLAN's sample layer). Agreed design:
   menu entry "Sample (WAV / MP3)" + drag-drop on the Layers panel; the browser decodes (decodeAudioData:
   wav/mp3/ogg/flac), resamples to 48 kHz (OfflineAudioContext), POSTs PCM to the server; server saves to a
   `samples/` folder; recipe source `{ "type": "sample", "file": "samples/x.wav", "start", "end", "reverse" }`;
   keep fs out of engines/layer.js (sfx.js / server.js load sample data into the recipe before render; CLI
   resolves paths relative to the recipe). Layer controls: usual M/S/gain/pan/tone + start, pitch (resample),
   trim start, fade out, filter, reverse. Export copies the sample next to the recipe. Test: Node render +
   Playwright upload of a WAV and an MP3.
0b. **Rudy asked: animals, crowd, record scratch** (build after the sample layer). Plan, by how well synthesis does them:
   - Good by synthesis: rattlesnake rattle, snake hiss, frog croak (AM pulses), owl hoot, wolf howl (glide +
     vibrato + formants), cat meow (formant glide), cow moo, elephant trumpet, chicken cluck, cricket/bee (done).
     Hard (honest ceiling, sample layer is better): dog bark, horse neigh, human voices.
   - Crowd: applause (dense clap grains: convincing), cheer (formant noise swell + whistles), boo, stadium roar,
     crowd murmur/walla (formant-filtered babble: ok-ish).
   - Record: record_scratch (vinyl back-and-forth: band noise + tone on a fast pitch curve), record_stop /
     tape stop, rewind. Also a `tapestop` effect for any sound, and on a sample layer a scratch = playback-rate
     curve (best version once samples exist).
   New categories in the sidebar: "Animals", "Crowd", "Record & tape".
1. Rudy restarts the UI, tests the presets, gives verdicts; tune from them (tuning so far is by numbers only).
2. Still open from before: A/B explosion_rolling vs his reference; seamless loop option (rain, wind, fire,
   hums); `sfx analyze`; sample layer.

## Earlier (2026-12-09, seventh session: boom replica + more game presets)

"continue polishing", then mid-session Rudy sent a reference boom (`C:\Users\rudy\Downloads\boom explosion example.wav`,
3.1 s, 48 kHz stereo) and asked "can you replicate this?". Committed locally, **nothing pushed**. He has not heard any of it.

- **New cinematic preset `explosion_rolling`**, matched to that reference by measurement (Claude can't hear):
  hit that darkens within ~1.2 s (lowpass 12 kHz -> 200 Hz), flat loudness to ~1.5 s, then a steady fade to silence
  at ~3 s; wide (L/R uncorrelated, all filtered noise, no sine sub); 6-9 random "roll" bursts make the lumpy rumble;
  master: distort, normalize, compress (fast attack so the hit doesn't poke out), short dark reverb.
  Result vs reference: RMS -16.5 vs -15.2 dB, same envelope shape, stereo corr ~0 vs 0.06, bands within ~5-8 dB over
  0-1.5 s. Old `explosion` left as it was. Takes: `test-platformer/audio/cinematic/explosion_rolling_1..3.wav`.
  Comparison scripts (scratchpad, may be gone): analyze.py / cmp.py (band energy over time, envelope, width).
- **6 new Game presets**: coin_collect (metal clink + two-note FM ding), hurt (thud + bitter falling square/saw),
  door_creak (stick-slip saw squeak through resonant bandpass, AM 20-55 Hz, latch click), glass_break (impact, crack,
  ringing FM shards, crackle shatter, late tinkle), water_splash (plunge, rising-sine bubbles, spray, drops),
  fire (brown roar, crackle, embers, random pops; not a seamless loop). Takes in `test-platformer/audio/game/` (2 each).
- **"+ Add layer" has Crackle** (freq knob = density in grains/s, glide moves it). Fixed: turning an added layer's
  filter on now shows its Tone knob right away.
- Checked: all 7 new presets x 11 cases + lengths 0.02..60: no errors, NaN, clipping, DC or notes. Old presets
  byte-identical (sub_boom, footstep_wood, ui_click, explosion, riser_noise). npm test passes. Playwright: new presets
  load, Crackle layer + filter/Tone work, no page errors.

### Next steps
1. Rudy A/B's `explosion_rolling` against his reference and listens to the new game sounds; tune from verdicts.
2. Ideas not built: seamless loop option (fire, drones), "match a reference WAV" as a CLI command (analyze.py ported
   to Node: `sfx analyze`), sample layer.

## Earlier (2026-12-09, sixth session: game + more cinematic presets)

Rudy asked: "we need more cinematic options... and think about games: menu clicks, game errors,
footsteps, chopping, cutting". Built, committed locally, **nothing pushed**. He has not heard any of it yet.

- **New "Game" group** (own sidebar list, `recipes/game.js`, `group: "game"`, merged into cinematic PRESETS):
  ui_click, ui_hover, ui_confirm, ui_back, ui_error (seed picks double buzz or low "dun-dun"), ui_notify,
  ui_swipe, item_pickup, level_up; footstep_dirt/grass/gravel/snow/stone/wood/metal (heel + toe + thump +
  surface texture; intensity = walk..run; each seed = a round-robin take); chop_wood, knife_slice, knife_chop,
  sword_swing, punch_hit, body_fall.
- **9 more cinematic**: explosion, taiko_hit, heartbeat, horror_stinger, ticking_clock, power_down,
  magic_sparkle, sword_draw, transition_swell (was on the PLAN list).
- **New source `crackle`** (dsp/noise.js): sparse noise grains, `density` (grains/s, curve), `decay` (ms),
  `stereo`. Used for gravel, snow, splinters, debris, glitter. Not in the "+ Add layer" menu yet.
- Min length 0.02 s (was 0.1) so clicks can be 80 ms; UI Length knob now goes down to 0.05 s.
- UI: "UI click" naming, engine tag says "game" for game presets. CLI `presets` lists groups.
- Checked: all 31 new presets x 11 cases (5 seeds, length 0.15/10, intensity 0/1, pitch +-12): no errors,
  NaN, clipping or DC; loudness steady across seeds. Old presets byte-identical. npm test passes.
  Playwright: Game list loads (22), presets switch, no page errors.
- Test takes: `test-platformer/audio/game/` (footsteps 4 takes, others 2) and new ones in
  `test-platformer/audio/cinematic/`.
- Tuning was by numbers only (Claude can't hear). Footstep thump lowered on grass/gravel/snow/stone so the
  texture leads. Expect Rudy's verdicts to drive the next round.

### Next steps
1. Rudy listens (UI: restart `node sfx-cli/sfx.js ui`, or the WAVs above) and gives verdicts.
2. Tune from verdicts. Ideas not built: door open/creak, glass break, water splash, fire loop, hurt/damage,
   coin (non-retro), crackle in "+ Add layer".
3. Then the older list below (sample layer, analyze, sfx skill update).

## Earlier handoff (2026-12-09, end of fifth session)

All committed locally, **nothing pushed** (push only when Rudy says so).

### Done this session (commits)
- de80558 Layers panel (mute, solo, gain, pan, tone, pitch per layer) + 10 new cinematic presets
  (impact_hit, braam, whoosh, cymbal_crash, reverse_cymbal, downlifter, riser_synth, riser_shepard,
  tension_drone, glitch_stutter), new `shepard` source, riser_noise reverb tail.
- c609114 Fix: muting every layer kept playing the old sound; a failed render now clears it.
- 87523b9 Sound and Layers side by side (Rudy asked: "you wouldn't know the layers are there unless you scroll").
- a93e3fa "+ Add layer": 11 sources, each with freq, glide, filter, cutoff, reso, attack, decay, start, drive, remove.
- Rudy's words: asked "are the layers working?" (yes, verified each control changes the audio); "how do you add a
  new layer?" -> built it; "do what makes sense then i can test". He has NOT heard or tested the presets or
  add-layer yet.

### Open questions (unanswered)
- Verdicts on the new presets (test takes in `test-platformer/audio/cinematic/`, 2 seeds each, plus
  `riser_noise_tail_1.wav`) and on the older test sounds there.
- Should added layers survive a preset change? (Now: kept on new seed, cleared on preset change.)

### Next steps, in order
1. Rudy tests: restart `node sfx-cli/sfx.js ui` (server code changed), try presets, Layers, + Add layer.
2. Tune presets / UI from his verdicts (Claude can't hear: tuning is by stats, band energy, loudness shapes).
3. PLAN.md 3b rest: sample layer (`"source": {"type": "sample", "file": ...}`), `layer`/`chain` commands, `analyze`.
4. Milestone 4: update the `sfx` skill with the cinematic engine and recipe writing.

### Offered, not built / known gaps
- transition_swell preset (in PLAN list) not built.
- Turning an added layer's filter on doesn't show its Tone knob until the rows rebuild (cutoff knob works).
- Layer edits and added layers are not in the URL hash (by design, like length/intensity/pitch).
- Gain on a layer changes balance, not loudness: master normalizes (boosting one layer makes the sound quieter overall).
- On a ~950 px tall window, presets with 6 layers still need a short scroll; 1920x1080 fits without scrolling.

### How to test
- `node sfx-cli/sfx.js ui` (default port 5177). `npm test` in sfx-cli (36 effect checks).
- Headless checks used this session live in the session scratchpad (may be gone): a preset stress script
  (all presets x seeds/lengths/intensity/pitch: errors, NaN, clipping, DC) and Playwright scripts using
  `playwright-core` + Chromium at `~/AppData/Local/ms-playwright/chromium-1255/chrome-win64/chrome.exe`
  against `sfx ui --port 5199 --no-open`. Rebuild them if needed; keep them out of the repo.

### Fifth session (all tested: Node checks + Playwright in Chromium, no page errors)
- **Late, after Rudy's first look:** (1) fixed: with every layer muted the page kept playing the previous sound;
  a failed render now clears it. (2) Sound and Layers side by side (container query, stage >= 760 px; stacked
  below), waveform/spectrum shrink on short windows. (3) **"+ Add layer"**: menu of 11 sources (sine, triangle,
  saw, square, supersaw, FM, metallic, shepard, white/pink/brown noise). Added layer = orange row with the normal
  M/S/gain/pan/tone/pitch plus its own knobs: freq, glide (st), filter off/lp/hp/bp, cutoff, reso, attack, decay,
  start, drive, and a remove x. Request field `addLayers: [{name, type, color, freq, glide, filter, cutoff, q,
  attack, decay, start, drive}]` -> `cinematic.addLayers` (base gain -6 dB, global pitch applies, recipe length
  grows to fit, max 8). Kept on new seed, cleared on preset change and by Reset layers. Export verified identical.
  Known small gap: turning an added layer's filter on doesn't show its Tone knob until the rows rebuild (use cutoff).
- **Layers panel** (cinematic only, under Sound): one row per recipe layer with name + source type, M (mute),
  S (solo; any solo mutes the others), Gain (-24..+12 dB, added), Pan (added), Tone (semitones on that layer's
  filter cutoffs, only for filtered layers), Pitch (semitones on its oscillator, not for noise). Column headers,
  compact rows, "Reset layers". Edits stay when changing seed (same layer names), reset on preset change,
  live in history snapshots (history label shows "· layers"). NOT in the URL hash (decided: length/intensity/pitch
  aren't either).
- Server: request field `layers: {name: {mute, solo, gain, pan, tone, pitch}}` -> `cinematic.applyLayerEdits`
  after build (after global pitch), before added effects. Exported recipe holds the edited layers (muted ones keep
  `"mute": true`), re-render verified byte-identical. All layers muted -> clear error in the notes line.
- Knob fix: signed knobs draw their arc from 0, not from the middle (matters for Gain -24..+12).
- Layout fixes (older bugs): a full History strip made the page wider than the window (Effects cut off);
  below 1150 px wide the Sound/Layers panels were clipped. Now the page scrolls at narrow widths.
- **10 new cinematic presets** in `recipes/cinematic.js`: impact_hit, braam, whoosh, cymbal_crash, reverse_cymbal
  (crash + reverb, master `reverse`), downlifter, riser_synth, riser_shepard, tension_drone, glitch_stutter.
  Each: 3-6 named layers, intensity and length aware, times clamped so length 0.5..20 s works.
  Checked 11 cases each (5 seeds, length 0.5 and 20, intensity 0/1, pitch +-12): no errors, NaN, clipping or DC.
- New source type `shepard` (dsp/osc.js + engines/layer.js): octave-spaced voices with raised-cosine loudness,
  `speed` in octaves/s (curve, negative = falling), `wave` sine|saw, `low`, `octaves`. Global/layer pitch moves `low`.
- riser_noise now has `tail: 2` so its own reverb rings out (old riser recipes without tail render unchanged).
- Verified unchanged: sub_boom (3 seeds, also with pitch -5) and retro coin are byte-identical to before.

## Fourth session (2026-12-09)

### Added late this session (all in UI, tested in browser with Playwright, no errors)
- Fade in / Fade out knobs (Sound panel, both engines) -> "fade in X, fade out X" appended after effect cards
  and after Reverse; restored from URL hash.
- Auto-pan: new effect `autopan <rate Hz> depth=1 [sweep]` in dsp/fx.js (equal-power; sweep = one pass L->R,
  negative depth R->L) + "Auto-pan" effect card.
- About button (top right): links to https://banxmusic.com and https://banxengineering.com (new tab).
- Retro knob row wraps to 2 rows and the Sound panel scrolls; fine for now, maybe tidy later.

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
