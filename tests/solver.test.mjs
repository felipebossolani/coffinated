import assert from "node:assert/strict";
import test from "node:test";
import { bruteForce } from "./brute-force.mjs";
import { engine, random } from "./support.mjs";

/** A random room of up to 5 x 5 floor tiles, or null when everything does not fit. */
function randomLevel(pick, coffins) {
  const width = 6 + pick(2);
  const height = 6 + pick(2);
  const grid = Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) =>
      x === 0 || y === 0 || x === width - 1 || y === height - 1 || pick(14) === 0 ? "#" : ".",
    ),
  );
  const put = (tile) => {
    const free = grid.flatMap((row, y) => row.flatMap((here, x) => (here === "." ? [[x, y]] : [])));
    if (free.length === 0) return false;
    const [x, y] = free[pick(free.length)];
    grid[y][x] = tile;
    return true;
  };
  const wanted = ["v", ..."c".repeat(coffins), ..."o".repeat(coffins)];
  return wanted.every(put) ? grid.map((row) => row.join("")).join("\n") : null;
}

for (const coffins of [1, 2, 3]) {
  test(`Should_AgreeWithBruteForce_When_ABoardHas${coffins}Coffins`, () => {
    const pick = random(1000 + coffins);
    const seen = { solved: 0, impossible: 0 };
    for (let round = 0; round < 900; round += 1) {
      const level = randomLevel(pick, coffins);
      if (!level) continue;
      const expected = bruteForce(level);
      for (const prune of [true, false]) {
        const found = engine.solve(level, { prune });
        if (expected === null) {
          assert.equal(found.verdict, "impossible", level);
        } else {
          assert.equal(found.verdict, "solved", level);
          assert.equal(found.pushes, expected, level);
        }
      }
      seen[expected === null ? "impossible" : "solved"] += 1;
    }
    assert.ok(seen.solved >= 15 && seen.impossible >= 15, JSON.stringify(seen));
  });
}

test("Should_ReportImpossible_When_TheBoardIsKnownToBe", () => {
  const boards = [
    "#####\n#c.o#\n#.v.#\n#####",
    "######\n#.c..#\n#.v..#\n#..o.#\n######",
    "#######\n#v#.co#\n#.#...#\n#######",
  ];
  for (const level of boards) assert.equal(engine.solve(level).verdict, "impossible", level);
});

test("Should_ReportNoProof_When_TheStateLimitIsHit", () => {
  const level = "########\n#o....o#\n#.#..#.#\n#..cc..#\n#..v...#\n#.#c.#.#\n#...o..#\n########";
  assert.equal(engine.solve(level, { maxStates: 50 }).verdict, "unproven");
});

test("Should_RefuseTheLevel_When_TheTextIsMalformed", () => {
  assert.equal(engine.solve("not a level").verdict, "bad_level");
  assert.throws(() => engine.open({ level: "###\n", pushes: 1, margin: 1 }));
});
