# Example sounds

Short MP3 previews, all made with sfx studio. The tool itself writes WAV; these are MP3 to keep the repository small.

Each sound has its recipe. From the repository root, rebuild the WAV with:

```sh
node sfx-cli/sfx.js render examples/impact_hit.recipe.json -o impact_hit.wav
```

You can also open a recipe in the studio with **Open recipe…**.

| Sound | Listen | Recipe | Made with |
|---|---|---|---|
| Trailer impact | [impact_hit.mp3](impact_hit.mp3) | [json](impact_hit.recipe.json) | `sfx gen impact_hit --seed 7` |
| Braam | [braam.mp3](braam.mp3) | [json](braam.recipe.json) | `sfx gen braam --seed 3` |
| Synth riser | [riser_synth.mp3](riser_synth.mp3) | [json](riser_synth.recipe.json) | `sfx gen riser_synth --seed 5` |
| Whoosh | [whoosh.mp3](whoosh.mp3) | [json](whoosh.recipe.json) | `sfx gen whoosh --seed 4` |
| Gravel footstep | [footstep_gravel.mp3](footstep_gravel.mp3) | [json](footstep_gravel.recipe.json) | `sfx gen footstep_gravel --seed 3` |
| Menu confirm | [ui_confirm.mp3](ui_confirm.mp3) | [json](ui_confirm.recipe.json) | `sfx gen ui_confirm --seed 2` |
| Level up | [level_up.mp3](level_up.mp3) | [json](level_up.recipe.json) | `sfx gen level_up --seed 4` |
| Sword clash | [sword_clash.mp3](sword_clash.mp3) | [json](sword_clash.recipe.json) | `sfx gen sword_clash --seed 6` |
| Gunshot | [gunshot.mp3](gunshot.mp3) | [json](gunshot.recipe.json) | `sfx gen gunshot --seed 3` |
| Fireball | [fireball.mp3](fireball.mp3) | [json](fireball.recipe.json) | `sfx gen fireball --seed 8` |
| Rain | [rain.mp3](rain.mp3) | [json](rain.recipe.json) | `sfx gen rain --seed 2` |
| Retro coin | [retro_coin.mp3](retro_coin.mp3) | [json](retro_coin.sfxr.json) | `sfx gen retro:pickupCoin --seed 5` |
