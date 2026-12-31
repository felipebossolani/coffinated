// Finds the Blood compiler and the LLVM tools a WebAssembly build needs.
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

export const ROOT = fileURLToPath(new URL("..", import.meta.url));

const firstExisting = (paths) => paths.find((path) => path && existsSync(path));

export const BLOOD =
  firstExisting([
    process.env.BLOOD,
    join(homedir(), ".local/blood/blood"),
    join(homedir(), ".blood/bin/blood"),
  ]) ?? "blood";

// Apple's clang has no wasm32 target, so prefer Homebrew's LLVM when it is there.
const clang = firstExisting([process.env.BLOOD_CC, "/opt/homebrew/opt/llvm/bin/clang"]);
const linker = firstExisting([process.env.BLOOD_WASM_LD, "/opt/homebrew/opt/lld/bin/wasm-ld"]);

export const WASM_ENV = {
  ...process.env,
  ...(clang && { BLOOD_CC: clang }),
  ...(linker && { BLOOD_WASM_LD: linker }),
};

/** Runs a command and resolves with its stdout; rejects with its output when it fails. */
export function run(command, args, { env = process.env } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd: ROOT, env });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => (stdout += chunk));
    child.stderr.on("data", (chunk) => (stderr += chunk));
    child.on("error", reject);
    child.on("close", (code) =>
      code === 0
        ? resolve(stdout)
        : reject(new Error(`${command} ${args.join(" ")} exited ${code}\n${stdout}${stderr}`)),
    );
  });
}
