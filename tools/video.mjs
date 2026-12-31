// Records docs/media/coffinated-<lang>.mp4 and .gif: the real game, losing a vault and then clearing it.
// Usage: node tools/video.mjs [lang]. Needs ffmpeg.
import { execFileSync } from "node:child_process";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { decodeSteps, loadEngine } from "../web/src/engine.js";
import { launch } from "./browser.mjs";
import { serve } from "./serve.mjs";
import { ROOT } from "./toolchain.mjs";

const lang = process.argv[2] ?? "en";
const DAY = 264;
const FPS = 60;
/** 1080 x 1350 in the end, tall enough to fill a phone's feed. */
const SIZE = { width: 600, height: 750, scale: 1.8 };
const LINK = "felipebossolani.github.io/coffinated";
const KEYS = ["ArrowUp", "ArrowRight", "ArrowDown", "ArrowLeft"];

const level = JSON.parse(await readFile(join(ROOT, "web/levels/daily.json"), "utf8"))[DAY - 1];
const best = decodeSteps(level.steps);

/** A line that starts well, places a coffin and runs out of blood. The same one every time. */
async function losingLine() {
  const engine = await loadEngine(await readFile(join(ROOT, "web/game.wasm")));
  const session = engine.open(level);
  let seed = 1;
  const random = (below) => {
    seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
    return (seed >>> 16) % below;
  };
  let shortest = null;
  for (let attempt = 0; attempt < 5000; attempt += 1) {
    session.restart();
    const line = best.slice(0, Math.floor(best.length / 2));
    line.forEach((dir) => session.move(dir));
    for (let tries = 0; tries < 200 && session.view().status === "playing"; tries += 1) {
      const dir = random(4);
      // Turning straight back looks like a machine, not a player.
      if (dir !== (line.at(-1) + 2) % 4 && session.move(dir) !== "blocked") line.push(dir);
    }
    if (session.view().status === "sunrise" && line.length < (shortest?.length ?? Infinity)) shortest = line;
  }
  session.close();
  if (!shortest) throw new Error("no losing line was found");
  return shortest;
}

/**
 * Runs in the page before the game. Time moves one frame at a time, and every sound the game plays
 * is written to an offline recording. Work inside a frame still takes real time on the clock, so
 * the proof on screen shows how long it really took.
 */
function takeOverTime() {
  const realNow = performance.now.bind(performance);
  let now = 0;
  let began = realNow();
  let frames = new Map();
  const timers = new Map();
  let id = 0;
  performance.now = () => now + (realNow() - began);
  window.requestAnimationFrame = (call) => (frames.set((id += 1), call), id);
  window.cancelAnimationFrame = (which) => frames.delete(which);
  window.setTimeout = (call, wait = 0) => (timers.set((id += 1), { call, at: now + wait }), id);
  window.clearTimeout = (which) => timers.delete(which);

  const audio = new OfflineAudioContext(1, 48000 * 60, 48000);
  const create = (name) => (...args) => audio[name](...args);
  window.AudioContext = function RecordedAudio() {
    return {
      state: "running",
      sampleRate: audio.sampleRate,
      destination: audio.destination,
      get currentTime() { return now / 1000; },
      createGain: create("createGain"),
      createOscillator: create("createOscillator"),
      createBuffer: create("createBuffer"),
      createBufferSource: create("createBufferSource"),
      createBiquadFilter: create("createBiquadFilter"),
    };
  };

  const visible = (selector) => [...document.querySelectorAll(selector)].find((node) => node.offsetParent);
  const act = {
    key: (code) => window.dispatchEvent(new KeyboardEvent("keydown", { code, cancelable: true })),
    click: (selector) => visible(selector).click(),
    scroll: (share) => {
      const target = document.querySelector("#result-screen");
      const proof = document.querySelector(".proof").getBoundingClientRect();
      act.goal ??= target.scrollTop + proof.bottom - innerHeight + 24;
      target.scrollTop = act.goal * share;
    },
    ending: (link) => {
      act.click('#result-screen [data-action="quit"]');
      document.querySelector("#title-screen .settings").hidden = true;
      const menu = document.querySelector("#title-screen .menu");
      const address = document.createElement("p");
      address.textContent = link;
      address.style.cssText = "font:700 24px var(--sans);color:var(--moon);text-align:center;white-space:nowrap";
      const hook = document.querySelector("#daily-hook");
      menu.style.width = "auto";
      menu.replaceChildren(hook, address);
    },
  };
  window.recording = {
    frame(time, actions) {
      now = time;
      began = realNow();
      for (const [name, value] of actions) act[name](value);
      for (const [which, timer] of [...timers]) {
        if (timer.at <= now && timers.delete(which)) timer.call();
      }
      const due = frames;
      frames = new Map();
      for (const call of due.values()) call(now);
    },
    async sound() {
      const [samples] = [(await audio.startRendering()).getChannelData(0)];
      const bytes = new Uint8Array(samples.buffer);
      let text = "";
      for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
      return btoa(text);
    },
  };
}

