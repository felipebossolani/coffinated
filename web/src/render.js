// Draws the vault and the sky at one canvas pixel per art pixel. CSS scales the canvas up.
import { TILE } from "./engine.js";
import { TILE_SIZE, sprite } from "./sprites.js";

const BLOOD = "#d3243c";
const BLOOD_DARK = "#8e1328";

// Five shades of moonlit stone.
const PALETTES = [
  { top: "#2b3d75", face: "#3f5698", light: "#6a86cc", seam: "#1b2850", floor: "#11182f", chip: "#1a2442" },
  { top: "#34347a", face: "#4a4a9c", light: "#7676cc", seam: "#212154", floor: "#13142e", chip: "#1d1e42" },
  { top: "#234a70", face: "#336590", light: "#5b95c2", seam: "#16334f", floor: "#0d192c", chip: "#15273f" },
  { top: "#40366f", face: "#584b93", light: "#8576c4", seam: "#29224c", floor: "#16142c", chip: "#211e40" },
  { top: "#304461", face: "#466086", light: "#6f8fb8", seam: "#1f2d43", floor: "#101726", chip: "#1a2437" },
];

export const paletteOf = (index) => PALETTES[(index ?? 0) % PALETTES.length];

/** A repeatable value from 0 up to `below` for a position, so that art never flickers. */
function noise(a, b, below) {
  let n = Math.imul(a * 374761393 + b * 668265263 + 1274126177, 1103515245);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) % below;
}

export const boardSize = (view) => ({
  width: view.width * TILE_SIZE,
  height: view.height * TILE_SIZE,
});

const isWall = (view, x, y) =>
  x < 0 || y < 0 || x >= view.width || y >= view.height || (view.tiles[y * view.width + x] & TILE.wall) !== 0;

/** Solid rock with no floor beside it is left out, so that the vault has a shape. */
function touchesFloor(view, x, y) {
  for (let dy = -1; dy <= 1; dy += 1) {
    for (let dx = -1; dx <= 1; dx += 1) if (!isWall(view, x + dx, y + dy)) return true;
  }
  return false;
}

function drawWall(ctx, view, colors, left, top, x, y) {
  const hasFace = !isWall(view, x, y + 1);
  const rect = (color, dx, dy, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(left + dx, top + dy, w, h);
  };
  rect(colors.top, 0, 0, 16, 16);
  // Moonlight catches every edge that drops to the floor.
  if (!isWall(view, x, y - 1)) rect(colors.light, 0, 0, 16, 1);
  if (!isWall(view, x - 1, y)) rect(colors.light, 0, 0, 1, 16);
  if (!isWall(view, x + 1, y)) rect(colors.light, 15, 0, 1, 16);
  if (!hasFace) {
    rect(colors.seam, noise(x, y, 11) + 2, noise(y, x, 11) + 2, 3, 1);
    return;
  }
  // The side that faces the moon: a ledge and two courses of bricks.
  rect(colors.light, 0, 5, 16, 1);
  rect(colors.face, 0, 6, 16, 10);
  rect(colors.seam, 0, 10, 16, 1);
  rect(colors.seam, 0, 15, 16, 1);
  rect(colors.seam, 7, 6, 1, 4);
  rect(colors.seam, 3, 11, 1, 4);
  rect(colors.seam, 11, 11, 1, 4);
  if (noise(x, y, 3) === 0) rect(colors.light, noise(y, x, 10) + 2, 7, 2, 1);
}

function drawFloor(ctx, colors, left, top, x, y) {
  ctx.fillStyle = colors.floor;
  ctx.fillRect(left, top, 16, 16);
  ctx.fillStyle = colors.chip;
  ctx.fillRect(left, top, 16, 1);
  ctx.fillRect(left, top, 1, 16);
  if (noise(x, y, 3) === 0) ctx.fillRect(left + 3 + noise(y, x, 8), top + 4 + noise(x + 7, y, 8), 3, 1);
}

