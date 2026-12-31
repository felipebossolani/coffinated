// Keyboard and swipe, turned into steps and commands.
import { DIR } from "./engine.js";

const KEYS = {
  ArrowUp: DIR.up, KeyW: DIR.up,
  ArrowRight: DIR.right, KeyD: DIR.right,
  ArrowDown: DIR.down, KeyS: DIR.down,
  ArrowLeft: DIR.left, KeyA: DIR.left,
};
const COMMANDS = {
  KeyZ: "undo", KeyU: "undo", Backspace: "undo",
  KeyY: "redo",
  KeyR: "restart",
  Escape: "menu",
};

/** Pixels of finger travel that make one step. Keep dragging to keep walking. */
const SWIPE = 28;

export function listen({ stage, isPlaying, onStep, onCommand }) {
  window.addEventListener("keydown", (event) => {
    if (!isPlaying() || event.ctrlKey || event.metaKey || event.altKey) return;
    const dir = KEYS[event.code];
    const command = COMMANDS[event.code];
    if (dir === undefined && !command) return;
    event.preventDefault();
    if (dir !== undefined) onStep(dir);
    else if (!event.repeat || command === "undo" || command === "redo") onCommand(command);
  });

  let from = null;
  stage.addEventListener("pointerdown", (event) => {
    from = { x: event.clientX, y: event.clientY, id: event.pointerId };
    stage.setPointerCapture(event.pointerId);
  });
  stage.addEventListener("pointermove", (event) => {
    if (!from || event.pointerId !== from.id || !isPlaying()) return;
    const dx = event.clientX - from.x;
    const dy = event.clientY - from.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE) return;
    from = { ...from, x: event.clientX, y: event.clientY };
    if (Math.abs(dx) > Math.abs(dy)) onStep(dx > 0 ? DIR.right : DIR.left);
    else onStep(dy > 0 ? DIR.down : DIR.up);
  });
  const stop = () => (from = null);
  stage.addEventListener("pointerup", stop);
  stage.addEventListener("pointercancel", stop);
}