/** The script: what happens at which millisecond. */
function direct(losing) {
  const cues = [];
  let at = 0;
  const cue = (...action) => cues.push({ at, action });
  at = 2600;
  cue("click", "#play-daily");
  at += 700;
  for (const dir of losing) {
    cue("key", KEYS[dir]);
    at += 115;
  }
  at += 1900;
  cue("click", '#sunrise [data-action="restart"]');
  at += 600;
  for (const dir of best) {
    cue("key", KEYS[dir]);
    at += 140;
  }
  // The result opens 0.7 s after the last push.
  at += 5000;
  for (let step = 1; step <= 40; step += 1) {
    const x = step / 40;
    cue("scroll", x * x * (3 - 2 * x));
    at += 1000 / FPS;
  }
  at += 3400;
  cue("ending", LINK);
  at += 3200;
  return { cues, length: at };
}

const work = join(ROOT, ".shots", `video-${lang}`);
const media = join(ROOT, "docs/media");
await rm(work, { recursive: true, force: true });
await mkdir(work, { recursive: true });
await mkdir(media, { recursive: true });

const { cues, length } = direct(await losingLine());
const site = await serve();
const browser = await launch();
try {
  const page = await browser.newPage(SIZE);
  await page.beforeLoad(takeOverTime);
  await page.goto(`${site.url}?day=${DAY}&lang=${lang}`);
  await page.onScreen("title");
  const total = Math.ceil((length * FPS) / 1000);
  for (let frame = 0; frame < total; frame += 1) {
    const time = (frame * 1000) / FPS;
    const due = [];
    while (cues.length > 0 && cues[0].at <= time) due.push(cues.shift().action);
    await page.evaluate((...args) => window.recording.frame(...args), time, due);
    await page.screenshot(join(work, `${String(frame).padStart(5, "0")}.png`));
  }
  await writeFile(join(work, "sound.raw"), Buffer.from(await page.evaluate(() => window.recording.sound()), "base64"));
  if (page.problems.length > 0) throw new Error(page.problems.join("\n"));

  const ffmpeg = (...args) => execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...args], { stdio: "inherit" });
  const pictures = ["-framerate", FPS, "-i", join(work, "%05d.png")];
  const target = join(media, `coffinated-${lang}`);
  ffmpeg(
    ...pictures, "-f", "f32le", "-ar", 48000, "-ac", 1, "-i", join(work, "sound.raw"),
    "-vf", "format=yuv420p", "-af", "volume=9dB,alimiter=limit=0.9",
    "-c:v", "libx264", "-profile:v", "high", "-crf", 18, "-preset", "slow",
    "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
    "-c:a", "aac", "-b:a", "128k", "-ac", 2, "-shortest", "-movflags", "+faststart", `${target}.mp4`,
  );
  ffmpeg(
    ...pictures,
    "-vf", "fps=15,scale=432:-1:flags=area,split[a][b];[a]palettegen[p];[b][p]paletteuse=dither=none:diff_mode=rectangle",
    `${target}.gif`,
  );
  console.log(`${target}.mp4 and .gif, ${(length / 1000).toFixed(1)} s`);
} finally {
  await browser.close();
  site.close();
}
