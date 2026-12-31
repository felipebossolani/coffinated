# Coffinated

[English](README.md) | [Português](README.pt-BR.md) | Español

Eres un vampiro sin sueño que debe empujar los ataúdes de su familia hasta las criptas antes del
amanecer. Caminar es gratis. Cada empujón cuesta una gota de sangre.

**El solver demostró que se puede resolver con N gotas. ¿Y tú?**

Las reglas, el solver y el generador de niveles están escritos en
[Blood](https://github.com/anomalyco/blood), fijado en la versión **0.0.28**.

**[Juega en el navegador](https://felipebossolani.github.io/coffinated/?lang=es)**

<a href="https://felipebossolani.github.io/coffinated/"><img src="docs/media/coffinated-es.gif" width="432" alt="Una bóveda perdida al amanecer y luego resuelta en las 13 gotas que probó el solver"></a>

[Míralo con sonido](docs/media/coffinated-es.mp4)

## Dónde se ejecuta Blood

Todas las reglas, el deshacer, el frasco, el solver y su prueba son Blood, compilado a WebAssembly
(`web/game.wasm`) y ejecutado por el navegador. El generador de niveles es el mismo código Blood,
compilado como programa nativo. El JavaScript puro dibuja, reproduce el sonido, lee los controles y
guarda los textos; no decide ninguna regla. Node solo se usa en las herramientas y las pruebas,
nunca en el juego.

## Ejecutar en local

Necesitas Node 22 o posterior. El motor compilado y los niveles ya están en el repositorio.

```
node tools/serve.mjs
```

Abre http://127.0.0.1:8080. Flechas o WASD para caminar; en el móvil, desliza el dedo. `?day=N`
abre el nivel de cualquier día, del 1 al 366, y `?lang=en`, `?lang=pt-BR` o `?lang=es` elige el
idioma.

## Compilar

Necesitas Blood 0.0.28, y clang 16 o posterior y `wasm-ld` con soporte para WebAssembly
(`brew install llvm lld` en macOS). Define `BLOOD`, `BLOOD_CC` y `BLOOD_WASM_LD` si no se
encuentran.

```
node tools/build.mjs    # web/game.wasm
node tools/forge.mjs    # web/levels: genera y demuestra todos los niveles
node tools/og.mjs       # web/og.png
node tools/video.mjs es   # docs/media, necesita ffmpeg
```

## Probar

```
blood test coffinated        # el motor, en Blood
node --test tests/*.test.mjs # los niveles publicados, el solver, la página
```

Las pruebas de navegador necesitan Google Chrome.

## Qué hay dentro

| Parte | Tamaño | Con gzip |
| --- | --- | --- |
| Motor, `web/game.wasm` | 68.244 bytes | 27.559 bytes |
| 366 niveles diarios, `web/levels/daily.json` | 104.604 bytes | 20.031 bytes |
| 40 niveles de la campaña, `web/levels/campaign.json` | 12.721 bytes | 3.041 bytes |

Las [reglas](docs/rules.md) explican el solver, y las [decisiones](docs/decisions.md) explican las
elecciones del juego (ambas en inglés).

## Licencia

Coffinated usa la [licencia MIT](LICENSE). `web/game.wasm` también contiene código compilado de
[Blood](https://github.com/anomalyco/blood), que conserva sus propias [licencias y avisos](web/licenses/blood).

Creado por Felipe Bossolani: [X](https://x.com/felipebossolani) ·
[GitHub](https://github.com/felipebossolani)
