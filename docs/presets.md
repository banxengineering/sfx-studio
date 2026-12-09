# Presets

129 presets: 26 cinematic, 92 game and 11 retro. Every seed is a new take, so `--count 5` gives five variations of the same idea.

This list comes from `sfx presets`, which always prints the current set.

## Retro

8-bit sounds from the jsfxr synth, 44.1 kHz 16-bit mono. Aliases: `coin`, `pickup`, `laser`, `shoot`, `boom`, `hit`, `blip`, `select`.

`explosion`, `jump` and `powerUp` also exist as layer-engine presets, and those win. Add `retro:` to get the 8-bit one: `sfx gen retro:jump`.

`pickupCoin` · `laserShoot` · `explosion` · `powerUp` · `hitHurt` · `jump` · `blipSelect` · `synth` · `tone` · `click` · `random`

## Cinematic

Trailer-style layered synthesis, 48 kHz 24-bit stereo. `--intensity` goes from gentle (0) to huge (1).

### Hits & booms

| Preset | Sound |
|---|---|
| `sub_boom` | deep trailer sub drop: falling sine, punchy noise hit, long rumble tail |
| `impact_hit` | big trailer hit: dropping body, sub, crack and metal ring into a huge tail |
| `braam` | low brassy trailer blast: detuned saws, filter swell, heavy drive |
| `cymbal_crash` | crash cymbal: bright metal wash with a long shimmering decay |
| `explosion` | explosion: bright blast darkening into debris and a long rumble |
| `explosion_rolling` | big rolling explosion: hit darkens fast into a wide, lumpy low rumble |
| `taiko_hit` | huge war drum: deep bending membrane in a big hall |
| `metal_hit` | trailer metal slam: huge steel clang over a sub, ringing out in a hall |
| `trailer_stomp` | trailer stomp + clap: heavy kick thump and a wide hand clap in a big room |

### Risers & transitions

| Preset | Sound |
|---|---|
| `riser_noise` | rising noise sweep with speeding pulses, lands hard at the end |
| `whoosh` | fast pass-by: noise sweep up and down, panning across the stereo field |
| `reverse_cymbal` | reversed crash: swells up and stops dead, lead-in for a hit |
| `downlifter` | falling sweep: noise and tone dropping away into a rumble |
| `riser_synth` | supersaw riser: pitch climbs while the filter opens, lands at the end |
| `riser_shepard` | endless-rise illusion: tension that keeps climbing and speeding up |
| `transition_swell` | scene-change swell: a chord and air growing in, then cut |
| `reverse_boom` | reversed boom: a hit's tail sucked backwards into a sudden stop |

### Tension & horror

| Preset | Sound |
|---|---|
| `tension_drone` | dark sustained bed: low saws, clashing notes, slow pulse and shimmer |
| `heartbeat` | tense heartbeat: low lub-dub thumps, faster with intensity |
| `horror_stinger` | jump-scare stinger: screeching string cluster over a sub hit |
| `ticking_clock` | countdown clock: tick-tock with a low pulse, faster with intensity |
| `suspense_pulse` | suspense bed: low pulsing bass and ticks that build slowly (intensity = faster) |

### Cinematic fx

| Preset | Sound |
|---|---|
| `glitch_stutter` | digital stutter: gated slices jumping pitch, bitcrushed, with echoes |
| `power_down` | machine power-down: clunk, then a whine sliding down to nothing |
| `magic_sparkle` | magic spell / sparkle: scattered bell notes and glitter in a long shine |
| `sword_draw` | sword drawn from its sheath: rising metal scrape into a bright ring |

## Game

Same layer engine, tuned for gameplay and menus. A few seeds of one footstep make a round-robin set.

### Ui & menus

