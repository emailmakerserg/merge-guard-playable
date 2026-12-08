import { Application, Container } from 'pixi.js';

// Pixi application and "world" — logical layout.width × layout.height field fit completely into the viewport.
// The game thinks in logical coordinates; screen size, pixel density, and orientation are handled only here.
export class Stage {
  app = new Application();
  world = new Container();
  #host;
  #settings;
  #layout;
  #size = '';

  constructor(host, settings, layout) {
    this.#host = host;
    this.#settings = settings;
    this.#layout = layout;
  }

  // GPU context and canvas. The frame loop is started by run(); renderer-dependent setup runs in between.
  async init() {
    await this.app.init({
      resizeTo: this.#host,
      preference: 'webgl',
      antialias: true,
      backgroundAlpha: 0,
      resolution: Math.min(window.devicePixelRatio || 1, this.#settings.maxResolution),
      autoDensity: true,
    });
    this.#host.append(this.app.canvas);
    this.app.stage.addChild(this.world);
    this.app.stage.eventMode = 'static';
    this.#fit();
    return this;
  }

  run(frame) {
    this.app.ticker.add((ticker) => {
      this.#fit();
      frame(Math.min(ticker.deltaMS / 1000, 1 / 20));
    });
    return this;
  }

  pause() {
    this.app.ticker.stop();
  }

  resume() {
    this.app.ticker.start();
  }

  // Logical point -> CSS screen pixels — used for DOM hints positioned over the canvas.
  toScreen(x, y, out) {
    const s = this.world.scale.x;
    out.x = this.world.x + x * s;
    out.y = this.world.y + y * s;
    return out;
  }

  toWorld(x, y, out) {
    const s = this.world.scale.x;
    out.x = (x - this.world.x) / s;
    out.y = (y - this.world.y) / s;
    return out;
  }

  // Viewport size is checked every frame: nothing is cheaper than a string comparison, and rotation is caught immediately.
  #fit() {
    const { width: w, height: h } = this.app.screen;
    const key = `${w}x${h}`;
    if (key === this.#size) return;
    this.#size = key;
    const L = this.#layout;
    const s = Math.min(w / L.width, h / L.height);
    this.world.scale.set(s);
    this.world.position.set((w - L.width * s) / 2, (h - L.height * s) / 2);
    this.app.stage.hitArea = this.app.screen;
  }
}
