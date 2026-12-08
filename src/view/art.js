import { Graphics, Container } from 'pixi.js';

// All art is drawn as vectors once and baked into textures (generateTexture).
// From then on the scene uses plain sprites with these textures — Pixi batches them tightly,
// and the bundle contains zero image files.
export function bakeArt(renderer, units) {
  const bake = (draw) => {
    const g = draw(new Graphics());
    const texture = renderer.generateTexture({ target: g, resolution: 2, antialias: true });
    g.destroy();
    return texture;
  };

  const unit = {};
  for (const [type, { color }] of Object.entries(units)) {
    unit[type] = [1, 2, 3, 4].map((rank) => bake((g) => drawUnit(g, type, color, rank)));
  }
  return {
    unit,
    enemy: bake((g) => drawEnemy(g, 0xe0483e, 26)),
    boss: bake((g) => drawEnemy(g, 0x8e3bd6, 44, true)),
    shot: bake((g) => g.circle(0, 0, 9).fill({ color: 0xffffff, alpha: 0.35 }).circle(0, 0, 5).fill(0xffffff)),
    spark: bake((g) => g.circle(0, 0, 6).fill(0xffffff)),
    ring: bake((g) => g.circle(0, 0, 40).stroke({ width: 6, color: 0xffffff })),
  };
}

function drawUnit(g, type, color, rank) {
  const s = 96;
  const r = s / 2;
  // higher ranks get a golden rim and outer glow
  if (rank >= 3) g.roundRect(-r - 6, -r - 6, s + 12, s + 12, 26).fill({ color: 0xffd36b, alpha: 0.35 });
  g.roundRect(-r, -r + 6, s, s, 22).fill(shade(color, 0.45)); // base drop shadow
  g.roundRect(-r, -r, s, s, 22).fill(color).stroke({ width: rank >= 3 ? 6 : 4, color: rank >= 3 ? 0xffd36b : shade(color, 0.6) });
  g.roundRect(-r + 8, -r + 8, s - 16, 22, 11).fill({ color: 0xffffff, alpha: 0.18 }); // top highlight
  EMBLEMS[type](g);
  // rank indicator dots along the bottom
  const dots = rank;
  for (let i = 0; i < dots; i++) {
    const x = (i - (dots - 1) / 2) * 16;
    g.circle(x, 30, 5.5).fill(0xffffff).stroke({ width: 2, color: shade(color, 0.5) });
  }
  return g;
}

const EMBLEMS = {
  fire: (g) => g
    .moveTo(0, -30).bezierCurveTo(18, -12, 22, 4, 0, 18).bezierCurveTo(-22, 4, -18, -12, 0, -30).fill(0xfff1c2)
    .moveTo(0, -12).bezierCurveTo(9, -2, 10, 6, 0, 14).bezierCurveTo(-10, 6, -9, -2, 0, -12).fill(0xff9b45),
  ice: (g) => {
    g.poly([0, -30, 16, -6, 0, 18, -16, -6]).fill(0xeaf8ff);
    g.poly([0, -18, 8, -6, 0, 6, -8, -6]).fill(0x9fdcff);
    return g;
  },
  bolt: (g) => g.poly([6, -32, -16, 0, -2, 0, -8, 22, 16, -10, 2, -10]).fill(0xfffbe0).stroke({ width: 3, color: 0xb88a00 }),
};

function drawEnemy(g, color, radius, boss = false) {
  if (boss) {
    g.poly([-radius * 0.7, -radius * 0.55, -radius * 0.95, -radius * 1.25, -radius * 0.35, -radius * 0.85]).fill(0xf2e6ff);
    g.poly([radius * 0.7, -radius * 0.55, radius * 0.95, -radius * 1.25, radius * 0.35, -radius * 0.85]).fill(0xf2e6ff);
  }
  g.ellipse(0, radius * 0.8, radius * 0.9, radius * 0.3).fill({ color: 0x000000, alpha: 0.25 });
  g.circle(0, 0, radius).fill(color).stroke({ width: 4, color: shade(color, 0.55) });
  g.circle(-radius * 0.35, -radius * 0.15, radius * 0.24).fill(0xffffff);
  g.circle(radius * 0.35, -radius * 0.15, radius * 0.24).fill(0xffffff);
  g.circle(-radius * 0.3, -radius * 0.1, radius * 0.11).fill(0x1b1b1b);
  g.circle(radius * 0.4, -radius * 0.1, radius * 0.11).fill(0x1b1b1b);
  g.moveTo(-radius * 0.5, -radius * 0.48).lineTo(-radius * 0.15, -radius * 0.32).stroke({ width: 4, color: 0x1b1b1b });
  g.moveTo(radius * 0.5, -radius * 0.48).lineTo(radius * 0.15, -radius * 0.32).stroke({ width: 4, color: 0x1b1b1b });
  return g;
}

// Static background: road, portal, gate, and board tiles. Drawn once.
export function drawGround(layout) {
  const root = new Container();
  const g = new Graphics();
  const pts = layout.path;
  // road: wide dark border, lighter center on top
  for (const [width, color] of [[86, 0x3d3226], [70, 0x8b6f4e], [6, 0xa88a63]]) {
    g.moveTo(pts[0][0], pts[0][1]);
    for (const [x, y] of pts.slice(1)) g.lineTo(x, y);
    g.stroke({ width, color, join: 'round', cap: 'round' });
  }
  // portal where enemies spawn and the gate they march toward
  const [sx, sy] = pts[0];
  g.circle(sx, sy, 50).fill({ color: 0x8e3bd6, alpha: 0.35 }).circle(sx, sy, 34).fill(0x2a1640).stroke({ width: 5, color: 0xc77dff });
  const [ex, ey] = pts[pts.length - 1];
  g.roundRect(ex - 46, ey - 40, 92, 80, 12).fill(0x5a6472).stroke({ width: 5, color: 0x2c333d });
  g.roundRect(ex - 22, ey - 14, 44, 54, 20).fill(0x2c333d);
  for (const dx of [-36, -12, 12, 36]) g.rect(ex + dx - 7, ey - 56, 14, 18).fill(0x5a6472);

  const { cols, rows, x, y } = layout.board;
  const c = layout.cell;
  g.roundRect(x - 14, y - 14, cols * c + 28, rows * c + 28, 26).fill({ color: 0x0c1a14, alpha: 0.55 });
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const shadeOf = (row + col) % 2 ? 0x2f5a44 : 0x356650;
      g.roundRect(x + col * c + 6, y + row * c + 6, c - 12, c - 12, 18).fill(shadeOf);
    }
  }
  root.addChild(g);
  return root;
}

function shade(hex, k) {
  const r = ((hex >> 16) & 255) * k, gr = ((hex >> 8) & 255) * k, b = (hex & 255) * k;
  return (r << 16) | (gr << 8) | b;
}
