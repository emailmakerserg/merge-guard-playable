import { Container, Sprite } from 'pixi.js';
import { SlotPool } from '../core/slot-pool.js';

// Projectiles and particles: sprites are pre-allocated up to pool capacity, state lives in typed arrays.
// When a pool is full, the shot or spark is skipped so the frame never hitches.

export class Shots {
  layer = new Container();
  #pool;
  #sprites = [];
  #x;
  #y;
  #tx;
  #ty;
  #target = [];
  #payload = [];
  #speed;
  #onHit;

  constructor(art, { capacity, speed }, { onHit }) {
    this.#pool = new SlotPool(capacity);
    this.#speed = speed;
    this.#onHit = onHit;
    this.#x = new Float32Array(capacity);
    this.#y = new Float32Array(capacity);
    this.#tx = new Float32Array(capacity);
    this.#ty = new Float32Array(capacity);
    for (let i = 0; i < capacity; i++) {
      const s = new Sprite(art.shot);
      s.anchor.set(0.5);
      s.scale.set(0.5);
      s.visible = false;
      this.#sprites.push(s);
      this.layer.addChild(s);
    }
  }

  get active() {
    return this.#pool.used;
  }

  // Homing projectile: flies toward the target's current position, or its last known position if already dead.
  fire(x, y, target, payload, tint) {
    const i = this.#pool.acquire();
    if (i < 0) return false;
    this.#x[i] = x;
    this.#y[i] = y;
    this.#target[i] = target;
    this.#payload[i] = payload;
    const s = this.#sprites[i];
    s.tint = tint;
    s.visible = true;
    s.position.set(x, y);
    return true;
  }

  update(dt) {
    const step = this.#speed * dt;
    for (let i = 0; i < this.#pool.capacity; i++) {
      if (!this.#pool.active[i]) continue;
      const t = this.#target[i];
      if (t.alive) { this.#tx[i] = t.x; this.#ty[i] = t.y; }
      const dx = this.#tx[i] - this.#x[i], dy = this.#ty[i] - this.#y[i];
      const dist = Math.hypot(dx, dy);
      if (dist <= step) {
        this.#onHit(this.#tx[i], this.#ty[i], t, this.#payload[i]);
        this.#sprites[i].visible = false;
        this.#target[i] = null;
        this.#payload[i] = null;
        this.#pool.release(i);
        continue;
      }
      this.#x[i] += (dx / dist) * step;
      this.#y[i] += (dy / dist) * step;
      this.#sprites[i].position.set(this.#x[i], this.#y[i]);
    }
  }
}

export class Sparks {
  layer = new Container();
  #pool;
  #sprites = [];
  #vx;
  #vy;
  #life;
  #max;
  #size;

  constructor(art, { capacity }) {
    this.#pool = new SlotPool(capacity);
    this.#vx = new Float32Array(capacity);
    this.#vy = new Float32Array(capacity);
    this.#life = new Float32Array(capacity);
    this.#max = new Float32Array(capacity);
    this.#size = new Float32Array(capacity);
    for (let i = 0; i < capacity; i++) {
      const s = new Sprite(art.spark);
      s.anchor.set(0.5);
      s.visible = false;
      this.#sprites.push(s);
      this.layer.addChild(s);
    }
  }

  get active() {
    return this.#pool.used;
  }

  burst(x, y, tint, { count, speed, life, size }) {
    for (let n = 0; n < count; n++) {
      const i = this.#pool.acquire();
      if (i < 0) return;
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.35 + Math.random() * 0.65);
      this.#vx[i] = Math.cos(a) * v;
      this.#vy[i] = Math.sin(a) * v;
      this.#life[i] = this.#max[i] = life * (0.6 + Math.random() * 0.4);
      this.#size[i] = size * (0.5 + Math.random() * 0.5);
      const s = this.#sprites[i];
      s.tint = tint;
      s.position.set(x, y);
      s.visible = true;
    }
  }

  update(dt) {
    const drag = Math.max(0, 1 - dt * 3);
    for (let i = 0; i < this.#pool.capacity; i++) {
      if (!this.#pool.active[i]) continue;
      this.#life[i] -= dt;
      const s = this.#sprites[i];
      if (this.#life[i] <= 0) {
        s.visible = false;
        this.#pool.release(i);
        continue;
      }
      this.#vx[i] *= drag;
      this.#vy[i] *= drag;
      s.x += this.#vx[i] * dt;
      s.y += this.#vy[i] * dt;
      const k = this.#life[i] / this.#max[i];
      s.scale.set(this.#size[i] * k);
      s.alpha = Math.min(1, k * 1.5);
    }
  }
}
