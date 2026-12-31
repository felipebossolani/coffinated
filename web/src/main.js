// Screens, and the flow between them. Rules come from engine.js, words from i18n.js.
import { isSoundOn, sound, toggleSound } from "./audio.js";
import { PER_WING, WINGS, bestOf, isPerfect, progressOf, recordBest, wingOf } from "./campaign.js";
import { chosenDay, vaultOfDay, yearWith } from "./daily.js";
import { TILE, decodeSteps, loadEngine } from "./engine.js";
import * as i18n from "./i18n.js";
import { listen } from "./input.js";
import { boardSize, drawBoard, drawSky } from "./render.js";
import { createReplay } from "./replay.js";
import { cardFile, download, share } from "./share.js";
import { recall, remember } from "./storage.js";

const { t, drops } = i18n;
const $ = (id) => document.getElementById(id);
const app = $("app");
const calm = matchMedia("(prefers-reduced-motion: reduce)");

const MOVE_MS = 110;
/** The live proof is refused past this many states; every shipped vault needs fewer. */
const LIVE_STATES = 30000;

let engine;
let packs;
let day;
/** The vault being played: { mode, index, level, session, view, trail, undone, facing, motion }. */
let game = null;
/** What the result screen shows: { result, proof, replay }. */
let ending = null;
let light = 0;

// ---- Screens

function show(screen) {
  app.dataset.screen = screen;
  draw();
}
const isPlaying = () => app.dataset.screen === "play";

function vaultName() {
  return game.mode === "daily" ? t("vault.daily", { day }) : t(game.level.name_key);
}

function describeTitle() {
  const level = vaultOfDay(packs.daily, day);
  $("daily-date").textContent = `${t("title.day", { day })} · ${dayDate()} · ${t(`tier.${level.tier}`)}`;
  $("daily-hook").textContent = t("title.hook", { drops: drops(level.pushes) });
  const best = recall(`best.${day}`);
  $("daily-best").hidden = best === null;
  if (best !== null) $("daily-best").textContent = t("title.best", { drops: drops(best) });
}

function describeCampaign() {
  const { campaign } = packs;
  const all = progressOf(campaign);
  const progress = t("campaign.progress", all);
  $("campaign-progress").textContent = progress;
  $("campaign-summary").textContent = `${progress} · ${t("campaign.perfect", { count: all.perfect })}`;
  $("campaign-next").textContent = t("campaign.next", { name: t(campaign[all.next].name_key) });
  $("campaign-next").dataset.vault = all.next;
  $("wings").replaceChildren(
    ...WINGS.map((wing, at) => describeWing(wing, at * PER_WING, campaign.slice(at * PER_WING, (at + 1) * PER_WING))),
  );
}

function describeWing(wing, first, levels) {
  const section = document.createElement("section");
  section.className = "wing";
  const title = document.createElement("h3");
  const count = document.createElement("small");
  const { cleared, total } = progressOf(levels);
  count.textContent = `${i18n.number(cleared)} / ${i18n.number(total)}`;
  title.append(t(`wing.${wing}`), count);
  const vaults = document.createElement("div");
  vaults.append(...levels.map((level, index) => describeVault(level, first + index)));
  section.append(title, vaults);
  return section;
}

function describeVault(level, index) {
  const button = document.createElement("button");
  const best = bestOf(level);
  const perfect = isPerfect(level);
  const number = index + 1;
  button.dataset.vault = index;
  button.textContent = i18n.number(number);
  if (best !== null) {
    button.className = perfect ? "is-perfect" : "is-cleared";
    const mark = document.createElement("b");
    mark.textContent = perfect ? "☾" : "✓";
    button.append(mark);
  }
  const state = perfect
    ? t("result.perfect")
    : best === null ? t("campaign.open") : t("campaign.best", { drops: drops(best) });
  button.title = t(level.name_key);
  button.setAttribute("aria-label", t("campaign.vault", { number, name: t(level.name_key), state }));
  return button;
}

const dayDate = () => i18n.dateOfDay(day, yearWith(day, new Date()));

/** Writes every text that depends on state. Called after a change of language too. */
function describe() {
  for (const node of document.querySelectorAll('[data-action="sound"]')) {
    node.textContent = t(isSoundOn() ? "action.sound_on" : "action.sound_off");
  }
  describeTitle();
  describeCampaign();
  if (game) describeGame();
  if (ending) describeResult();
}

