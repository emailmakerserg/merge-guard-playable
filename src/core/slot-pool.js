// Fixed-capacity slot pool: nothing is allocated or garbage-collected in the frame loop.
// A slot is an index into the owner's typed arrays (projectiles, particles).
// acquire() -> index or -1: pool is full, effect is skipped (a dropped spark is better than a frame hitch).
// release() is idempotent: releasing the same slot twice is a safe no-op.
export class SlotPool {
  #free;
  #top;

  constructor(capacity) {
    this.capacity = capacity;
    this.active = new Uint8Array(capacity);
    this.#free = new Int32Array(capacity);
    for (let i = 0; i < capacity; i++) this.#free[i] = capacity - 1 - i;
    this.#top = capacity;
  }

  get used() {
    return this.capacity - this.#top;
  }

  acquire() {
    if (this.#top === 0) return -1;
    const slot = this.#free[--this.#top];
    this.active[slot] = 1;
    return slot;
  }

  release(slot) {
    if (!this.active[slot]) return;
    this.active[slot] = 0;
    this.#free[this.#top++] = slot;
  }

  releaseAll() {
    for (let i = 0; i < this.capacity; i++) this.release(i);
  }
}
