// The game in a real browser: layout, language, input, results and sharing.
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { launch } from "../tools/browser.mjs";
import { serve } from "../tools/serve.mjs";
import { readJson } from "./support.mjs";

const LANGUAGES = ["en", "pt-BR", "es"];
const KEYS = { u: "ArrowUp", r: "ArrowRight", d: "ArrowDown", l: "ArrowLeft" };
const daily = readJson("web/levels/daily.json");
const campaign = readJson("web/levels/campaign.json");
const tutorial = readJson("web/levels/tutorial.json");
const longest = daily.reduce((a, b) => (b.states > a.states ? b : a));

let site;
let browser;
before(async () => {
  site = await serve();
  browser = await launch();
});
after(async () => {
  await browser?.close();
  site?.close();
});

const click = (page, selector) =>
  page.evaluate((one) => [...document.querySelectorAll(one)].find((node) => node.offsetParent).click(), selector);

async function open(query, size = {}) {
  const page = await browser.newPage({ width: 390, height: 844, calm: true, ...size });
  await page.goto(`${site.url}${query}`);
  await page.onScreen("title");
  return page;
}

async function solve(page, level) {
  for (const letter of level.steps) await page.press(KEYS[letter]);
  await page.onScreen("result");
}

/** Text cut off or sticking out of its box or the page, on the screen being shown. */
const overflowing = () => {
  const shown = [...document.querySelectorAll("#app *, #app")].filter((node) => node.offsetParent && node.textContent.trim());
  const found = shown.filter((node) => {
    const box = node.getBoundingClientRect();
    const scrolls = getComputedStyle(node).display !== "inline" && node.scrollWidth > node.clientWidth + 1;
    return scrolls || box.left < -0.5 || box.right > innerWidth + 0.5;
  });
  // Words wider than the box that holds them do not always count as scrolling, so measure them too.
  const walker = document.createTreeWalker(document.getElementById("app"), NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const holder = walker.currentNode.parentElement;
    if (!holder.offsetParent || !walker.currentNode.data.trim()) continue;
    const range = document.createRange();
    range.selectNodeContents(walker.currentNode);
    const [text, box] = [range.getBoundingClientRect(), holder.getBoundingClientRect()];
    if (text.right > box.right + 1 || text.left < box.left - 1) found.push(holder);
  }
  return found.map((node) => `${node.tagName} #${node.id} "${node.textContent.trim().slice(0, 40)}"`);
};

const smallTargets = () =>
  [...document.querySelectorAll("#app button, #app .credits a, #app .source")]
    .filter((node) => node.offsetParent)
    .map((node) => ({ name: node.textContent.trim() || node.ariaLabel, box: node.getBoundingClientRect() }))
    .filter(({ box }) => box.height < 43.5 || box.width < 43.5)
    .map(({ name, box }) => `${name} ${box.width}x${box.height}`);

