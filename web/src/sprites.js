// Original pixel art, one character per pixel. Red is kept for blood, so nothing here uses it.

const INK = {
  k: "#0a0a1a",
  // Vampire
  h: "#2a2147",
  s: "#d5dcf2",
  e: "#1a1440",
  c: "#4a3a8c",
  C: "#7a66cc",
  w: "#f2f4ff",
  g: "#e6bd55",
  // Coffin wood
  W: "#c39a69",
  o: "#8d6743",
  d: "#5e4029",
  // Crypt stone and moonlight
  L: "#8fe3da",
  l: "#3f8f96",
  n: "#0d1730",
  m: "#2b6a78",
};

const SPRITES = {
  vampire_down: [
    "................",
    ".....kkkkkk.....",
    "....khhhhhhk....",
    "...khhhhhhhhk...",
    "...khsshhsshk...",
    "...khsssssshk...",
    "...kssessessk...",
    "...kssweewssk...",
    "..kCCkkkkkkCCk..",
    ".kCCcckggkccCCk.",
    ".kCccccccccccCk.",
    ".kccccckkccccck.",
    ".kccccckkccccck.",
    "..kccckkkkccck..",
    "..kkkk.kk.kkkk..",
    "................",
  ],
  vampire_up: [
    "................",
    ".....kkkkkk.....",
    "....khhhhhhk....",
    "...khhhhhhhhk...",
    "...khhhhhhhhk...",
    "...khhhhhhhhk...",
    "...khhhhhhhhk...",
    "...kkhhhhhhkk...",
    "..kCkCCCCCCkCk..",
    ".kCCcccccccccCk.",
    ".kCccccccccccCk.",
    ".kcccccccccccck.",
    ".kcccccccccccck.",
    "..kcccccccccck..",
    "..kkkk.kk.kkkk..",
    "................",
  ],
  vampire_right: [
    "................",
    ".....kkkkkk.....",
    "....khhhhhhk....",
    "...khhhhhhhhk...",
    "...khhhhhsssk...",
    "...khhhhssssk...",
    "...khhhsssesk...",
    "...kkhhssswsk...",
    "..kCCCkkkkkk....",
    "..kCCccccgk.....",
    ".kCCcccccck.....",
    ".kCcccccccck....",
    ".kccccccccck....",
    ".kcccccccccck...",
    "..kkkk..kkkkk...",
    "................",
  ],
  coffin: [
    "................",
    ".....kkkkkk.....",
    "....kWWWWWWk....",
    "...kWoooooodk...",
    "..kWoooggooodk..",
    "..kWoooggooodk..",
    "..kWoggggggodk..",
    "..kWoooggooodk..",
    "...kWooggoodk...",
    "...kWooggoodk...",
    "...kWooggoodk...",
    "....kWoggodk....",
    "....kWoooodk....",
    "....kWdddddk....",
    "....kkkkkkkk....",
    "................",
  ],
  crypt: [
    "......LLLL......",
    "....LLnnnnLL....",
    "...LnnnnnnnnL...",
    "..LnnnnnnnnnnL..",
    ".LnnnnnmmnnnnnL.",
    ".LnnnnmmnnnnnnL.",
    "LnnnnmmmnnnnnnnL",
    "LnnnnmmmnnnnnnnL",
    "LnnnnmmmmnnmnnnL",
    "LnnnnnmmmmmmnnnL",
    "LnnnnnnmmmmnnnnL",
    "LnnnnnnnnnnnnnnL",
    "LnnnnnnnnnnnnnnL",
    "lnnnnnnnnnnnnnnl",
    "lnnnnnnnnnnnnnnl",
    "llllllllllllllll",
  ],
};

export const TILE_SIZE = 16;
const cache = new Map();

function paint(rows, flip) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = TILE_SIZE;
  const ctx = canvas.getContext("2d");
  rows.forEach((row, y) =>
    [...row].forEach((ink, x) => {
      if (ink === ".") return;
      ctx.fillStyle = INK[ink];
      ctx.fillRect(flip ? TILE_SIZE - 1 - x : x, y, 1, 1);
    }),
  );
  return canvas;
}

/** A drawn sprite, made on first use. "vampire_left" is "vampire_right" mirrored. */
export function sprite(name) {
  if (!cache.has(name)) {
    const flip = name === "vampire_left";
    cache.set(name, paint(SPRITES[flip ? "vampire_right" : name], flip));
  }
  return cache.get(name);
}

/** Rows that are not 16 pixels wide, or use an unknown ink. Empty when the art is sound. */
export const badRows = () =>
  Object.entries(SPRITES).flatMap(([name, rows]) =>
    rows.length === TILE_SIZE
      ? rows.filter((row) => row.length !== TILE_SIZE || [...row].some((ink) => ink !== "." && !INK[ink]))
          .map((row) => `${name}: ${row}`)
      : [`${name}: ${rows.length} rows`],
  );
