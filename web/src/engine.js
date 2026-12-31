// The only file that talks to game.wasm. Every rule lives on the other side of it.
// The byte layouts mirror engine/wasm.blood.

const ABI = 1;
const VIEW_HEADER = 18;
const SOLVE_HEADER = 14;
const SCRATCH = 8192;

export const DIR = { up: 0, right: 1, down: 2, left: 3 };
export const LETTERS = "urdl";
export const PLAYED = ["blocked", "walked", "pushed"];
export const STATUS = ["playing", "cleared", "sunrise"];
export const VERDICT = ["impossible", "solved", "unproven", "bad_level"];
export const TILE = { wall: 1, crypt: 2, coffin: 4 };

export async function loadEngine(bytes) {
  const { instance } = await WebAssembly.instantiate(bytes, {});
  const wasm = instance.exports;
  wasm.__wasm_call_ctors?.();
  if (wasm.cof_abi() !== ABI) throw new Error("game.wasm does not match this page");

  const scratch = wasm.blood_alloc(SCRATCH, 16) >>> 0;
  if (scratch === 0) throw new Error("game.wasm is out of memory");
  // Memory can grow during any call, so views are made fresh each time.
  const read = (size) => new Uint8Array(wasm.memory.buffer, scratch, size).slice();

  const withLevel = (level, call) => {
    const text = new TextEncoder().encode(level);
    const at = wasm.blood_alloc(text.length, 16) >>> 0;
    new Uint8Array(wasm.memory.buffer, at, text.length).set(text);
    try {
      return call(at, text.length);
    } finally {
      wasm.blood_free(at, text.length);
    }
  };

  function open({ level, pushes, margin }) {
    const handle = withLevel(level, (at, size) => wasm.cof_open(at, size, pushes, margin));
    if (handle === 0n) throw new Error("this level cannot be opened");
    return {
      move: (dir) => PLAYED[wasm.cof_move(handle, dir)],
      undo: () => wasm.cof_undo(handle) === 1,
      redo: () => PLAYED[wasm.cof_redo(handle)],
      restart: () => wasm.cof_restart(handle) === 1,
      close: () => wasm.cof_close(handle) === 1,
      view: () => decodeView(read(wasm.cof_view(handle, scratch, SCRATCH))),
      steps: () => [...read(wasm.cof_steps(handle, scratch, SCRATCH))],
    };
  }

  /** Proves the minimum of a level. Every number in the answer comes from this run. */
  function solve(level, { prune = true, maxStates = 200000 } = {}) {
    const size = withLevel(level, (at, length) =>
      wasm.cof_solve(at, length, prune ? 1 : 0, maxStates, scratch, SCRATCH),
    );
    if (size < SOLVE_HEADER) throw new Error("the solver answered nothing");
    const bytes = read(size);
    const data = new DataView(bytes.buffer);
    return {
      verdict: VERDICT[bytes[0]],
      states: data.getUint32(4, true),
      pushes: data.getUint16(8, true),
      switches: data.getUint16(12, true),
      steps: [...bytes.subarray(SOLVE_HEADER)],
    };
  }

  return { open, solve };
}

function decodeView(bytes) {
  if (bytes.length < VIEW_HEADER) throw new Error("this session is closed");
  const data = new DataView(bytes.buffer);
  return {
    width: bytes[0],
    height: bytes[1],
    vampire: bytes[2],
    status: STATUS[bytes[3]],
    perfect: bytes[4] === 1,
    canUndo: bytes[5] === 1,
    canRedo: bytes[6] === 1,
    blood: data.getUint16(8, true),
    capacity: data.getUint16(10, true),
    spent: data.getUint16(12, true),
    minimum: data.getUint16(14, true),
    steps: data.getUint16(16, true),
    tiles: bytes.subarray(VIEW_HEADER),
  };
}

export const decodeSteps = (letters) => [...letters].map((letter) => LETTERS.indexOf(letter));
