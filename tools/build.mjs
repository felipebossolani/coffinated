// Builds web/game.wasm and checks the promises made about it: no imports, and a size budget.
import { readFile } from "node:fs/promises";
import { gzipSync } from "node:zlib";
import { join } from "node:path";
import { BLOOD, ROOT, WASM_ENV, run } from "./toolchain.mjs";

const BUDGET = 60 * 1024;
const OUT = "web/game.wasm";

await run(
  BLOOD,
  [
    "build", "coffinated.wasm.root",
    "--target", "wasm32-unknown-unknown",
    "--emit", "cdylib",
    "--release",
    "-o", OUT,
  ],
  { env: WASM_ENV },
);

const bytes = await readFile(join(ROOT, OUT));
const module = await WebAssembly.compile(bytes);
const imports = WebAssembly.Module.imports(module);
const gzipped = gzipSync(bytes, { level: 9 }).length;

console.log(`${OUT}: ${bytes.length} bytes, ${gzipped} gzipped (budget ${BUDGET})`);
if (imports.length > 0) {
  console.error("the module must not import anything:", imports);
  process.exit(1);
}
if (gzipped > BUDGET) {
  console.error("the module is over its size budget");
  process.exit(1);
}
