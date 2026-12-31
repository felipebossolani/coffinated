import { existsSync, readFileSync } from "node:fs";
import { loadEngine } from "../web/src/engine.js";

const at = (path) => new URL(`../${path}`, import.meta.url);

export const readJson = (path) => JSON.parse(readFileSync(at(path), "utf8"));
export const exists = (path) => existsSync(at(path));
export const engine = await loadEngine(readFileSync(at("web/game.wasm")));

/** A small seeded generator (mulberry32), so that a failing case can be repeated. */
export function random(seed) {
  let a = seed >>> 0;
  return (below) => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) % below;
  };
}
