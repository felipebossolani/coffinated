// The campaign's shape and what the player has done in it. A campaign is five wings of vaults.
import { recall, remember } from "./storage.js";

export const WINGS = ["chapel", "garden", "catacomb", "manor", "observatory"];
export const PER_WING = 8;

export const wingOf = (index) => WINGS[Math.floor(index / PER_WING)];

const key = (level) => `campaign.${level.name_key}`;

/** The fewest drops a vault was cleared with, or null. */
export function bestOf(level) {
  const best = recall(key(level));
  // Fewer drops than the proven minimum cannot be a real result.
  return Number.isInteger(best) && best >= level.pushes ? best : null;
}

export function recordBest(level, spent) {
  remember(key(level), Math.min(spent, bestOf(level) ?? Infinity));
}

export const isPerfect = (level) => bestOf(level) === level.pushes;

/** Counts for a list of vaults, and the first one still to clear (the first of all when none is). */
export function progressOf(levels) {
  const next = levels.findIndex((level) => bestOf(level) === null);
  return {
    cleared: levels.filter((level) => bestOf(level) !== null).length,
    perfect: levels.filter(isPerfect).length,
    total: levels.length,
    next: Math.max(0, next),
  };
}
