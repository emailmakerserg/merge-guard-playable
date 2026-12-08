// All gameplay tuning numbers and budgets live here, not buried inside modules.

// Ad-network builds: each build produces a single HTML file with its own adapter (src/networks/<name>.js).
export const NETWORKS = ['preview', 'meta', 'google', 'mraid'];

// Size is checked by scripts/build.mjs; frame stats are checked by the ?debug overlay.
export const BUDGET = {
  htmlBytes: 700 * 1024, // uncompressed single HTML file; networks allow 2–5 MB
  sprites: 400, // simultaneously visible scene objects (?debug overlay)
};

// Logical 720 × 1280 field fits completely inside the screen; all coordinates below are in this space.
export const LAYOUT = {
  width: 720,
  height: 1280,
  cell: 112,
  board: { cols: 5, rows: 3, x: 80, y: 640 }, // top-left corner of the board
  // enemy road wraps around the board: up the left side, across the top, down the right side
  path: [[30, 1080], [30, 420], [690, 420], [690, 1080]],
};

export const CONFIG = {
  storeUrl: 'https://example.com/store', // replaced per campaign
  render: { maxResolution: 2 },
  flow: { introSeconds: 0.8, timeLimit: 40, endCardDelay: 1.2, mergeHintAfter: 1.5, summonHintAfter: 2.5 },
  economy: { startEnergy: 70, summonCost: 10, energyPerKill: 6 },
  lives: 5,
  board: { maxRank: 4 },
  // first two summons are the same type — guaranteed pair for the merge tutorial
  summon: { scripted: ['fire', 'fire'], types: ['fire', 'ice', 'bolt'] },
  units: {
    fire: { damage: 16, interval: 0.95, range: 330, splash: 70, color: 0xff7a2f },
    ice: { damage: 7, interval: 0.75, range: 330, slow: 0.45, slowFor: 1.2, color: 0x4fc3ff },
    bolt: { damage: 8, interval: 0.32, range: 360, color: 0xffe14f },
  },
  rankScale: { damage: 2.1, interval: 0.85 }, // per rank: damage ×2.1, interval ×0.85
  wave: { count: 12, delay: 1.2, interval: 0.8, bossAt: 11, hp: 70, hpGrowth: 6, speed: 145, bossHp: 750, bossSpeed: 100 },
  projectiles: { capacity: 96, speed: 900 },
  particles: { capacity: 320 },
};
