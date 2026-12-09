# Contributing

Thanks for helping. Bug reports, new presets and fixes are all welcome.

## Setup

```sh
git clone https://github.com/banxengineering/sfx-studio.git
cd sfx-studio/sfx-cli
npm install
npm test
```

Node.js 16 or newer. There is no build step.

## Running the studio while you work

```sh
node sfx.js ui --port 5190 --out ./scratch
```

The server loads the engine and presets when it starts, so restart it after changing them.
Page changes (`ui/app.js`, `ui/style.css`) only need a browser reload.

## Adding a preset

1. Pick the file for its group: `recipes/game.js`, `ui.js`, `combat.js`, `scifi.js`, `foley.js`,
   `world.js`, or `cinematic.js` for trailer sounds.
2. Add an entry with `length`, `describe`, `group` and `category`, and a `build(p, L, I)` function
   that returns `{ layers, master }`. Look at a nearby preset with a similar sound first.
3. Use `p.range(a, b)`, `p.chance(x)` and friends for anything that should change from seed to seed.
   Return plain numbers only (the helpers `r2` and `r3` round them).
4. Listen to a few seeds and both ends of intensity:

   ```sh
   node sfx.js gen my_preset --count 4 --play
   node sfx.js gen my_preset --intensity 0 --play
   node sfx.js gen my_preset --intensity 1 --play
   ```

5. Check that no seed clips: `sfx gen` prints the peak of every file.

The recipe format is described in [docs/recipes.md](docs/recipes.md).

## Changing the engine or effects

Every existing preset must still render the same bytes unless the change is meant to alter them.
A quick check: render every preset at a few seeds before and after your change and compare file hashes.
Say in the pull request which presets change and why.

## Code style

- Plain CommonJS, no dependencies beyond jsfxr.
- DSP is written from scratch. Don't paste code from other projects unless its license allows it,
  and credit it in a comment.
- Keep randomness seeded through `dsp/rng.js`.

## Pull requests

Keep them small and focused, run `npm test`, and describe what you heard: before and after, which presets.

## Working notes

`PLAN.md` and `STATUS.md` at the repo root are the maintainers' running notes: the original plan and a log of each work session.