function drawTrail(ctx, left, top, tile, order) {
  const at = (n) => 3 + noise(tile, n, 9);
  ctx.fillStyle = BLOOD_DARK;
  ctx.fillRect(left + at(order), top + at(order + 40), 3, 2);
  ctx.fillStyle = BLOOD;
  ctx.fillRect(left + at(order + 80), top + at(order + 120), 2, 2);
  ctx.fillRect(left + at(order + 160), top + at(order + 200), 1, 1);
}

const STEPS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const FACING = ["up", "right", "down", "left"];

/**
 * Draws a vault with its top left corner at (x, y).
 * `motion` is the step being animated: { dir, pushed, progress } with progress from 0 to 1.
 */
export function drawBoard(ctx, view, { x = 0, y = 0, palette = 0, facing = 2, trail = [], motion = null } = {}) {
  const colors = paletteOf(palette);
  const { width, height, tiles } = view;
  for (let ty = 0; ty < height; ty += 1) {
    for (let tx = 0; tx < width; tx += 1) {
      const left = x + tx * TILE_SIZE;
      const top = y + ty * TILE_SIZE;
      const tile = tiles[ty * width + tx];
      if (tile & TILE.wall) {
        if (touchesFloor(view, tx, ty)) drawWall(ctx, view, colors, left, top, tx, ty);
        continue;
      }
      drawFloor(ctx, colors, left, top, tx, ty);
      if (tile & TILE.crypt) ctx.drawImage(sprite("crypt"), left, top);
    }
  }

  trail.forEach((tile, order) =>
    drawTrail(ctx, x + (tile % width) * TILE_SIZE, y + Math.floor(tile / width) * TILE_SIZE, tile, order),
  );

  // While a step is animated, what moved is drawn part of the way back.
  const [dx, dy] = STEPS[motion?.dir ?? 0];
  const back = motion ? Math.round((1 - motion.progress) * TILE_SIZE) : 0;
  const vampireX = view.vampire % width;
  const vampireY = Math.floor(view.vampire / width);
  const movedCoffin = motion?.pushed ? (vampireY + dy) * width + vampireX + dx : -1;

  tiles.forEach((tile, index) => {
    if (!(tile & TILE.coffin)) return;
    const shift = index === movedCoffin ? back : 0;
    const left = x + (index % width) * TILE_SIZE - dx * shift;
    const top = y + Math.floor(index / width) * TILE_SIZE - dy * shift;
    ctx.drawImage(sprite("coffin"), left, top);
    if (tile & TILE.crypt && shift === 0) {
      // A coffin at rest: candles on both sides.
      ctx.fillStyle = "#ffe08a";
      ctx.fillRect(left + 1, top + 11, 1, 2);
      ctx.fillRect(left + 14, top + 11, 1, 2);
      ctx.fillStyle = "#f2f4ff";
      ctx.fillRect(left + 1, top + 13, 1, 2);
      ctx.fillRect(left + 14, top + 13, 1, 2);
    }
  });
  ctx.drawImage(
    sprite(`vampire_${FACING[facing]}`),
    x + vampireX * TILE_SIZE - dx * back,
    y + vampireY * TILE_SIZE - dy * back,
  );
}

const channels = (hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));

/** The color `amount` of the way, from 0 to 1, along a list of colors. */
function blend(colors, amount) {
  const at = amount * (colors.length - 1);
  const first = Math.min(Math.floor(at), colors.length - 2);
  const [a, b] = [channels(colors[first]), channels(colors[first + 1])];
  return `rgb(${a.map((value, i) => Math.round(value + (b[i] - value) * (at - first))).join(",")})`;
}

// Each band of the sky, from the top down: night, twilight, dawn.
const SKY = [
  ["#060919", "#121a48", "#4a69a8"],
  ["#0a1028", "#1f2a68", "#7a8fc4"],
  ["#101a3c", "#33408c", "#b3aece"],
  ["#182550", "#5560ae", "#ecc9a4"],
  ["#223266", "#8583c4", "#f9dc90"],
];