function describeGame() {
  const { view, level, mode } = game;
  for (const node of document.querySelectorAll("[data-campaign-only]")) node.hidden = mode !== "campaign";
  $("vault-name").textContent = vaultName();
  $("blood-count").textContent = i18n.number(view.blood);
  $("proven").textContent = t("hud.proven", { count: view.minimum });
  $("vial").setAttribute(
    "aria-label",
    t("hud.vial", { drops: drops(view.blood), capacity: view.capacity, minimum: view.minimum }),
  );
  $("vial-fill").style.width = `${(100 * view.blood) / view.capacity}%`;
  // Finishing with the blood at this mark is a Perfect Night.
  $("vial-mark").style.width = `${(100 * (view.capacity - view.minimum)) / view.capacity}%`;

  const placed = view.tiles.filter((tile) => (tile & TILE.coffin) !== 0 && (tile & TILE.crypt) !== 0).length;
  const coffins = view.tiles.filter((tile) => (tile & TILE.coffin) !== 0).length;
  $("board").setAttribute(
    "aria-label",
    t("a11y.board", { width: view.width, height: view.height, placed, coffins }),
  );
  for (const node of document.querySelectorAll('.controls [data-action="undo"]')) node.disabled = !view.canUndo;
  for (const node of document.querySelectorAll('[data-action="redo"]')) node.disabled = !view.canRedo;
  $("sunrise").hidden = view.status !== "sunrise";

  $("hint").hidden = mode !== "tutorial" || view.status !== "playing";
  if (mode === "tutorial") {
    const key = level.name_key.replace("vault.", "hint.");
    const touch = matchMedia("(pointer: coarse)").matches ? "touch" : "keys";
    $("hint").textContent = t(key === "hint.first_push" ? `${key}.${touch}` : key);
  }
}

function describeResult() {
  const { result, proof } = ending;
  result.name = game.mode === "daily" ? t("title.daily") : t(game.level.name_key);
  result.date = {
    daily: () => `${t("title.day", { day })}, ${dayDate()}`,
    campaign: () => t(`wing.${wingOf(game.index)}`),
    tutorial: () => "",
  }[game.mode]();
  const kind = result.perfect ? "perfect" : result.cleared ? "cleared" : "gave_up";
  $("result-screen").classList.toggle("is-perfect", result.perfect);
  $("result-title").textContent = t(`result.${kind}`);
  $("result-body").textContent = t(`result.${kind}_body`, {
    drops: drops(result.cleared ? result.spent : result.minimum),
    minimum: result.minimum,
  });
  $("replay-yours").querySelector("b").textContent = i18n.number(result.spent);
  $("replay-optimal").querySelector("b").textContent = i18n.number(proof.pushes);
  $("proof-minimum").textContent = drops(proof.pushes);
  $("proof-states").textContent = i18n.states(proof.states);
  $("proof-source").textContent = proof.live
    ? t("proof.live", { ms: Math.max(1, Math.round(proof.ms)) })
    : t("proof.stored");
  $("next-vault").hidden = game.mode === "daily" || game.index + 1 >= packs[game.mode].length;
  if (ending.message) $("share-message").textContent = t(ending.message);
}

// ---- Play

function start(mode, index = 0) {
  closeGame();
  const level = mode === "daily" ? vaultOfDay(packs.daily, day) : packs[mode][index];
  const session = engine.open(level);
  game = { mode, index, level, session, view: session.view(), trail: [], undone: [], facing: 2, motion: null };
  if (mode === "daily") setQuery("day", day);
  $("announcer").textContent = "";
  describeGame();
  show("play");
}

function closeGame() {
  ending?.replay.close();
  ending = null;
  game?.session.close();
  game = null;
}

function step(dir) {
  const before = game.view;
  const played = game.session.move(dir);
  game.facing = dir;
  if (played === "blocked") {
    if (before.status === "playing") $("announcer").textContent = t("a11y.blocked");
    draw();
    return;
  }
  game.undone = [];
  advance(dir, played === "pushed", before);
}

/** Shows a step that the engine accepted. */
function advance(dir, pushed, before) {
  game.view = game.session.view();
  game.trail.push(pushed ? game.view.vampire : null);
  game.motion = calm.matches ? null : { dir, pushed, start: performance.now() };
  if (pushed) {
    sound.drag();
    $("announcer").textContent = t("a11y.pushed", { drops: drops(game.view.blood) });
    if (placedCount(game.view) > placedCount(before)) sound.crypt();
  }
  describeGame();
  draw();
  if (game.view.status === "cleared") {
    sound.clear();
    const cleared = game;
    setTimeout(() => game === cleared && game.view.status === "cleared" && isPlaying() && finish(), 700);
  }
  if (game.view.status === "sunrise") {
    sound.sunrise();
    $("announcer").textContent = `${t("sunrise.title")}. ${t("sunrise.body")}`;
  }
}

