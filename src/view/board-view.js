import { Container, Sprite } from 'pixi.js';

const _p = { x: 0, y: 0 };

// Board display: a unit sprite in each occupied cell plus drag & drop.
// Merge rules do not live here — the view only reports "unit dropped from cell A onto cell B"; battle decides.
export class BoardView {
  layer = new Container();
  #layout;
  #art;
  #sprites = new Map(); // cell -> sprite
  #drag = null;
  #onDrop;
  #onPick;

  constructor(layout, art, { onPick, onDrop }) {
    this.#layout = layout;
    this.#art = art;
    this.#onPick = onPick;
    this.#onDrop = onDrop;
  }

  // Drag listeners attach to the whole stage: the pointer may move anywhere off the unit.
  attach(stage) {
    this.stage = stage;
    stage.app.stage.on('globalpointermove', (e) => this.#move(e));
    stage.app.stage.on('pointerup', (e) => this.#release(e));
    stage.app.stage.on('pointerupoutside', (e) => this.#release(e));
  }

  center(cell, out) {
    const { cols, x, y } = this.#layout.board;
    const c = this.#layout.cell;
    out.x = x + (cell % cols) * c + c / 2;
    out.y = y + Math.floor(cell / cols) * c + c / 2;
    return out;
  }

  cellAt(x, y) {
    const { cols, rows, x: bx, y: by } = this.#layout.board;
    const c = this.#layout.cell;
    const col = Math.floor((x - bx) / c), row = Math.floor((y - by) / c);
    if (col < 0 || row < 0 || col >= cols || row >= rows) return -1;
    return row * cols + col;
  }

  place(cell, unit) {
    this.remove(cell);
    const sprite = new Sprite(this.#art.unit[unit.type][unit.rank - 1]);
    sprite.anchor.set(0.5);
    sprite.scale.set(0.5);
    sprite.eventMode = 'static';
    sprite.cursor = 'grab';
    sprite.on('pointerdown', (e) => this.#grab(cell, sprite, e));
    this.center(cell, sprite.position);
    sprite.pop = 0.25; // spawn pop-in animation duration in seconds
    this.layer.addChild(sprite);
    this.#sprites.set(cell, sprite);
  }

  remove(cell) {
    const sprite = this.#sprites.get(cell);
    if (!sprite) return;
    sprite.destroy();
    this.#sprites.delete(cell);
  }

  // Recoil on shot — brief squash.
  kick(cell) {
    const sprite = this.#sprites.get(cell);
    if (sprite && !sprite.dragging) sprite.kick = 0.12;
  }

  update(dt) {
    for (const sprite of this.#sprites.values()) {
      let s = 1;
      if (sprite.pop > 0) {
        sprite.pop = Math.max(0, sprite.pop - dt);
        const t = 1 - sprite.pop / 0.25;
        s = t < 0.7 ? (t / 0.7) * 1.15 : 1.15 - ((t - 0.7) / 0.3) * 0.15;
      }
      if (sprite.kick > 0) {
        sprite.kick = Math.max(0, sprite.kick - dt);
        s *= 1 - sprite.kick * 0.6;
      }
      sprite.scale.set((sprite.dragging ? 1.12 : s) * 0.92);
    }
  }

  #grab(cell, sprite, e) {
    if (!this.#onPick(cell)) return;
    sprite.dragging = true;
    sprite.cursor = 'grabbing';
    sprite.zIndex = 10;
    this.layer.sortableChildren = true;
    this.#drag = { cell, sprite };
    this.#follow(e);
  }

  #move(e) {
    if (this.#drag) this.#follow(e);
  }

  #follow(e) {
    this.stage.toWorld(e.global.x, e.global.y, _p);
    this.#drag.sprite.position.set(_p.x, _p.y - 20); // slightly above the finger so the unit stays visible
  }

  #release(e) {
    if (!this.#drag) return;
    const { cell, sprite } = this.#drag;
    this.#drag = null;
    sprite.dragging = false;
    sprite.cursor = 'grab';
    sprite.zIndex = 0;
    this.stage.toWorld(e.global.x, e.global.y, _p);
    const target = this.cellAt(_p.x, _p.y);
    // battle decides; if merge is rejected, snap the unit back to its cell
    if (target < 0 || !this.#onDrop(cell, target)) this.center(cell, sprite.position);
  }
}