describe("Coffinated in a browser", { concurrency: 6 }, () => {
  for (const lang of LANGUAGES) {
    test(`Should_FitEveryScreenAt360Pixels_When_LanguageIs_${lang}`, async () => {
      // Day 366 has the longest day number, and this vault the most states to write.
      const page = await open(`?lang=${lang}&day=366`, { width: 360, height: 640, touch: true });
      const check = async (where) => {
        assert.deepEqual(await page.evaluate(overflowing), [], where);
        assert.deepEqual(await page.evaluate(smallTargets), [], where);
      };
      await check("title");
      await click(page, '[data-action="about"]');
      await check("about");
      await click(page, '[data-action="quit"]');
      await click(page, "#play-daily");
      await check("daily");
      await click(page, '[data-action="menu"]');
      await check("pause");
      await click(page, '[data-action="give-up"]');
      await check("gave up");
      await click(page, '[data-action="quit"]');
      await click(page, "#play-tutorial");
      for (const level of tutorial) {
        await page.onScreen("play");
        await check(level.name_key);
        await solve(page, level);
        await check(`${level.name_key} result`);
        if (level !== tutorial.at(-1)) await click(page, "#next-vault");
      }
      assert.deepEqual(page.problems, []);
      await page.close();
    });
  }

  for (const lang of LANGUAGES) {
    test(`Should_FitEveryCampaignVaultAt360Pixels_When_LanguageIs_${lang}`, async () => {
      const page = await open(`?lang=${lang}`, { width: 360, height: 640, touch: true });
      await click(page, '[data-action="vaults"]');
      const check = async (where) => {
        assert.deepEqual(await page.evaluate(overflowing), [], where);
        assert.deepEqual(await page.evaluate(smallTargets), [], where);
      };
      for (const [index, level] of campaign.entries()) {
        await click(page, `.wing [data-vault="${index}"]`);
        await check(level.name_key);
        await click(page, '[data-action="menu"]');
        if (index === 0) await check("campaign pause");
        await click(page, '[data-action="give-up"]');
        await check(`${level.name_key} result`);
        await click(page, '[data-action="vaults"]');
      }
      // The widest the list ever gets: every vault with its mark.
      await page.evaluate((levels) => {
        for (const { name_key, pushes } of levels) localStorage.setItem(`coffinated.campaign.${name_key}`, pushes);
      }, campaign);
      await page.goto(`${site.url}?lang=${lang}`);
      await page.onScreen("title");
      await check("finished title");
      await click(page, '[data-action="vaults"]');
      await check("finished campaign");
      assert.deepEqual(page.problems, []);
      await page.close();
    });
  }

  test("Should_KeepProgressAndMoveOn_When_ACampaignVaultIsCleared", async () => {
    const page = await open("?lang=en");
    await page.evaluate(() => localStorage.clear());
    await click(page, '[data-action="vaults"]');
    await click(page, "#campaign-next");
    await solve(page, campaign[0]);
    assert.equal(await page.evaluate(() => document.getElementById("result-title").textContent), "Perfect Night");
    await click(page, "#next-vault");
    assert.equal(await page.evaluate(() => document.getElementById("vault-name").textContent), "Choir Loft");
    await page.goto(`${site.url}?lang=en`);
    await page.onScreen("title");
    await click(page, '[data-action="vaults"]');
    const seen = await page.evaluate(() => [
      document.getElementById("campaign-summary").textContent,
      document.querySelector('.wing [data-vault="0"]').getAttribute("aria-label"),
      document.getElementById("campaign-next").textContent,
    ]);
    assert.deepEqual(seen, [
      "1 of 40 vaults cleared · Perfect Nights: 1",
      "1. Candle Row. Perfect Night",
      "Play: Choir Loft",
    ]);
    await page.close();
  });

  test("Should_StillPlay_When_StorageIsBlocked", async () => {
    const page = await open("");
    await page.evaluate(() => {
      Storage.prototype.getItem = Storage.prototype.setItem = () => { throw new Error("blocked"); };
    });
    await click(page, '[data-action="vaults"]');
    await click(page, "#campaign-next");
    await solve(page, campaign[0]);
    assert.deepEqual(page.problems, []);
    await page.close();
  });

  test("Should_ShowSunriseAndRecover_When_TheVialIsEmpty", async () => {
    const page = await open("");
    await click(page, "#play-tutorial");
    // Two pushes to the right and two down spend the four drops away from the crypt.
    for (const letter of "ldrrurdd") await page.press(KEYS[letter]);
    const sunrise = () => !document.getElementById("sunrise").hidden;
    assert.ok(await page.evaluate(sunrise), "the vial never ran out");
    assert.equal(await page.evaluate(() => document.getElementById("blood-count").textContent), "0");
    await click(page, '#sunrise [data-action="undo"]');
    assert.equal(await page.evaluate(sunrise), false);
    assert.equal(await page.evaluate(() => document.getElementById("blood-count").textContent), "1");
    await page.close();
  });

  test("Should_ShowThePerfectNightAndTheRealNumbers_When_TheMinimumIsMatched", async () => {
    const page = await open(`?day=${longest.day}`);
    await click(page, "#play-daily");
    await solve(page, longest);
    const shown = await page.evaluate(() =>
      ["result-title", "proof-minimum", "proof-states", "proof-source"].map((id) => document.getElementById(id).textContent),
    );
    assert.equal(shown[0], "Perfect Night");
    assert.equal(shown[1], `${longest.pushes} drops`);
    assert.equal(shown[2], `${longest.states.toLocaleString("en")} states`);
    assert.match(shown[3], /^Proven just now/);
    await page.close();
  });

  test("Should_ProveInUnderASecond_When_ThePhoneIsSlow", async () => {
    const page = await open(`?day=${longest.day}`, { slowdown: 6 });
    await click(page, "#play-daily");
    await click(page, '[data-action="menu"]');
    await click(page, '[data-action="give-up"]');
    const text = await page.evaluate(() => document.getElementById("proof-source").textContent);
    const ms = Number(text.match(/([\d,]+) ms/)[1].replace(",", ""));
    console.log(`slowest vault, 6x slower processor: ${ms} ms`);
    assert.ok(ms < 1000, `${ms} ms`);
    await page.close();
  });

  test("Should_SwitchLanguageWithoutReloading_When_AButtonIsPressed", async () => {
    const page = await open("?lang=en");
    await page.evaluate(() => (window.sameVisit = true));
    await click(page, '[data-lang="pt-BR"]');
    await page.until(() => document.documentElement.lang === "pt-BR");
    const now = await page.evaluate(() => ({
      same: window.sameVisit,
      name: document.querySelector("h1").textContent,
      button: document.querySelector("#play-daily span").textContent,
      meta: document.querySelector('meta[name="description"]').content,
      query: location.search,
    }));
    assert.deepEqual([now.same, now.name, now.button], [true, "Coffinated", "Caixão do Dia"]);
    assert.match(now.meta, /^Você é um vampiro/);
    assert.match(now.query, /lang=pt-BR/);
    await page.goto(site.url);
    await page.onScreen("title");
    assert.equal(await page.evaluate(() => document.documentElement.lang), "pt-BR", "the choice is remembered");
    await page.close();
  });

  test("Should_Walk_When_AFingerSwipes", async () => {
    const page = await open("", { touch: true });
    await click(page, "#play-tutorial");
    await page.swipe([[200, 400], [200, 415], [200, 432]]);
    await page.until(() => document.getElementById("blood-count").textContent === "3");
    await page.close();
  });

  test("Should_ShareAPictureAndASignedLink_When_SharingIsAvailable", async () => {
    const page = await open("?day=12&lang=es");
    await page.evaluate(() => {
      navigator.canShare = () => true;
      navigator.share = async ({ files, text }) => {
        const image = await createImageBitmap(files[0]);
        window.shared = { text, name: files[0].name, type: files[0].type, size: [image.width, image.height] };
      };
    });
    await click(page, "#play-daily");
    await solve(page, daily[11]);
    await click(page, '[data-action="share"]');
    await page.until(() => window.shared);
    const { text, name, type, size } = await page.evaluate(() => window.shared);
    assert.deepEqual([name, type, size], ["coffinated-day-12.png", "image/png", [1200, 675]]);
    const lines = text.split("\n");
    assert.match(lines.at(-2), /\?day=12&lang=es$/);
    assert.equal(lines.at(-1), "por @felipebossolani");
    assert.ok(lines.includes("Noche Perfecta"));
    await page.close();
  });

  test("Should_DownloadThePictureAndCopyTheText_When_SharingIsNotAvailable", async () => {
    const page = await open("?day=12");
    await page.evaluate(() => {
      navigator.canShare = undefined;
      navigator.clipboard.writeText = async (text) => (window.copied = text);
      HTMLAnchorElement.prototype.click = function () { window.saved = this.download; };
    });
    await click(page, "#play-daily");
    await solve(page, daily[11]);
    await click(page, '[data-action="share"]');
    await page.until(() => window.copied && window.saved);
    assert.equal(await page.evaluate(() => window.saved), "coffinated-day-12.png");
    assert.match(await page.evaluate(() => window.copied), /by @felipebossolani$/);
    await page.close();
  });

  test("Should_HideTheCredits_When_Playing", async () => {
    const page = await open("");
    const visible = () => [...document.querySelectorAll(".credits")].some((node) => node.offsetParent);
    assert.equal(await page.evaluate(visible), true);
    await click(page, "#play-daily");
    assert.equal(await page.evaluate(visible), false);
    await page.close();
  });
});