const placedCount = (view) => view.tiles.filter((tile) => tile === (TILE.coffin | TILE.crypt)).length;

function undo() {
  // The vault is closed once it is cleared; the result is on its way.
  if (game.view.status === "cleared") return;
  const steps = game.session.steps();
  if (!game.session.undo()) return;
  game.undone.push(steps.at(-1));
  game.trail.pop();
  game.facing = steps.at(-2) ?? 2;
  refresh();
}

function redo() {
  const before = game.view;
  const played = game.session.redo();
  if (played === "blocked") return;
  const dir = game.undone.pop();
  game.facing = dir;
  advance(dir, played === "pushed", before);
}

function restart() {
  game.session.restart();
  game.trail = [];
  game.undone = [];
  game.facing = 2;
  refresh();
  show("play");
}

function refresh() {
  game.motion = null;
  game.view = game.session.view();
  describeGame();
  draw();
}

// ---- Result

/** Proves the vault now. The stored proof is the fallback, and the page says which one it shows. */
function prove(level) {
  const begin = performance.now();
  const live = engine.solve(level.level, { maxStates: LIVE_STATES });
  const ms = performance.now() - begin;
  if (live.verdict === "solved" && live.pushes === level.pushes) return { ...live, live: true, ms };
  return { pushes: level.pushes, states: level.states, steps: decodeSteps(level.steps), live: false };
}

function finish() {
  const { level, session, view, mode } = game;
  const cleared = view.status === "cleared";
  const proof = prove(level);
  const result = {
    day: mode === "daily" ? day : null,
    cleared,
    perfect: view.perfect,
    spent: view.spent,
    minimum: view.minimum,
  };
  if (cleared && mode === "daily") {
    remember(`best.${day}`, Math.min(view.spent, recall(`best.${day}`) ?? Infinity));
  }
  if (cleared && mode === "campaign") recordBest(level, view.spent);
  const replay = createReplay(
    engine,
    level,
    [
      { canvas: $("replay-yours").querySelector("canvas"), steps: session.steps() },
      { canvas: $("replay-optimal").querySelector("canvas"), steps: proof.steps },
    ],
    { still: calm.matches },
  );
  ending = { result, proof, replay, message: null };
  $("share-message").textContent = "";
  describe();
  show("result");
  $("result-screen").scrollTop = 0;
  $("result-title").focus({ preventScroll: true });
  if (calm.matches) replay.finish();
  else replay.play();
}

/** What the share card needs: the vault as it was before the first step. */
function cardContent() {
  const { level } = game;
  const fresh = engine.open(level);
  const view = fresh.view();
  fresh.close();
  return { result: ending.result, view, palette: level.palette };
}

async function send(action) {
  try {
    ending.message = await action();
  } catch {
    ending.message = "share.failed";
  }
  $("share-message").textContent = ending.message ? t(ending.message) : "";
}

// ---- Drawing

const sky = $("sky");
const board = $("board");
let frame = 0;

/** The largest whole number of device pixels per art pixel at which the vault fits its stage. */
function layout() {
  const ratio = window.devicePixelRatio || 1;
  const skyScale = Math.max(2, Math.round((3 * ratio * Math.max(innerWidth, innerHeight)) / 900)) / ratio;
  const width = Math.ceil(innerWidth / skyScale);
  const height = Math.ceil(innerHeight / skyScale);
  if (sky.width !== width) sky.width = width;
  if (sky.height !== height) sky.height = height;
  if (!game || !isPlaying()) return;
  const size = boardSize(game.view);
  const room = $("stage").getBoundingClientRect();
  const fit = Math.min((room.width - 8) / size.width, (room.height - 8) / size.height);
  const scale = Math.max(1, Math.floor(fit * ratio)) / ratio;
  if (board.width !== size.width) board.width = size.width;
  if (board.height !== size.height) board.height = size.height;
  board.style.width = `${size.width * scale}px`;
  board.style.height = `${size.height * scale}px`;
}

