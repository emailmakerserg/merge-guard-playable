// Polyline that enemies march along. An enemy's position is distance travelled; screen coordinates derive from it.
// This keeps speed independent of segment lengths, and "closest to the exit" is a simple number comparison.
export class Path {
  #points;
  #starts = []; // distance from path start to the beginning of each segment

  constructor(points) {
    this.#points = points.map(([x, y]) => ({ x, y }));
    let total = 0;
    for (let i = 0; i < this.#points.length - 1; i++) {
      this.#starts.push(total);
      const a = this.#points[i], b = this.#points[i + 1];
      total += Math.hypot(b.x - a.x, b.y - a.y);
    }
    this.length = total;
  }

  // Point at distance d from the start; past the end of the path, clamps to the last point.
  pointAt(d, out) {
    const pts = this.#points;
    if (d <= 0) return Object.assign(out, pts[0]);
    if (d >= this.length) return Object.assign(out, pts[pts.length - 1]);
    let i = this.#starts.length - 1;
    while (this.#starts[i] > d) i--;
    const a = pts[i], b = pts[i + 1];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const t = (d - this.#starts[i]) / len;
    out.x = a.x + (b.x - a.x) * t;
    out.y = a.y + (b.y - a.y) * t;
    return out;
  }
}

// Wave schedule: regular enemies at fixed intervals, boss at its own timestamp. Reports what is due now.
export class WaveSchedule {
  #spawned = 0;
  #boss = false;

  constructor({ count, delay, interval, bossAt }) {
    this.count = count;
    this.delay = delay;
    this.interval = interval;
    this.bossAt = bossAt;
  }

  get done() {
    return this.#spawned >= this.count && this.#boss;
  }

  // elapsed — battle time in seconds; returns spawns { boss, index } due since the previous call.
  due(elapsed) {
    const out = [];
    while (this.#spawned < this.count && elapsed >= this.delay + this.#spawned * this.interval) {
      out.push({ boss: false, index: this.#spawned++ });
    }
    if (!this.#boss && elapsed >= this.bossAt) {
      this.#boss = true;
      out.push({ boss: true, index: this.count });
    }
    return out;
  }
}
