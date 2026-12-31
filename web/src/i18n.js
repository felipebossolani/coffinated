// Every word on screen comes from i18n/*.json through here.
import { recall, remember } from "./storage.js";

export const LANGUAGES = ["en", "pt-BR", "es"];
const DEFAULT = "en";

let language = DEFAULT;
let copy = {};

/** The supported language closest to a tag such as "pt" or "es-MX", or undefined. */
export function matchLanguage(tag) {
  const base = String(tag ?? "").toLowerCase().split("-")[0];
  return LANGUAGES.find((known) => known.toLowerCase().split("-")[0] === base);
}

/** ?lang=, then the saved choice, then the browser's languages, then English. */
export function firstLanguage({ query, saved, preferred }) {
  return (
    matchLanguage(query) ?? matchLanguage(saved) ?? preferred.map(matchLanguage).find(Boolean) ?? DEFAULT
  );
}

export const detectLanguage = () =>
  firstLanguage({
    query: new URLSearchParams(location.search).get("lang"),
    saved: recall("lang"),
    preferred: navigator.languages ?? [navigator.language],
  });

export async function useLanguage(next, { save = false } = {}) {
  const response = await fetch(new URL(`../i18n/${next}.json`, import.meta.url));
  if (!response.ok) throw new Error(`no translation file for ${next}`);
  copy = await response.json();
  language = next;
  if (save) remember("lang", next);
  document.documentElement.lang = next;
  translatePage();
}

export const currentLanguage = () => language;

export function t(key, values = {}) {
  const text = copy[key];
  if (text === undefined) throw new Error(`missing translation: ${key}`);
  return text.replace(/\{(\w+)\}/g, (_, name) =>
    typeof values[name] === "number" ? number(values[name]) : String(values[name]),
  );
}

export const number = (value) => new Intl.NumberFormat(language).format(value);

const counted = (noun, count) =>
  t(`${noun}.${new Intl.PluralRules(language).select(count) === "one" ? "one" : "other"}`, { count });

export const drops = (count) => counted("drops", count);
export const states = (count) => counted("states", count);

/** The date of a day of the year, without the year, such as "January 1". */
export const dateOfDay = (day, year) =>
  new Intl.DateTimeFormat(language, { day: "numeric", month: "long", timeZone: "UTC" }).format(
    new Date(Date.UTC(year, 0, day)),
  );

/** Fills every element that names a key in data-t, data-t-label or data-t-content. */
function translatePage() {
  for (const node of document.querySelectorAll("[data-t]")) node.textContent = t(node.dataset.t);
  for (const node of document.querySelectorAll("[data-t-label]")) {
    node.setAttribute("aria-label", t(node.dataset.tLabel));
  }
  for (const node of document.querySelectorAll("[data-t-content]")) {
    node.setAttribute("content", t(node.dataset.tContent));
  }
  for (const node of document.querySelectorAll("[data-lang]")) {
    node.setAttribute("aria-pressed", String(node.dataset.lang === language));
  }
}
