# Rules and references

## Sources read

- Rules and history: <https://en.wikipedia.org/wiki/Sokoban>
- Verification: [`pkg/verify/README.md`](https://github.com/anomalyco/blood/blob/v0.0.28/pkg/verify/README.md)
  at tag `v0.0.28`

Both were reachable. Where a source and the project brief differ, the brief wins. No level, code,
sprite or sound was copied from any source.

## What the genre looks like

- The original was written by Hiroyuki Imabayashi in 1981 and sold by Thinking Rabbit from 1982
  (some sources say 1983).
- A top-down grid of walls and floor. Some floor tiles are storage locations, as many as boxes.
- The player moves one tile at a time, horizontally or vertically. A box moves only when pushed
  into the free tile behind it. Boxes are never pulled, and never pushed two at a time.
- A careless push can make the puzzle impossible. That is a deadlock; the classic one is a box in a
  corner.
- Deciding whether a puzzle can be solved is NP-hard and PSPACE-complete. Small boards are what
  make an exhaustive proof practical here.

## Coffinated

| Genre | Here |
| --- | --- |
| Box | Coffin |
| Storage location | Crypt |
| Level | Vault |

- Four directions. One coffin per push, never a pull.
- A coffin cannot enter a wall or another coffin.
- Any coffin fits any crypt. The vault is clear when every coffin is on a crypt.
- **Counted blood:** walking is free, each push costs exactly 1 drop. The vial starts with the
  proven minimum plus a margin set by the vault's difficulty.
- An empty vial with coffins left is sunrise: undo or restart.
- Undo is unlimited and gives the drop back. Redo replays the undone move.
- Clearing with exactly the proven minimum earns the Perfect Night seal.

## How the solver proves a minimum

The solver is a `verify.Model`, explored breadth first by `Spec.try_explore`.

- **State:** the coffin positions, plus the vampire's reachable area reduced to its smallest tile.
  Two standing points with no coffin between them are the same state.
- **Action:** one push. A breadth-first walk reaches every state by its shortest prefix, so the
  trace it returns has the fewest pushes possible.
- **Invariant:** "the vault is not solved".

| Verdict | Meaning | Level |
| --- | --- | --- |
| `Violated` | The trace is a shortest solution | Accepted after replay |
| `Proved` | No reachable state is solved: impossible | Rejected |
| `Bounded`, `Unknown`, `Sampled` | Not a proof | Rejected |

The solver never decides on its own what a push does: it calls the same `step` function as the game.
Every solution is then replayed through the game session before it is accepted.

### Pruning

One kind of deadlock is pruned: a push onto a tile from which a lone coffin could not reach any
crypt even on an otherwise empty board, with the vampire free to stand anywhere. Corners are the
simplest case. More coffins only take freedom away, so such a push can never be part of a solution.
Tests compare the pruned and unpruned solvers.
