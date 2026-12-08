import './styles.css';
import { createNetwork } from '@network'; // adapter injected at build time: src/networks/<network>.js
import { BUDGET, CONFIG, LAYOUT } from './config.js';
import { Flow } from './core/flow.js';
import { Board } from './core/board.js';
import { Path, WaveSchedule } from './core/path.js';
import { Stage } from './view/stage.js';
import { bakeArt, drawGround } from './view/art.js';
import { BoardView } from './view/board-view.js';
import { Enemies } from './view/enemies.js';
import { Shots, Sparks } from './view/effects.js';
import { Sfx } from './audio/sfx.js';
import { Hud, SummonButton, Hand, EndCard, Flash, Button, DebugOverlay } from './ui/overlay.js';
import { Battle } from './game/battle.js';

// Assembly point: what the playable ad is composed of. Below is purely wiring and startup.
const $ = (selector) => document.querySelector(selector);
const network = createNetwork({ storeUrl: CONFIG.storeUrl });
const stage = new Stage($('#stage'), CONFIG.render, LAYOUT);

Promise.all([network.ready(), stage.init()]).then(() => {
  const art = bakeArt(stage.app.renderer, CONFIG.units);
  const board = new Board({ cols: LAYOUT.board.cols, rows: LAYOUT.board.rows, ...CONFIG.board });
  const boardView = new BoardView(LAYOUT, art, { onPick: () => battle.pick(), onDrop: (from, to) => battle.drop(from, to) });
  const enemies = new Enemies(art, new Path(LAYOUT.path), CONFIG.wave.count + 1, { onLeak: () => battle.onLeak() });
  const shots = new Shots(art, CONFIG.projectiles, { onHit: (x, y, target, stats) => battle.onHit(x, y, target, stats) });
  const sparks = new Sparks(art, CONFIG.particles);
  const flow = new Flow({ ...CONFIG.flow, lives: CONFIG.lives });

  const battle = new Battle({
    network,
    stage,
    ground: drawGround(LAYOUT),
    flow,
    wave: new WaveSchedule(CONFIG.wave),
    board,
    boardView,
    enemies,
    shots,
    sparks,
    sfx: new Sfx(),
    hud: new Hud($('#hud')),
    summon: new SummonButton($('#summon')),
    hand: new Hand($('#hand')),
    cta: new Button($('#cta')),
    endCard: new EndCard($('#endcard')),
    flash: new Flash($('#flash')),
    debug: new URLSearchParams(location.search).has('debug')
      ? new DebugOverlay($('#debug'), {
        budget: BUDGET,
        probes: () => ({ visible: countVisible(stage.world), units: board.size - board.free, enemies: enemies.alive, shots: shots.active, sparks: sparks.active }),
      })
      : null,
  }, CONFIG);
  battle.run();

  // ?debug: hook for automated playthrough tests — board, flow, and screen coordinates of cells
  if (new URLSearchParams(location.search).has('debug')) {
    const p = { x: 0, y: 0 };
    window.__playable = {
      board,
      flow,
      cellOnScreen: (cell) => ({ ...stage.toScreen(...Object.values(boardView.center(cell, p)), {}) }),
    };
  }
});

function countVisible(node) {
  let n = 0;
  for (const child of node.children) if (child.visible) n += 1 + countVisible(child);
  return n;
}