/** Where the title screen has text, in sky pixels. The link at the top stands apart from it. */
function titleArea() {
  if (app.dataset.screen !== "title") return null;
  const scale = sky.width / innerWidth;
  const boxes = [...$("title-screen").children].slice(1).map((node) => node.getBoundingClientRect());
  return {
    left: Math.min(...boxes.map((box) => box.left)) * scale,
    right: Math.max(...boxes.map((box) => box.right)) * scale,
    top: boxes[0].top * scale,
    bottom: boxes.at(-1).bottom * scale,
  };
}

function draw() {
  if (!frame) frame = requestAnimationFrame(paint);
}

function paint(now) {
  frame = 0;
  layout();
  // The night is saved once the vault is clear, however little blood was left.
  const spent = game && game.view.status !== "cleared" ? game.view.spent / game.view.capacity : 0;
  // The sky follows the vial slowly, so that it never jumps.
  light = calm.matches || Math.abs(spent - light) < 0.005 ? spent : light + (spent - light) * 0.12;
  drawSky(sky.getContext("2d"), sky.width, sky.height, light, titleArea());

  let moving = light !== spent;
  if (game && isPlaying()) {
    const ctx = board.getContext("2d");
    ctx.clearRect(0, 0, board.width, board.height);
    const { motion, view, level, facing, trail } = game;
    const progress = motion ? Math.min(1, Math.max(0, now - motion.start) / MOVE_MS) : 1;
    drawBoard(ctx, view, {
      palette: level.palette,
      facing,
      trail: trail.filter((tile) => tile !== null),
      motion: progress < 1 ? { ...motion, progress } : null,
    });
    if (progress < 1) moving = true;
  }
  if (moving) draw();
}

// ---- Wiring

function setQuery(name, value) {
  const url = new URL(location.href);
  url.searchParams.set(name, value);
  history.replaceState(null, "", url);
}

async function changeLanguage(next) {
  await i18n.useLanguage(next, { save: true });
  // A link's ?lang= would win over the saved choice on reload, so keep it in step.
  if (new URLSearchParams(location.search).has("lang")) setQuery("lang", next);
  describe();
}

const actions = {
  undo,
  redo,
  restart,
  menu: () => show("pause"),
  resume: () => show("play"),
  "give-up": finish,
  quit() {
    closeGame();
    describe();
    show("title");
  },
  again: () => start(game.mode, game.index),
  next: () => start(game.mode, game.index + 1),
  vaults() {
    closeGame();
    describe();
    show("campaign");
    $("campaign-screen").scrollTop = 0;
  },
  about: () => show("about"),
  replay: () => ending.replay.play(),
  share: () => send(() => share(cardContent())),
  save: () =>
    send(async () => {
      download(await cardFile(cardContent()));
      return "share.saved";
    }),
  sound() {
    toggleSound();
    describe();
  },
};

function wire() {
  document.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    if (button.dataset.lang) changeLanguage(button.dataset.lang).catch(fail);
    else if (button.dataset.vault) start("campaign", Number(button.dataset.vault));
    else if (button.dataset.action) actions[button.dataset.action]();
  });
  $("play-daily").addEventListener("click", () => start("daily"));
  $("play-tutorial").addEventListener("click", () => start("tutorial"));
  listen({ stage: $("stage"), isPlaying, onStep: step, onCommand: (name) => actions[name]() });
  window.addEventListener("keydown", (event) => {
    if (event.code !== "Escape" || app.dataset.screen !== "pause") return;
    // Otherwise the same key press would open the menu again.
    event.stopImmediatePropagation();
    show("play");
  }, { capture: true });
  window.addEventListener("resize", draw);
  calm.addEventListener("change", draw);
}

function fail(error) {
  console.error(error);
  try {
    $("error-message").textContent = t("error.load");
  } catch {
    // Not even the translations loaded; the page stays on its loading screen.
    return;
  }
  app.dataset.screen = "error";
}

async function get(path, read) {
  const response = await fetch(new URL(path, import.meta.url));
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response[read]();
}

async function boot() {
  for (const node of document.querySelectorAll("[data-credits]")) {
    node.append($("credits-template").content.cloneNode(true));
  }
  await i18n.useLanguage(i18n.detectLanguage());
  const [wasm, tutorial, daily, campaign] = await Promise.all([
    get("../game.wasm", "arrayBuffer"),
    get("../levels/tutorial.json", "json"),
    get("../levels/daily.json", "json"),
    get("../levels/campaign.json", "json"),
  ]);
  engine = await loadEngine(wasm);
  packs = { tutorial, daily, campaign };
  day = chosenDay(location.search, new Date());
  wire();
  describe();
  show("title");
}

boot().catch(fail);
