// A second opinion on the minimum number of pushes, written from the rules in docs/rules.md and
// sharing nothing with the engine: another language, another board, another state (the vampire's
// exact tile) and another search (one step at a time, steps free and pushes costing 1).

const MOVES = [[0, -1], [1, 0], [0, 1], [-1, 0]];

/** The fewest pushes that clear the level, or null when it is impossible. */
export function bruteForce(level) {
  const walls = new Set();
  const crypts = new Set();
  const coffins = [];
  let vampire;
  level.split("\n").forEach((row, y) =>
    [...row].forEach((tile, x) => {
      const here = `${x},${y}`;
      if (tile === "#") walls.add(here);
      if ("obw".includes(tile)) crypts.add(here);
      if ("cb".includes(tile)) coffins.push(here);
      if ("vw".includes(tile)) vampire = here;
    }),
  );

  const nameOf = (state) => `${state.vampire}|${[...state.coffins].sort().join(" ")}`;
  const start = { vampire, coffins };
  // Every state in `level` costs the same number of pushes; pushes lead to the next level.
  let current = [start];
  const done = new Set();
  for (let pushes = 0; current.length > 0; pushes += 1) {
    const next = [];
    while (current.length > 0) {
      const state = current.pop();
      const name = nameOf(state);
      if (done.has(name)) continue;
      done.add(name);
      if (state.coffins.every((coffin) => crypts.has(coffin))) return pushes;
      const [x, y] = state.vampire.split(",").map(Number);
      for (const [dx, dy] of MOVES) {
        const ahead = `${x + dx},${y + dy}`;
        if (walls.has(ahead)) continue;
        if (!state.coffins.includes(ahead)) {
          current.push({ vampire: ahead, coffins: state.coffins });
          continue;
        }
        const behind = `${x + 2 * dx},${y + 2 * dy}`;
        if (walls.has(behind) || state.coffins.includes(behind)) continue;
        const moved = state.coffins.map((coffin) => (coffin === ahead ? behind : coffin));
        next.push({ vampire: ahead, coffins: moved });
      }
    }
    current = next;
  }
  return null;
}
