// Draws web/og.png, the picture shown when the page is linked, with the game's own art.
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { launch } from "./browser.mjs";
import { serve } from "./serve.mjs";
import { ROOT } from "./toolchain.mjs";

const site = await serve();
const browser = await launch();
try {
  const page = await browser.newPage({ width: 800, height: 600 });
  await page.goto(site.url);
  await page.onScreen("title");
  const picture = await page.evaluate(async () => {
    const { drawSky } = await import("./src/render.js");
    const { sprite } = await import("./src/sprites.js");
    const { X_LOGO } = await import("./src/share.js");
    const [width, height, pixel] = [1200, 675, 5];

    const art = new OffscreenCanvas(width / pixel, height / pixel);
    const small = art.getContext("2d");
    // A little taller than the picture, so that the rooftops stay behind the wall.
    drawSky(small, art.width, art.height + 12, 0.18, { left: 10, top: 12, right: 164, bottom: 56 });
    // A shelf of stone with the whole family on it, and one crypt left open.
    small.fillStyle = "#2b3d75";
    small.fillRect(0, 99, art.width, 36);
    small.fillStyle = "#6a86cc";
    small.fillRect(0, 99, art.width, 1);
    small.fillStyle = "#1b2850";
    for (let row = 0; row < 3; row += 1) {
      small.fillRect(0, 108 + row * 9, art.width, 1);
      for (let x = row % 2 ? 6 : 16; x < art.width; x += 22) small.fillRect(x, 100 + row * 9, 1, 8);
    }
    const put = (name, x) => small.drawImage(sprite(name), x, 84);
    put("vampire_right", 88);
    put("coffin", 104);
    put("crypt", 152);
    for (const x of [176, 200]) {
      put("crypt", x);
      put("coffin", x);
    }

    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(art, 0, 0, width, height);
    const serif = '"Iowan Old Style", Palatino, Georgia, serif';
    ctx.fillStyle = "#f2f4ff";
    ctx.font = `700 148px ${serif}`;
    ctx.fillText("Coffinated", 64, 190);
    ctx.fillStyle = "#b9c4ee";
    ctx.font = `italic 42px ${serif}`;
    ctx.fillText("The solver proved it can be done. Can you?", 70, 262);
    ctx.fillStyle = "#f2f4ff";
    ctx.font = "600 32px system-ui, sans-serif";
    ctx.fillText("@felipebossolani", 116, 625);
    ctx.translate(66, 596);
    ctx.scale(1.5, 1.5);
    ctx.fill(new Path2D(X_LOGO));

    const bytes = new Uint8Array(await (await canvas.convertToBlob({ type: "image/png" })).arrayBuffer());
    return btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(""));
  });
  await writeFile(join(ROOT, "web/og.png"), Buffer.from(picture, "base64"));
  console.log("web/og.png");
} finally {
  await browser.close();
  site.close();
}
