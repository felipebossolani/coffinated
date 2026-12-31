// Translations, dates and page text, without a browser.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { chosenDay, dayOfYear, vaultOfDay, yearWith } from "../web/src/daily.js";
import { WINGS } from "../web/src/campaign.js";
import { firstLanguage } from "../web/src/i18n.js";
import { stepTime } from "../web/src/replay.js";
import { badRows } from "../web/src/sprites.js";
import { readJson } from "./support.mjs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const LANGUAGES = ["en", "pt-BR", "es"];
const copies = Object.fromEntries(LANGUAGES.map((lang) => [lang, readJson(`web/i18n/${lang}.json`)]));
const sources = readdirSync(new URL("../web/src", import.meta.url)).map((name) => read(`web/src/${name}`));
const page = read("web/index.html");

test("Should_HaveTheSameKeysAndValues_When_ComparingLanguages", () => {
  const blanks = (text) => (text.match(/\{\w+\}/g) ?? []).sort();
  for (const lang of LANGUAGES) {
    assert.deepEqual(Object.keys(copies[lang]).sort(), Object.keys(copies.en).sort(), lang);
    for (const [key, text] of Object.entries(copies[lang])) {
      assert.ok(text.trim(), `${lang} ${key} is empty`);
      assert.deepEqual(blanks(text), blanks(copies.en[key]), `${lang} ${key}`);
    }
  }
});

test("Should_FindEveryKey_When_ThePageOrTheCodeNamesOne", () => {
  const named = [
    ...[...page.matchAll(/data-t(?:-label|-content)?="([^"]+)"/g)].map(([, key]) => key),
    ...sources.flatMap((text) => [...text.matchAll(/["'`]([a-z0-9]+\.[a-z_]+)["'`]/g)].map(([, key]) => key))
      .filter((key) => Object.keys(copies.en).some((known) => known.split(".")[0] === key.split(".")[0])),
    ...["tutorial", "campaign"].flatMap((name) => readJson(`web/levels/${name}.json`)).map((level) => level.name_key),
    ...WINGS.map((wing) => `wing.${wing}`),
  ];
  assert.ok(named.length > 60);
  // hint.first_push is completed with .keys or .touch by the code that shows it.
  const missing = named.filter((key) => key !== "hint.first_push" && !(key in copies.en));
  assert.deepEqual(missing, []);
});

test("Should_KeepTheNameAsItIs_When_Translating", () => {
  for (const lang of LANGUAGES) assert.doesNotMatch(JSON.stringify(copies[lang]), /cafeinad|ataudad|caixonad/i);
  assert.match(page, /<h1>Coffinated<\/h1>/);
});

test("Should_NotUseTheTrademark_When_NamingOrPromotingTheGame", () => {
  assert.doesNotMatch(page, /sokoban/i);
  for (const lang of LANGUAGES) {
    for (const [key, text] of Object.entries(copies[lang])) {
      if (key !== "about.inspired") assert.doesNotMatch(text, /sokoban/i, `${lang} ${key}`);
    }
  }
});

test("Should_PickTheLanguageInOrder_When_SeveralAreKnown", () => {
  assert.equal(firstLanguage({ query: "es", saved: "en", preferred: ["pt-BR"] }), "es");
  assert.equal(firstLanguage({ query: null, saved: "pt-BR", preferred: ["es"] }), "pt-BR");
  assert.equal(firstLanguage({ query: "xx", saved: null, preferred: ["fr-FR", "es-MX"] }), "es");
  assert.equal(firstLanguage({ query: null, saved: null, preferred: ["pt-PT"] }), "pt-BR");
  assert.equal(firstLanguage({ query: null, saved: null, preferred: ["ja"] }), "en");
});

test("Should_UseTheUtcDate_When_ChoosingTheDay", () => {
  assert.equal(dayOfYear(new Date("2027-01-01T00:00:00Z")), 1);
  assert.equal(dayOfYear(new Date("2027-12-31T23:59:59Z")), 365);
  assert.equal(dayOfYear(new Date("2028-12-31T12:00:00Z")), 366);
  assert.equal(dayOfYear(new Date("2027-06-01T23:30:00-03:00")), dayOfYear(new Date("2027-06-02T12:00:00Z")));
  const now = new Date("2027-02-01T12:00:00Z");
  assert.equal(chosenDay("?day=200", now), 200);
  for (const bad of ["", "?day=0", "?day=367", "?day=-1", "?day=1e2", "?day=abc"]) {
    assert.equal(chosenDay(bad, now), 32, bad);
  }
  assert.equal(yearWith(366, now), 2028);
  assert.equal(yearWith(365, now), 2027);
});

test("Should_RepeatInOrder_When_ThePackIsShorterThanTheYear", () => {
  assert.equal(vaultOfDay(["a", "b", "c"], 4), "a");
  assert.equal(vaultOfDay(["a", "b", "c"], 366), "c");
});

test("Should_FinishWithinTenSeconds_When_AReplayIsLong", () => {
  for (const length of [0, 1, 50, 213, 5000]) assert.ok(stepTime([length, 20]) * Math.max(length, 20) <= 10000);
});

test("Should_BeSixteenPixelsSquare_When_ASpriteIsDrawn", () => {
  assert.deepEqual(badRows(), []);
});

test("Should_CreditTheAuthor_When_ReadingAnyReadme", () => {
  for (const name of ["README.md", "README.pt-BR.md", "README.es.md"]) {
    const text = read(name);
    assert.match(text, /https:\/\/x\.com\/felipebossolani/);
    assert.match(text, /https:\/\/github\.com\/felipebossolani/);
    assert.match(text, /0\.0\.28/);
  }
  assert.match(page, /<meta name="author" content="Felipe Bossolani">/);
});

test("Should_OpenLinksSafely_When_TheyLeaveThePage", () => {
  for (const [link] of page.matchAll(/<a [^>]*href="https[^>]*>/g)) {
    assert.match(link, /target="_blank"/);
    assert.match(link, /rel="noopener"/);
  }
});