/**
 * The sky from deep night (light 0) to sunrise (light 1). It never flashes: it only follows light.
 * No star is drawn inside `quiet`, a { left, top, right, bottom } where text is read.
 */
export function drawSky(ctx, width, height, light, quiet = null) {
  const bands = SKY.length;
  const band = Math.ceil(height / bands);
  for (let i = 0; i < bands; i += 1) {
    ctx.fillStyle = blend(SKY[i], light);
    ctx.fillRect(0, i * band, width, band);
    if (i === 0) continue;
    // Two dithered rows soften the edge between bands.
    for (let x = i % 2; x < width; x += 2) ctx.fillRect(x, i * band - 1, 1, 1);
    for (let x = i % 4; x < width; x += 4) ctx.fillRect(x, i * band - 3, 1, 1);
  }

  const moonX = Math.round(width * 0.82);
  const moonY = Math.round(height * (0.12 + light * 0.3));
  ctx.globalAlpha = Math.max(0, 1 - light * 1.6);
  for (let i = 0; i < 60; i += 1) {
    const x = noise(i, 3, width);
    const y = noise(i, 11, Math.ceil(height * 0.7));
    if (quiet && x >= quiet.left && x <= quiet.right && y >= quiet.top && y <= quiet.bottom) continue;
    if (Math.abs(x - moonX) < 14 && Math.abs(y - moonY) < 14) continue;
    ctx.fillStyle = i % 5 === 0 ? "#ffffff" : "#8f9fd6";
    ctx.fillRect(x, y, 1, 1);
  }
  ctx.globalAlpha = 1;
  drawMoon(ctx, moonX, moonY);

  if (light > 0.55) {
    const rise = (light - 0.55) / 0.45;
    disc(ctx, Math.round(width * 0.2), Math.round(height - 12 - rise * 14), 13, "#fff0b8");
  }
  drawSkyline(ctx, width, height, light);
}

/** A crescent: a disc without the pixels of a second one beside it. */
function drawMoon(ctx, cx, cy) {
  ctx.fillStyle = "#dfe6ff";
  for (let dy = -11; dy <= 11; dy += 1) {
    for (let dx = -11; dx <= 11; dx += 1) {
      const lit = dx * dx + dy * dy <= 122 && (dx - 4) ** 2 + (dy + 3) ** 2 > 82;
      if (lit) ctx.fillRect(cx + dx, cy + dy, 1, 1);
    }
  }
}

function disc(ctx, cx, cy, radius, color) {
  ctx.fillStyle = color;
  for (let dy = -radius; dy <= radius; dy += 1) {
    const half = Math.floor(Math.sqrt(radius * radius - dy * dy));
    ctx.fillRect(cx - half, cy + dy, half * 2 + 1, 1);
  }
}

function drawSkyline(ctx, width, height, light) {
  ctx.fillStyle = blend(["#04060f", "#27305a"], light);
  for (let x = 0; x < width; x += 8) ctx.fillRect(x, height - 8 - noise(x, 1, 5), 8, 14);
  const towers = [0.08, 0.3, 0.62, 0.9];
  towers.forEach((at, i) => {
    const left = Math.round(width * at);
    const tall = 20 + noise(i, 5, 14);
    ctx.fillRect(left, height - tall, 9, tall);
    for (let row = 0; row < 6; row += 1) ctx.fillRect(left - 1 + row, height - tall - row, 11 - row * 2, 1);
  });
  ctx.fillStyle = "#ffe08a";
  towers.forEach((at, i) => ctx.fillRect(Math.round(width * at) + 4, height - 14 - noise(i, 5, 6), 1, 2));
}

/** A drop of blood in pixels, for the vial and the share image. */
export function drawDrop(ctx, x, y, scale = 1) {
  const rows = ["..#..", "..#..", ".###.", "#####", "#####", ".###."];
  ctx.fillStyle = BLOOD;
  rows.forEach((row, dy) =>
    [...row].forEach((on, dx) => on === "#" && ctx.fillRect(x + dx * scale, y + dy * scale, scale, scale)),
  );
}
