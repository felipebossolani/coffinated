// Every level that ships, checked through the shipped module.
import assert from "node:assert/strict";
import test from "node:test";
import { DIR, decodeSteps } from "../web/src/engine.js";
import { engine, exists, readJson } from "./support.mjs";

const packs = ["tutorial", "daily", "campaign"].filter((name) => exists(`web/levels/${name}.json`));

function play(level, steps, margin) {
  const session = engine.open({ ...level, margin });
  for (const dir of steps) assert.notEqual(session.move(dir), "blocked");
  const view = session.view();
  session.close();
  return view;
}

for (const name of packs) {
  const pack = readJson(`web/levels/${name}.json`);

  test(`Should_ProveTheStoredMinimumAgain_When_Solving_${name}`, () => {
    for (const level of pack) {
      const fresh = engine.solve(level.level);
      assert.equal(fresh.verdict, "solved");
      assert.equal(fresh.pushes, level.pushes);
      assert.equal(fresh.states, level.states);
      assert.equal(fresh.switches, level.switches);
    }
  });

  test(`Should_ClearWithAPerfectNight_When_ReplayingTheStoredSolution_${name}`, () => {
    for (const level of pack) {
      const view = play(level, decodeSteps(level.steps), 0);
      assert.equal(view.status, "cleared");
      assert.equal(view.perfect, true);
      assert.equal(view.spent, level.pushes);
    }
  });

  test(`Should_FitTheBoardLimits_When_Shipped_${name}`, () => {
    for (const { level, margin } of pack) {
      const rows = level.split("\n");
      assert.ok(rows[0].length <= 9 && rows.length <= 11);
      const coffins = [...level].filter((tile) => "cb".includes(tile)).length;
      assert.ok(coffins >= (name === "tutorial" ? 1 : 2) && coffins <= 4);
      assert.ok(margin >= 2);
    }
  });
}

test("Should_HaveNoRepeatedVault_When_ComparingEveryPack", () => {
  const daily = readJson("web/levels/daily.json");
  const pack = packs.flatMap((name) => readJson(`web/levels/${name}.json`));
  assert.deepEqual(daily.map((level) => level.day), Array.from({ length: 366 }, (_, i) => i + 1));
  const turn = (rows) => [...rows[0]].map((_, x) => rows.map((row) => row[x]).reverse().join(""));
  const same = ({ level }) => {
    let rows = level.split("\n");
    const views = [];
    for (let i = 0; i < 4; i += 1) {
      views.push(rows.join("\n"), rows.map((row) => [...row].reverse().join("")).join("\n"));
      rows = turn(rows);
    }
    return views.sort()[0];
  };
  assert.equal(new Set(pack.map(same)).size, pack.length);
});

test("Should_GetHarderAndChangeColorByWing_When_FollowingTheCampaign", () => {
  const campaign = readJson("web/levels/campaign.json");
  assert.equal(campaign.length, 40);
  campaign.forEach((level, index) => {
    assert.equal(level.palette, Math.floor(index / 8));
    if (index > 0) assert.ok(level.score >= campaign[index - 1].score);
  });
});

test("Should_GiveTheDropBack_When_APushIsUndone", () => {
  const [level] = readJson("web/levels/tutorial.json");
  const session = engine.open(level);
  const full = session.view();
  assert.equal(session.move(DIR.down), "pushed");
  assert.equal(session.view().blood, full.blood - 1);
  const pushed = session.view();
  assert.ok(session.undo());
  assert.equal(session.view().blood, full.blood);
  assert.equal(session.redo(), "pushed");
  assert.deepEqual(session.view(), pushed);
  session.restart();
  assert.deepEqual(session.view(), full);
});
