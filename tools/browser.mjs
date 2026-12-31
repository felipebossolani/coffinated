// Drives a headless Chrome over its DevTools protocol, with nothing to install.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const CHROME = [
  process.env.CHROME,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].find((path) => path && existsSync(path));

const KEYS = {
  ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, ArrowLeft: 37,
  Escape: 27, KeyZ: 90, KeyY: 89, KeyR: 82,
};
const WAIT_MS = 10000;

export async function launch() {
  if (!CHROME) throw new Error("Chrome was not found; set CHROME to its path");
  const profile = await mkdtemp(join(tmpdir(), "coffinated-chrome-"));
  const chrome = spawn(CHROME, [
    "--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`,
    "--no-first-run", "--no-default-browser-check", "--mute-audio", "--hide-scrollbars", "about:blank",
  ]);
  const address = await new Promise((resolve, reject) => {
    let output = "";
    chrome.on("error", reject);
    chrome.on("exit", () => reject(new Error(`Chrome stopped early\n${output}`)));
    chrome.stderr.on("data", (chunk) => {
      output += chunk;
      const found = output.match(/DevTools listening on (ws:\S+)/);
      if (found) resolve(found[1]);
    });
  });

  const socket = new WebSocket(address);
  await new Promise((resolve, reject) => {
    socket.onopen = resolve;
    socket.onerror = () => reject(new Error("could not talk to Chrome"));
  });
  const waiting = new Map();
  const listeners = new Map();
  let id = 0;
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.id) {
      const { resolve, reject } = waiting.get(message.id);
      waiting.delete(message.id);
      if (message.error) reject(new Error(message.error.message));
      else resolve(message.result);
    } else {
      listeners.get(message.sessionId)?.(message);
    }
  };
  const send = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      waiting.set((id += 1), { resolve, reject });
      socket.send(JSON.stringify({ id, method, params, sessionId }));
    });

  async function newPage({ width, height, scale = 1, touch = false, calm = false, slowdown = 1 }) {
    // Its own context, so that no page sees another page's storage.
    const { browserContextId } = await send("Target.createBrowserContext");
    const { targetId } = await send("Target.createTarget", { url: "about:blank", browserContextId });
    const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
    const call = (method, params) => send(method, params, sessionId);
    const problems = [];
    let loaded = () => {};
    listeners.set(sessionId, ({ method, params }) => {
      if (method === "Page.loadEventFired") loaded();
      if (method === "Runtime.exceptionThrown") problems.push(params.exceptionDetails.exception?.description);
      if (method === "Runtime.consoleAPICalled" && params.type === "error") {
        problems.push(params.args.map((arg) => arg.description ?? arg.value).join(" "));
      }
    });
    await Promise.all([call("Page.enable"), call("Runtime.enable")]);
    await call("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: scale, mobile: touch });
    if (touch) await call("Emulation.setTouchEmulationEnabled", { enabled: true });
    if (calm) {
      await call("Emulation.setEmulatedMedia", {
        features: [{ name: "prefers-reduced-motion", value: "reduce" }],
      });
    }
    if (slowdown > 1) await call("Emulation.setCPUThrottlingRate", { rate: slowdown });

    /** Runs a function in the page with JSON arguments and resolves with its result. */
    async function evaluate(fn, ...args) {
      const { result, exceptionDetails } = await call("Runtime.evaluate", {
        expression: `(${fn})(...${JSON.stringify(args)})`,
        awaitPromise: true,
        returnByValue: true,
        userGesture: true,
      });
      if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
      return result.value;
    }
    async function until(fn, ...args) {
      const deadline = Date.now() + WAIT_MS;
      while (!(await evaluate(fn, ...args))) {
        if (Date.now() > deadline) throw new Error(`waited too long for ${fn}; page errors: ${problems}`);
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
    }
    return {
      problems,
      evaluate,
      until,
      onScreen: (name) => until((want) => document.getElementById("app")?.dataset.screen === want, name),
      /** Runs a function in every page opened from now on, ahead of the page's own code. */
      beforeLoad: (fn) => call("Page.addScriptToEvaluateOnNewDocument", { source: `(${fn})()` }),
      async goto(url) {
        const ready = new Promise((resolve) => (loaded = resolve));
        await call("Page.navigate", { url });
        await ready;
      },
      async press(code) {
        const key = { code, key: code, windowsVirtualKeyCode: KEYS[code] };
        await call("Input.dispatchKeyEvent", { type: "rawKeyDown", ...key });
        await call("Input.dispatchKeyEvent", { type: "keyUp", ...key });
      },
      /** A finger drag along points of the page. */
      async swipe(points) {
        const touch = ([x, y]) => [{ x, y }];
        await call("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: touch(points[0]) });
        for (const point of points.slice(1)) {
          await call("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: touch(point) });
        }
        await call("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      },
      async screenshot(path, { full = false } = {}) {
        const { data } = await call("Page.captureScreenshot", { format: "png", captureBeyondViewport: full });
        await writeFile(path, Buffer.from(data, "base64"));
      },
      close: () => send("Target.disposeBrowserContext", { browserContextId }),
    };
  }

  return {
    newPage,
    async close() {
      const gone = new Promise((resolve) => chrome.once("exit", resolve));
      await send("Browser.close").catch(() => chrome.kill());
      await gone;
      await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    },
  };
}
