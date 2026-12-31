// Every sound is made in code. The game never depends on them: each has something to see too.
import { recall, remember } from "./storage.js";

let context = null;
let enabled = recall("sound", true) !== false;

export const isSoundOn = () => enabled;

export function toggleSound() {
  enabled = !enabled;
  remember("sound", enabled);
  return enabled;
}

/** Browsers allow sound only after a gesture, so the context is made on the first one. */
function ready() {
  if (!enabled || typeof AudioContext === "undefined") return null;
  context ??= new AudioContext();
  if (context.state === "suspended") context.resume().catch(() => {});
  return context;
}

function envelope(audio, start, length, peak) {
  const gain = audio.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(peak, start + Math.min(0.02, length / 4));
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  gain.connect(audio.destination);
  return gain;
}

function tone({ from, to = from, length, peak, type = "sine", delay = 0 }) {
  const audio = ready();
  if (!audio) return;
  const start = audio.currentTime + delay;
  const oscillator = audio.createOscillator();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(from, start);
  oscillator.frequency.exponentialRampToValueAtTime(to, start + length);
  oscillator.connect(envelope(audio, start, length, peak));
  oscillator.start(start);
  oscillator.stop(start + length);
}

function scrape({ pitch, length, peak }) {
  const audio = ready();
  if (!audio) return;
  const start = audio.currentTime;
  const buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * length), audio.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i += 1) samples[i] = Math.random() * 2 - 1;
  const source = audio.createBufferSource();
  source.buffer = buffer;
  const filter = audio.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = pitch;
  filter.Q.value = 1.2;
  source.connect(filter);
  filter.connect(envelope(audio, start, length, peak));
  source.start(start);
}

export const sound = {
  /** Stone under wood, then the drop that paid for it. */
  drag() {
    scrape({ pitch: 260, length: 0.2, peak: 0.22 });
    tone({ from: 880, to: 420, length: 0.11, peak: 0.07, delay: 0.09 });
  },
  /** A lid of stone falls shut. */
  crypt() {
    tone({ from: 130, to: 48, length: 0.4, peak: 0.3, type: "triangle" });
    tone({ from: 392, length: 0.5, peak: 0.05, delay: 0.08 });
  },
  clear() {
    [392, 494, 587, 784].forEach((from, i) => tone({ from, length: 0.7, peak: 0.07, delay: i * 0.13 }));
  },
  sunrise() {
    [220, 277, 330, 440].forEach((from, i) =>
      tone({ from, to: from * 1.01, length: 1.6, peak: 0.05, type: "triangle", delay: i * 0.18 }),
    );
  },
};