| Preset | Sound |
|---|---|
| `ui_click` | crisp menu click: tiny tick with a little body |
| `ui_hover` | soft hover blip for moving across menu items |
| `ui_confirm` | positive two-note chime: select, accept, OK |
| `ui_back` | soft falling two-note: back, cancel, close |
| `ui_error` | denied / wrong: harsh double buzz or a low falling 'dun-dun' (seed decides) |
| `ui_notify` | friendly three-note bell: message, quest update, unlock |
| `ui_swipe` | quick airy swish for menu slides, page turns, panels opening |
| `ui_toggle` | switch toggle: two-part click, rising (on) or falling (off), seed decides |
| `ui_slider` | slider / scroll tick: tiny detent click (use several seeds for a run) |
| `ui_typing` | dialogue text blips: a voice-like chatter of letters appearing (RPG style) |
| `ui_purchase` | shop purchase: drawer clunk, coins and a bright register bell |
| `ui_open` | menu / inventory open: soft upward swish with a little chime |
| `ui_countdown` | race countdown: three short beeps and a long higher GO beep |

### Rewards

| Preset | Sound |
|---|---|
| `item_pickup` | item / coin pickup: quick upward sparkle |
| `level_up` | level up / victory: rising major arpeggio into a shimmering chord |
| `coin_collect` | coin / gem collect (not retro): metal clink plus a bright two-note ding |
| `powerup` | power-up (not retro): rising sweep, sparkling arpeggio and a glowing chord |
| `heal` | healing / restore health: warm rising chord with soft twinkles |
| `achievement` | achievement unlocked: bold two-chord fanfare with bells and a shimmer |
| `checkpoint` | checkpoint / save point reached: airy whoosh and two clear bells |
| `key_pickup` | key / small metal item pickup: jingle of keys and a soft chime |
| `game_over` | game over / defeat: slow falling minor notes into a low, sad chord |

### Footsteps & movement

| Preset | Sound |
|---|---|
| `footstep_dirt` | footstep on dirt / earth: soft thud with a little grit |
| `footstep_grass` | footstep on grass / leaves: soft swish and crisp blades |
| `footstep_gravel` | footstep on gravel: loud stony crunch |
| `footstep_snow` | footstep in snow: packed squeaky crunch |
| `footstep_stone` | hard shoe on stone / concrete: crisp click in a hard room |
| `footstep_wood` | footstep on wooden floor: hollow board knock |
| `footstep_metal` | footstep on metal grate / catwalk: clank with a ringing tail |
| `jump` | jump take-off (not retro): foot scuff, cloth swish and a little upward lift |
| `land` | landing on the feet after a jump: two-foot thump, scuff and cloth |

### Foley

| Preset | Sound |
|---|---|
| `chop_wood` | axe into wood: sharp crack, hollow thunk, splinters |
| `knife_slice` | blade slicing through: fast swish with a metallic shing |
| `knife_chop` | knife chopping on a cutting board: tap, board knock, veg crunch |
| `door_creak` | wooden door creaking open: stick-slip squeak over a groaning hinge, latch click first |
| `glass_break` | glass smashing: sharp impact, ringing shards, tinkling pieces landing |
| `door_slam` | heavy door slamming shut: big wooden boom, latch rattle, room ring |
| `chest_open` | treasure chest opening: latch clack, creaking lid, heavy lid thud at the end |
| `lever` | pulling a heavy lever: ratchet clicks, then a solid metal clunk |
| `button_press` | physical button / switch: plastic click down and a lighter click up |
| `crate_break` | wooden crate / barrel smashed: crack, splintering and boards clattering down |
| `rock_break` | rock / boulder breaking: stony crack, heavy thud, rubble and pebbles settling |
| `mining_hit` | pickaxe striking stone: metal-on-rock clink, chips flying |
| `dig` | shovel digging into dirt: scrape, crunch and a dump of soil |
| `bounce` | rubber ball bouncing: springy thumps getting quicker and softer |
| `bubble_pop` | bubble pop: quick wet bloop with a tiny snap |
| `page_turn` | book page turning / paper rustle: crisp papery swish |
| `eat_crunch` | eating: crunchy bite into an apple / chips, then chewing crunches |

### Combat

