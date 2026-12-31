// Plays the game in a headless browser and saves screenshots to .shots/ (never committed).
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { launch } from "./browser.mjs";
import { serve } from "./serve.mjs";
import { ROOT } from "./toolchain.mjs";

const SIZES = [
  { name: "desktop", width: 1280, height: 720 },
  { name: "phone", width: 390, height: 844, scale: 2, touch: true },
];
const KEYS = { u: "ArrowUp", r: "ArrowRight", d: "ArrowDown", l: "ArrowLeft" };
const DAY = 3;

const folder = join(ROOT, ".shots");
await mkdir(folder, { recursive: true });
const site = await serve();
const browser = await launch();
const settle = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function shoot({ name, ...size }, lang) {
  const page = await browser.newPage(size);
  const snap = (what) => page.screenshot(join(folder, `${name}-${lang}-${what}.png`));
  const click = (selector) =>
    page.evaluate((one) => [...document.querySelectorAll(one)].find((node) => node.offsetParent).click(), selector);

  await page.goto(`${site.url}?day=${DAY}&lang=${lang}`);
  await page.onScreen("title");
  await settle(200);
  await snap("title");
  await click("#play-tutorial");
  await settle(200);
  await snap("tutorial");
  await click('[data-action="menu"]');
  await settle(100);
  await snap("pause");
  await click('[data-action="quit"]');

  await click('[data-action="vaults"]');
  await settle(100);
  await snap("campaign");
  await click('[data-action="quit"]');

  await click("#play-daily");
  const steps = await page.evaluate(
    async (day) => (await (await fetch("levels/daily.json")).json())[day - 1].steps,
    DAY,
  );
  const half = Math.floor(steps.length * 0.6);
  for (const letter of steps.slice(0, half)) await page.press(KEYS[letter]);
  await settle(900);
  await snap("play");
  for (const letter of steps.slice(half)) await page.press(KEYS[letter]);
  await page.onScreen("result");
  await settle(2500);
  await snap("result");
  const card = await page.evaluate(async () => {
    let file;
    navigator.canShare = () => true;
    navigator.share = async ({ files }) => ([file] = files);
    [...document.querySelectorAll('[data-action="share"]')].find((node) => node.offsetParent).click();
    while (!file) await new Promise((resolve) => setTimeout(resolve, 20));
    const bytes = new Uint8Array(await file.arrayBuffer());
    return btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(""));
  });
  await writeFile(join(folder, `${name}-${lang}-card.png`), Buffer.from(card, "base64"));
  await page.evaluate(() => (document.getElementById("result-screen").scrollTop = 9999));
  await settle(100);
  await snap("result-end");

  await click('[data-action="quit"]');
  await click('[data-action="about"]');
  await settle(100);
  await snap("about");

  // Two pushes to the right and two down empty the first tutorial vial.
  await click('[data-action="quit"]');
  await click("#play-tutorial");
  for (const letter of "ldrrurdd") await page.press(KEYS[letter]);
  await settle(1500);
  await snap("sunrise");
  if (page.problems.length > 0) console.error(name, lang, page.problems);
  await page.close();
}

try {
  await Promise.all([
    ...SIZES.map((size) => shoot(size, "en")),
    shoot(SIZES[1], "pt-BR"),
    shoot(SIZES[1], "es"),
  ]);
  console.log(`screenshots in ${folder}`);
} finally {
  await browser.close();
  site.close();
}
