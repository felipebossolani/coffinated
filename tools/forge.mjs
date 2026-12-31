// Builds the forge and writes web/levels/*.json. Usage: node tools/forge.mjs [tutorial|daily]
// The daily pack is made by several processes at once; the result does not depend on how many.
import { mkdir, writeFile } from "node:fs/promises";
import { availableParallelism } from "node:os";
import { gzipSync } from "node:zlib";
import { join } from "node:path";
import { BLOOD, ROOT, run } from "./toolchain.mjs";

const DAYS = 366;
const FORGE = join(ROOT, "build/forge");
const what = process.argv[2] ?? "all";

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

const daily = async (from, to, salt) =>
  parse(await run(FORGE, ["daily", String(from), String(to), String(salt)]));

async function makeDaily() {
  const workers = Math.max(1, availableParallelism() - 2);
  const pack = new Map();
  let next = 1;
  await Promise.all(
    Array.from({ length: workers }, async () => {
      while (next <= DAYS) {
        const from = next;
        next = Math.min(from + 6, DAYS + 1);
        for (const level of await daily(from, next, 0)) pack.set(level.day, level);
      }
    }),
  );

  // Two days with the same vault, even mirrored or rotated: remake the later one.
  const seen = new Set();
  for (let day = 1; day <= DAYS; day += 1) {
    for (let salt = 1; seen.has(pack.get(day).fingerprint); salt += 1) {
      const [again] = await daily(day, day + 1, salt);
      pack.set(day, again);
    }
    seen.add(pack.get(day).fingerprint);
  }
  await save("daily.json", Array.from({ length: DAYS }, (_, index) => pack.get(index + 1)));
}

await mkdir(join(ROOT, "build"), { recursive: true });
await run(BLOOD, ["build", "forge.main", "--release", "-o", "build/forge"]);
if (what !== "daily") await save("tutorial.json", parse(await run(FORGE, ["tutorial"])));
if (what !== "tutorial") await makeDaily();