| Preset | Sound |
|---|---|
| `sword_swing` | weapon swing: tight swish with a whistle, passes left to right |
| `punch_hit` | punch / melee hit: low body thump, fleshy slap, sharp snap |
| `body_fall` | landing / body hitting the ground: heavy thud, cloth, dirt |
| `hurt` | player takes damage: dull thud with a bitter falling tone |
| `sword_clash` | blades clashing: hard metal strike with a bright, beating ring |
| `shield_block` | hit blocked by a shield: heavy wooden/metal thud with a dull clank |
| `arrow_shot` | bow shot: string twang and a thin whoosh leaving |
| `arrow_impact` | arrow hitting a wooden target: sharp thunk and a shaft quiver |
| `gunshot` | pistol shot: sharp crack, punchy body, slapback echo off the walls |
| `shotgun` | shotgun blast: wide heavy boom with a long rolling tail |
| `reload` | gun reload: mag out, mag in, slide rack (metal clicks and clacks) |
| `bullet_impact` | bullet hitting a wall: hard snap, debris spray, sometimes a ricochet whine |

### Environment

| Preset | Sound |
|---|---|
| `water_splash` | object hitting water: plunge, bubbly bloops, falling spray |
| `fire` | campfire / torch: low roar with crackles and the odd pop (intensity = bigger fire) |
| `rain` | rain: steady patter of drops over a soft hiss (intensity = drizzle to downpour) |
| `wind` | wind: gusts rising and falling, with a thin whistle (intensity = breeze to storm) |
| `thunder` | thunder: a near crack or a distant boom (seed decides), rolling away for seconds |
| `stream` | babbling brook: running water with bubbling and trickling (intensity = bigger river) |
| `cave_drips` | cave ambience: water drips echoing over a low, hollow air tone |
| `birds` | birdsong: a few birds chirping and trilling in the distance (daytime ambience) |
| `crickets` | night crickets: pulsing chirps from a few crickets over a quiet night air |
| `ocean_waves` | ocean waves: slow swells washing in and pulling back over the sand |

### Magic

| Preset | Sound |
|---|---|
| `fireball` | fireball cast: ignition whoosh into a roaring, crackling flight |
| `ice_spell` | ice / frost spell: crystal chimes, cracking freeze and a cold breath |
| `lightning` | lightning bolt: electric crackle, violent crack, thunder rolling off |
| `dark_spell` | dark / curse spell: low growling swell with eerie whispers and a cold hit |

### Sci-fi

| Preset | Sound |
|---|---|
| `laser_blast` | blaster shot (not retro): falling zap, electric bite and a short echo |
| `teleport` | teleport / warp-in: shimmering rising sweep that snaps into place |
| `force_field` | force field / energy shield: humming power with crackling surface (holds steady) |
| `computer_beeps` | computer processing: a run of quick data beeps and chirps |
| `alarm` | alarm: wailing siren or a two-tone klaxon (seed decides; faster with intensity) |
| `robot_servo` | robot / mech servo: motor whine moving up and settling, gears and a clunk |
| `energy_charge` | charging up: rising whine and pulsing energy that tops out with a ping |
| `warp_jump` | hyperspace jump: engines spooling up, then a huge whoosh and boom away |
| `scanner` | scanner sweep: a beam humming back and forth with a soft data chirp |
| `spaceship_hum` | spaceship interior / engine hum: deep throb, air handling and distant machinery |

### Creatures

| Preset | Sound |
|---|---|
| `monster_growl` | monster growl: rough throat rumble with snarling formants (intensity = roar) |
| `creature_squeal` | small creature squeal / death cry: shrill falling chirp with a warble |
| `slime` | slime / goo: wet squelch with sticky bubbly pops |
| `insect_buzz` | fly / bee buzzing past: whining wings that drift by in stereo |
| `wing_flap` | wings flapping: big bird / dragon / bat beats (intensity = bigger wings) |

### Vehicles

| Preset | Sound |
|---|---|
| `car_engine` | car engine: idle, a rev up and back down (intensity = harder rev) |
| `jet_flyby` | jet fly-by: roar building in, screaming overhead, rumbling away |
| `helicopter` | helicopter: thumping rotor blades and turbine whine passing overhead |
