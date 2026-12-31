# Coffinated

English | [Português](README.pt-BR.md) | [Español](README.es.md)

You are a sleepless vampire pushing your family's coffins into their crypts before sunrise.
Walking is free. Every push costs one drop of blood.

**The solver proved this can be done in N drops. Can you?**

The rules, the solver and the level generator are written in
[Blood](https://github.com/anomalyco/blood), pinned to version **0.0.28**.

**[Play it in the browser](https://felipebossolani.github.io/coffinated/)**

<a href="https://felipebossolani.github.io/coffinated/"><img src="docs/media/coffinated-en.gif" width="432" alt="A vault lost at sunrise, then cleared in the 13 drops the solver proved"></a>

[Watch it with sound](docs/media/coffinated-en.mp4)

## Where Blood runs

Every rule, the undo, the vial, the solver and its proof are Blood, compiled to WebAssembly
(`web/game.wasm`) and run by the browser. The level generator is the same Blood code, compiled as a
native program. Plain JavaScript draws, plays sound, reads input and holds the copy; it decides no
rule. Node is only used by the tools and tests, never by the game.

## Run it locally

You need Node 22 or later. The compiled engine and the levels are in the repository.

```
node tools/serve.mjs
```

Open http://127.0.0.1:8080. Arrows or WASD to walk, swipe on a phone. `?day=N` opens the vault of
any day from 1 to 366, and `?lang=en`, `?lang=pt-BR` or `?lang=es` sets the language.

## Build

You need Blood 0.0.28, and clang 16 or later and `wasm-ld` with WebAssembly support
(`brew install llvm lld` on macOS). Set `BLOOD`, `BLOOD_CC` and `BLOOD_WASM_LD` if they are not
found.

```
node tools/build.mjs    # web/game.wasm
node tools/forge.mjs    # web/levels: generates and proves every vault
node tools/og.mjs       # web/og.png
node tools/video.mjs en   # docs/media, needs ffmpeg
```

## Test

```
blood test coffinated        # the engine, in Blood
node --test tests/*.test.mjs # the shipped levels, the solver, the page
```

The browser tests need Google Chrome.

## What is inside

| Part | Size | Gzipped |
| --- | --- | --- |
| Engine, `web/game.wasm` | 68,244 bytes | 27,559 bytes |
| 366 daily vaults, `web/levels/daily.json` | 104,604 bytes | 20,031 bytes |
| 40 campaign vaults, `web/levels/campaign.json` | 12,721 bytes | 3,041 bytes |

The [rules](docs/rules.md) explain the solver, and the [decisions](docs/decisions.md) explain
the choices behind the game.

## License

Coffinated is under the [MIT License](LICENSE). `web/game.wasm` also contains compiled code from
[Blood](https://github.com/anomalyco/blood), which keeps its own [licenses and notices](web/licenses/blood).

Created by Felipe Bossolani: [X](https://x.com/felipebossolani) ·
[GitHub](https://github.com/felipebossolani)
