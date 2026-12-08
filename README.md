<h1 align="center">Merge Guard — playable ad</h1>

<p align="center">
  A 2D merge-defense playable ad on PixiJS: one self-contained HTML file per ad network, with size and frame budgets checked on every build.
</p>

<p align="center">
  <img src="screenshots/battle.png" width="300" alt="Battle: heroes of different ranks on the board, enemies marching along the road">
</p>

![Showcase: the playable in a phone frame next to the build table](screenshots/showcase.png)

## Gameplay (≈30 s)

A hand points at **SUMMON** → each summon costs energy and drops a hero (fire, ice or bolt) on a free cell of the 5×3 board → once two identical heroes exist, the hand shows **drag to merge** → merging two heroes of the same type and rank gives one hero of the next rank (stronger, faster) → heroes shoot whoever has walked furthest along the road; fire deals splash damage, ice slows, bolt fires fast → a boss joins mid-wave → clear the wave to win, or lose when five enemies reach the gate or time runs out → end card where the whole screen is the store CTA.

## What the build guarantees

| | |
|---|---|
| **Single HTML** | Script and styles are inlined; the build fails on any external `src`/`href`. ~550 KB raw, ~160 KB gzip — budget 700 KB. |
| **Network adapters** | One adapter per build, chosen at build time: Meta `FbPlayableAd.onCTAClick()`, Google `ExitApi.exit()`, MRAID `mraid.open()` with `ready` / `viewableChange` handling (Unity Ads, AppLovin…), and a preview build for the browser. |
| **Ad lifecycle** | Starts after the network is ready, stops the ticker and audio while the ad is hidden, unlocks audio on the first tap, fits a 720×1280 logical field into any screen, orientation and notch. |
| **Frame budget** | The `?debug` overlay shows FPS, worst frame, visible display objects, units, enemies, pool usage and JS heap, and highlights anything over budget. |

Measured with an automated playthrough in Edge on a GeForce GT 710 (an old entry-level GPU, roughly budget-phone class): a steady 60 FPS, worst frame 16.9 ms, up to ~80 visible sprites, JS heap 6.6–9.4 MB. On a real phone open the `?debug` link via Chrome remote debugging (Android) or Safari Web Inspector (iOS).

## How it stays small and fast

- **Vector art baked once.** Heroes (3 types × 4 ranks), enemies, the boss, shots and sparks are drawn with `Graphics` and baked into textures at start-up; the scene is plain sprites that Pixi batches. No image files at all.
- **Zero allocations in the frame loop.** Enemy sprites are created for the whole wave up front and reused; shots and sparks live in fixed-size slot pools backed by typed arrays; towers iterate board cells by index; DOM is touched only when a value changes.
- **No assets.** System fonts, WebAudio-synthesised sound effects, CSS for the HUD and end card.
- **Scripted randomness for onboarding.** The first two summons are always the same hero, so the merge tutorial can appear on time; after that summons are random.

## Architecture

```
main.js                     assembly point: what the ad is made of, nothing else
  networks/<name>.js        adapter contract: ready() · onVisibility(fn) · openStore() · gameEnd()
  core/board.js             5×3 board, summon and merge rules — verdicts { ok, code } that never half-apply
  core/path.js              enemy road as a polyline (position = distance travelled) and the wave schedule
  core/flow.js              game states: intro → tutorial → battle → won | lost → end
  core/slot-pool.js         fixed-capacity pool, idempotent release
  game/battle.js            per-frame orchestration; turns facts (merged, hit, leaked) into effects
  view/                     stage (fit-to-screen), baked art, board with drag & drop, enemies, shots, sparks
  ui/overlay.js             HUD, summon button, tutorial hand, end card, debug overlay (plain DOM)
  audio/sfx.js              WebAudio synth
scripts/build.mjs           vite build per network → inline into one HTML → budget and external-reference checks
showcase/                   the demo page around the preview build
```

The rules know nothing about Pixi: the board view only reports “hero dropped from cell A onto cell B”, and the battle asks the board whether that is a merge.

## Run

```bash
npm install
npm run dev     # http://127.0.0.1:5176 — preview build with hot reload
npm test        # board, merge, path, wave, flow and pool tests
npm run build   # dist/play/<network>/index.html for every network + dist/index.html showcase
```

Before a real campaign each file still goes through the network's own playable validator or preview tool; the store URL in `src/config.js` is a placeholder.

---

<sub>A personal demo inspired by merge-defense games; not affiliated with any game or publisher.</sub>
