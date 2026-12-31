# Decisions

Choices the brief left open. Each one took the simplest option that is easy to undo.

## Toolchain

- Apple's clang cannot target WebAssembly, so the build uses Homebrew's `llvm` and `lld`.
- `web/game.wasm` and `web/levels/*.json` are committed. The game runs, and can be hosted, without
  the Blood toolchain.
- The tools and tests have no dependencies. A small client in `tools/browser.mjs` drives Chrome.

## Rules

- Undo takes back one step, whether it was a walk or a push. Only a push gives a drop back.
- The margin is a half, a third or a quarter of the proven minimum, from the easiest to the hardest
  tier, and never less than 2 drops.

## Levels

- The limit per candidate is a number of states, not a time. A time limit would make the pack
  depend on the speed of the machine that builds it.
- The score of a vault is `pushes * 2 + switches * 5 + digits(states) * 3`. It is a formula over
  measured data, and it has not been tuned with players.
- Difficulty goes around in a cycle of ten days instead of following the week, because the pack is
  indexed by day of year.
- The five handmade vaults of stage 1 are the tutorial.
- `?day=` accepts any day from 1 to 366, future ones included.

## Campaign

- The 40 vaults come from the same generator as the daily pack, with other seeds, and none repeats a
  daily vault. They are played in order of measured score, and each wing has its own shade of stone.
- Every vault is open from the start. Nobody gets stuck behind one they cannot solve.
- Names were chosen for the wing, not for the shape of the vault.
- A shared campaign result links to the game, not to the vault.

## Page

- The solver runs live when a vault ends. If it cannot finish there, the page shows the numbers
  stored when the level was built, and says so.
- Fonts come from the system. Nothing is downloaded, and every accent is covered.
- The best result of each day is kept in `localStorage`. The game works without it.

## Publishing

- GitHub Pages serves `web/` as it is, from a workflow that first proves every shipped level again
  with the shipped engine. It does not rebuild the engine, so it needs no Blood toolchain.
- The browser tests need Chrome and run locally, not in that workflow.
