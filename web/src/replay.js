// Plays two lines of the same vault side by side, both through the real rules.
import { boardSize, drawBoard } from "./render.js";

const LONGEST_MS = 9500;
const STEP_MS = 190;
/** CSS pixels. */
const TALLEST = 320;

/** Milliseconds per step, so that the longer line fits in ten seconds. */
export const stepTime = (lengths) => Math.min(STEP_MS, LONGEST_MS / Math.max(1, ...lengths));

function track(engine, level, { canvas, steps }) {
  const session = engine.open(level);
  const ctx = canvas.getContext("2d");
  let view = session.view();
  let played = 0;
  let trail = [];
  let last = null;
  ({ width: canvas.width, height: canvas.height } = boardSize(view));
  const width = Math.min(canvas.width * 2, (TALLEST * canvas.width) / canvas.height);
  canvas.style.width = `min(100%, ${width}px)`;

  const step = () => {
    const dir = steps[played];
    const pushed = session.move(dir) === "pushed";
    view = session.view();
    if (pushed) trail.push(view.vampire);
    last = { dir, pushed };
    played += 1;
  };
  return {
    steps,
    rewind() {
      session.restart();
      view = session.view();
      played = 0;
      trail = [];
      last = null;
    },
    /** Shows the line after `position` steps; a fraction is part of a step. */
    show(position, smooth) {
      const whole = Math.min(steps.length, Math.ceil(position));
      while (played < whole) step();
      const progress = position >= steps.length ? 1 : 1 - (whole - position);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      drawBoard(ctx, view, {
        palette: level.palette,
        facing: last?.dir ?? 2,
        trail,
        motion: smooth && last && progress < 1 ? { ...last, progress } : null,
      });
    },
    close: () => session.close(),
  };
}

export function createReplay(engine, level, lines, { still }) {
  const tracks = lines.map((line) => track(engine, level, line));
  const lengths = lines.map((line) => line.steps.length);
  const each = stepTime(lengths);
  const total = Math.max(...lengths);
  let frame = 0;

  const show = (position) => tracks.forEach((one) => one.show(Math.min(position, one.steps.length), !still));
  function play() {
    cancelAnimationFrame(frame);
    tracks.forEach((one) => one.rewind());
    const start = performance.now();
    const tick = (now) => {
      const position = Math.max(0, now - start) / each;
      show(still ? Math.floor(position) : position);
      if (position < total) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  }
  return {
    play,
    /** The end of both lines, without moving. */
    finish: () => show(total),
    close() {
      cancelAnimationFrame(frame);
      tracks.forEach((one) => one.close());
    },
  };
}
