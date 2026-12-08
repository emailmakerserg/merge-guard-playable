// UI overlay on top of the canvas — plain DOM: crisp text on any screen with zero font or texture bytes.
// Each class owns its element and reports only press events upward.

const press = (el, fn) => el.addEventListener('pointerdown', (e) => { e.stopPropagation(); fn(); });

export class Hud {
  #root;
  #lives;
  #wave;
  #mute;
  #waveRatio = -1;

  constructor(root) {
    this.#root = root;
    this.#lives = root.querySelector('[data-hud="lives"]');
    this.#wave = root.querySelector('[data-hud="wave"]');
    this.#mute = root.querySelector('[data-hud="mute"]');
  }

  show() {
    this.#root.hidden = false;
  }

  lives(n, max) {
    this.#lives.innerHTML = Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('');
  }

  wave(ratio) {
    if (ratio === this.#waveRatio) return; // called every frame — touch DOM only when value changes
    this.#waveRatio = ratio;
    this.#wave.style.transform = `scaleX(${ratio})`;
  }

  muted(on) {
    this.#mute.setAttribute('aria-pressed', String(on));
  }

  onMute(fn) {
    press(this.#mute, fn);
  }
}

export class SummonButton {
  #el;
  #energy;
  #cost;
  #last = '';

  constructor(el) {
    this.#el = el;
    this.#energy = el.querySelector('[data-summon="energy"]');
    this.#cost = el.querySelector('[data-summon="cost"]');
  }

  // Button shows both energy reserve and cost; dims when unaffordable, but still reports presses (battle handles feedback).
  // Called every frame, touching the DOM only when values change.
  set(energy, cost, boardFull) {
    const key = `${energy}|${cost}|${boardFull}`;
    if (key === this.#last) return;
    this.#last = key;
    this.#energy.textContent = energy;
    this.#cost.textContent = cost;
    this.#el.classList.toggle('is-poor', energy < cost || boardFull);
  }

  onPress(fn) {
    press(this.#el, fn);
  }

  shake() {
    this.#el.classList.remove('is-denied');
    void this.#el.offsetWidth;
    this.#el.classList.add('is-denied');
  }

  center(out) {
    const r = this.#el.getBoundingClientRect();
    out.x = r.left + r.width / 2;
    out.y = r.top + r.height / 2;
    return out;
  }
}

// Tutorial hand hint: "tap here" or "drag from here to there".
export class Hand {
  #el;
  #text;

  constructor(el) {
    this.#el = el;
    this.#text = el.querySelector('[data-hand="text"]');
  }

  tap(x, y, text) {
    this.#el.dataset.mode = 'tap';
    this.#el.style.setProperty('--fx', `${x}px`);
    this.#el.style.setProperty('--fy', `${y}px`);
    this.#text.textContent = text;
    this.#el.hidden = false;
  }

  drag(from, to, text) {
    this.#el.dataset.mode = 'drag';
    this.#el.style.setProperty('--fx', `${from.x}px`);
    this.#el.style.setProperty('--fy', `${from.y}px`);
    this.#el.style.setProperty('--tx', `${to.x}px`);
    this.#el.style.setProperty('--ty', `${to.y}px`);
    this.#text.textContent = text;
    this.#el.hidden = false;
  }

  hide() {
    this.#el.hidden = true;
  }

  get visible() {
    return !this.#el.hidden;
  }
}

export class EndCard {
  #el;

  constructor(el) {
    this.#el = el;
  }

  show({ won, cause }) {
    this.#el.querySelector('[data-end="title"]').textContent = won ? 'VICTORY' : cause === 'timeout' ? 'TIME OUT' : 'THE GATE FELL';
    this.#el.querySelector('[data-end="subtitle"]').textContent = won
      ? 'Merge legendary heroes and defend every kingdom!'
      : 'Merge stronger heroes and try again!';
    this.#el.dataset.result = won ? 'won' : 'lost';
    this.#el.hidden = false;
  }

  // The entire end card is the store CTA: impossible to miss.
  onCta(fn) {
    press(this.#el, fn);
  }
}

export class Flash {
  #el;

  constructor(el) {
    this.#el = el;
  }

  fire(kind) {
    this.#el.dataset.kind = kind;
    this.#el.classList.remove('is-on');
    void this.#el.offsetWidth; // restart CSS animation
    this.#el.classList.add('is-on');
  }
}

export class Button {
  #el;

  constructor(el) {
    this.#el = el;
  }

  onPress(fn) {
    press(this.#el, fn);
  }
}

// ?debug overlay: FPS, worst frame time, visible scene objects, pool usage, and JS heap.
export class DebugOverlay {
  #el;
  #probes;
  #budget;
  #frames = 0;
  #time = 0;
  #worst = 0;

  constructor(el, { probes, budget }) {
    this.#el = el;
    this.#probes = probes;
    this.#budget = budget;
    el.hidden = false;
  }

  frame(dt) {
    this.#frames++;
    this.#time += dt;
    this.#worst = Math.max(this.#worst, dt);
    if (this.#time < 0.5) return;
    const fps = this.#frames / this.#time;
    const p = this.#probes();
    const heap = performance.memory ? `${(performance.memory.usedJSHeapSize / 1048576).toFixed(1)} MB` : 'n/a';
    const over = (bad) => (bad ? ' class="over"' : '');
    this.#el.innerHTML = [
      `<b${over(fps < 55)}>${fps.toFixed(0)} fps</b> · worst ${(this.#worst * 1000).toFixed(1)} ms`,
      `<span${over(p.visible > this.#budget.sprites)}>visible ${p.visible}</span> · units ${p.units} · enemies ${p.enemies}`,
      `shots ${p.shots} · fx ${p.sparks} · heap ${heap}`,
    ].join('<br>');
    this.#frames = 0;
    this.#time = 0;
    this.#worst = 0;
  }
}
