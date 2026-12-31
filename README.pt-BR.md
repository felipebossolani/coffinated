# Coffinated

[English](README.md) | Português | [Español](README.es.md)

Você é um vampiro insone que precisa empurrar os caixões da família até as criptas antes do
amanhecer. Andar é de graça. Cada empurrão custa uma gota de sangue.

**O solver provou que dá para resolver com N gotas. E você, consegue?**

As regras, o solver e o gerador de fases são escritos em
[Blood](https://github.com/anomalyco/blood), fixado na versão **0.0.28**.

**[Jogue no navegador](https://felipebossolani.github.io/coffinated/?lang=pt-BR)**

<a href="https://felipebossolani.github.io/coffinated/"><img src="docs/media/coffinated-pt-BR.gif" width="432" alt="Uma câmara perdida ao nascer do sol e depois resolvida nas 13 gotas que o solver provou"></a>

[Veja com som](docs/media/coffinated-pt-BR.mp4)

## Onde o Blood roda

Todas as regras, o desfazer, o frasco, o solver e a prova são Blood, compilado para WebAssembly
(`web/game.wasm`) e executado pelo navegador. O gerador de fases é o mesmo código Blood, compilado
como programa nativo. O JavaScript puro desenha, toca o som, lê os comandos e guarda os textos; ele
não decide nenhuma regra. O Node só aparece nas ferramentas e nos testes, nunca no jogo.

## Rodar localmente

Você precisa do Node 22 ou mais novo. O motor compilado e as fases já estão no repositório.

```
node tools/serve.mjs
```

Abra http://127.0.0.1:8080. Setas ou WASD para andar; no celular, deslize o dedo. `?day=N` abre a
cripta de qualquer dia, de 1 a 366, e `?lang=en`, `?lang=pt-BR` ou `?lang=es` define o idioma.

## Compilar

Você precisa do Blood 0.0.28 e de clang 16 ou mais novo e `wasm-ld` com suporte a WebAssembly
(`brew install llvm lld` no macOS). Defina `BLOOD`, `BLOOD_CC` e `BLOOD_WASM_LD` se eles não forem
encontrados.

```
node tools/build.mjs    # web/game.wasm
node tools/forge.mjs    # web/levels: gera e prova todas as fases
node tools/og.mjs       # web/og.png
node tools/video.mjs pt-BR # docs/media, precisa do ffmpeg
```

## Testar

```
blood test coffinated        # o motor, em Blood
node --test tests/*.test.mjs # as fases publicadas, o solver, a página
```

Os testes de navegador precisam do Google Chrome.

## O que vem dentro

| Parte | Tamanho | Com gzip |
| --- | --- | --- |
| Motor, `web/game.wasm` | 68.244 bytes | 27.559 bytes |
| 366 fases diárias, `web/levels/daily.json` | 104.604 bytes | 20.031 bytes |
| 40 fases da campanha, `web/levels/campaign.json` | 12.721 bytes | 3.041 bytes |

As [regras](docs/rules.md) explicam o solver, e as [decisões](docs/decisions.md) explicam as
escolhas do jogo (ambas em inglês).

## Licença

O Coffinated usa a [licença MIT](LICENSE). O `web/game.wasm` também contém código compilado do
[Blood](https://github.com/anomalyco/blood), que mantém as próprias [licenças e avisos](web/licenses/blood).

Criado por Felipe Bossolani: [X](https://x.com/felipebossolani) ·
[GitHub](https://github.com/felipebossolani)
