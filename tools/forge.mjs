// Builds the forge and writes web/levels/*.json. Usage: node tools/forge.mjs [tutorial]
// The generated packs are made by several processes at once; the result does not depend on how many.
import { mkdir, writeFile } from "node:fs/promises";
import { availableParallelism } from "node:os";
import { gzipSync } from "node:zlib";
import { join } from "node:path";
import { PER_WING } from "../web/src/campaign.js";
import { BLOOD, ROOT, run } from "./toolchain.mjs";

const DAYS = 366;
const FORGE = join(ROOT, "build/forge");
/** Eight vaults for each wing, in the order they are played. */
const CAMPAIGN_NAMES = [
  ["candle_row", "choir_loft", "side_aisle", "bell_rope", "cold_font", "last_pew", "vestry_door", "broken_organ"],
  ["iron_gate", "night_roses", "dry_fountain", "low_hedge", "toad_pond", "stone_angel", "tool_shed", "blind_path"],
  ["damp_stairs", "bone_shelf", "old_well", "echo_hall", "spider_corner", "rusted_grate", "lost_lantern", "no_way_back"],
  ["long_table", "dusty_ballroom", "wine_cellar", "locked_nursery", "portrait_hall", "servants_stairs", "covered_mirror", "grandmothers_room"],
  ["brass_telescope", "star_chart", "spiral_stairs", "cracked_lens", "moon_dial", "comet_watch", "last_star", "before_dawn"],
].flat();

const parse = (text) => text.trim().split("\n").map((line) => JSON.parse(line));

/** Drops what only the build needs, and empty fields. */
function ship({ name_key, day, fingerprint, ...rest }) {
  return { ...(name_key && { name_key }), ...(day && { day }), ...rest };
}

async function save(name, levels) {
  const text = `[\n${levels.map((level) => JSON.stringify(ship(level))).join(",\n")}\n]\n`;
  await writeFile(join(ROOT, "web/levels", name), text);
  const gzipped = gzipSync(text, { level: 9 }).length;
  console.log(`web/levels/${name}: ${levels.length} levels, ${text.length} bytes, ${gzipped} gzipped`);
}

const forge = async (pack, from, to, salt) =>
  parse(await run(FORGE, [pack, String(from), String(to), String(salt)]));

/** Makes slots `first` to `last`. `seen` holds the fingerprints of every vault already taken. */
async function make(name, first, last, seen) {
  const workers = Math.max(1, availableParallelism() - 2);
  const pack = new Map();
  let next = first;
  await Promise.all(
    Array.from({ length: workers }, async () => {
      while (next <= last) {
        const from = next;
        next = Math.min(from + 6, last + 1);
        (await forge(name, from, next, 0)).forEach((level, index) => pack.set(from + index, level));
      }
    }),
  );

  // Two slots with the same vault, even mirrored or rotated: remake the later one.
  for (let slot = first; slot <= last; slot += 1) {
    for (let salt = 1; seen.has(pack.get(slot).fingerprint); salt += 1) {
      const [again] = await forge(name, slot, slot + 1, salt);
      pack.set(slot, again);
    }
    seen.add(pack.get(slot).fingerprint);
  }
  return Array.from({ length: last - first + 1 }, (_, index) => pack.get(first + index));
}

/** Puts the vaults in order of measured difficulty and gives each its name and its wing's color. */
const nameCampaign = (levels) =>
  levels
    .sort((a, b) => a.score - b.score || a.pushes - b.pushes || a.states - b.states)
    .map((level, index) => ({
      ...level,
      name_key: `vault.${CAMPAIGN_NAMES[index]}`,
      palette: Math.floor(index / PER_WING),
    }));

await mkdir(join(ROOT, "build"), { recursive: true });
await run(BLOOD, ["build", "forge.main", "--release", "-o", "build/forge"]);
await save("tutorial.json", parse(await run(FORGE, ["tutorial"])));
if (process.argv[2] !== "tutorial") {
  const seen = new Set();
  await save("daily.json", await make("daily", 1, DAYS, seen));
  await save("campaign.json", nameCampaign(await make("campaign", 0, CAMPAIGN_NAMES.length - 1, seen)));
}
