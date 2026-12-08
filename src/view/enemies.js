import { Container, Sprite, Texture } from 'pixi.js';

const _p = { x: 0, y: 0 };

// Enemies: position is distance travelled along the path; screen coordinates derive from it.
// Sprites and health bars are pre-allocated for the entire wave and reused — zero allocations during combat.
export class Enemies {
  layer = new Container();
  list = [];
  #path;
  #onLeak;

  constructor(art, path, capacity, { onLeak }) {
    this.#path = path;
    this.#onLeak = onLeak;
    for (let i = 0; i < capacity; i++) {
      const body = new Sprite(art.enemy);
      body.anchor.set(0.5);
      const bar = new Sprite(Texture.WHITE);
      bar.tint = 0x1a1a1a;
      bar.height = 8;
      const fill = new Sprite(Texture.WHITE);
      fill.tint = 0xff4d4d;
      fill.height = 6;
      const view = new Container();
      view.addChild(body, bar, fill);
      view.visible = false;
      this.layer.addChild(view);
      this.list.push({ view, body, bar, fill, art, alive: false, d: 0, hp: 0, maxHp: 1, speed: 0, slowUntil: 0, slow: 0, boss: false, x: 0, y: 0, radius: 26, wobble: Math.random() * 6 });
    }
  }

  get alive() {
    let n = 0;
    for (const e of this.list) if (e.alive) n++;
    return n;
  }

  spawn({ hp, speed, boss }) {
    const e = this.list.find((x) => !x.alive && !x.view.visible);
    if (!e) return null;
    Object.assign(e, { alive: true, d: 0, hp, maxHp: hp, speed, slowUntil: 0, slow: 0, boss, radius: boss ? 44 : 26 });
    e.body.texture = boss ? e.art.boss : e.art.enemy;
    e.body.scale.set(0.5);
    e.body.alpha = 1;
    const width = boss ? 88 : 54;
    e.bar.width = width;
    e.bar.position.set(-width / 2, -e.radius - 18);
    e.fill.position.set(-width / 2 + 1, -e.radius - 17);
    e.fill.width = width - 2;
    e.fullWidth = width - 2;
    e.view.visible = true;
    this.#place(e);
    return e;
  }

  update(dt, now) {
    for (const e of this.list) {
      if (!e.alive) {
        // fade-out after death
        if (e.view.visible) {
          e.body.alpha -= dt * 4;
          e.body.scale.set(e.body.scale.x + dt * 0.8);
          if (e.body.alpha <= 0) e.view.visible = false;
        }
        continue;
      }
      const slowed = now < e.slowUntil ? 1 - e.slow : 1;
      e.d += e.speed * slowed * dt;
      e.body.tint = slowed < 1 ? 0x9fdcff : 0xffffff;
      if (e.d >= this.#path.length) {
        e.alive = false;
        e.view.visible = false;
        this.#onLeak(e);
        continue;
      }
      this.#place(e);
      e.body.rotation = Math.sin(now * 10 + e.wobble) * 0.08; // waddling walk cycle
    }
  }

  // Tower target — whoever has travelled furthest along the path within range.
  firstInRange(x, y, range) {
    let best = null;
    for (const e of this.list) {
      if (e.alive && (x - e.x) ** 2 + (y - e.y) ** 2 <= range * range && (!best || e.d > best.d)) best = e;
    }
    return best;
  }

  forEachWithin(x, y, radius, fn) {
    for (const e of this.list) if (e.alive && (x - e.x) ** 2 + (y - e.y) ** 2 <= radius * radius) fn(e);
  }

  // true if the enemy was killed by this hit.
  damage(e, amount) {
    if (!e.alive) return false;
    e.hp -= amount;
    e.fill.width = Math.max(0, e.hp / e.maxHp) * e.fullWidth;
    if (e.hp > 0) return false;
    e.alive = false;
    return true;
  }

  slow(e, factor, until) {
    e.slow = Math.max(e.slow, factor);
    e.slowUntil = Math.max(e.slowUntil, until);
  }

  #place(e) {
    this.#path.pointAt(e.d, _p);
    e.x = _p.x;
    e.y = _p.y;
    e.view.position.set(e.x, e.y);
  }
}
