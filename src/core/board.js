// cols × rows board: each cell is either empty or holds a unit { id, type, rank }.
// Merge rules live here alongside the cells: two identical units of the same rank -> one of the next rank.
// Every mutation returns a verdict { ok, code, ... } and leaves the board untouched on rejection.
export class Board {
  #cells;
  #nextId = 1;

  constructor({ cols, rows, maxRank }) {
    this.cols = cols;
    this.rows = rows;
    this.maxRank = maxRank;
    this.#cells = new Array(cols * rows).fill(null);
  }

  get size() {
    return this.#cells.length;
  }

  // Count of free cells without allocating an array — safe to call every frame.
  get free() {
    let n = 0;
    for (const unit of this.#cells) if (!unit) n++;
    return n;
  }

  at(cell) {
    return this.#cells[cell] ?? null;
  }

  units() {
    const out = [];
    this.#cells.forEach((unit, cell) => { if (unit) out.push({ cell, unit }); });
    return out;
  }

  emptyCells() {
    const out = [];
    this.#cells.forEach((unit, cell) => { if (!unit) out.push(cell); });
    return out;
  }

  // The caller chooses the cell (randomly or scripted) — the board only validates and places.
  summon(type, cell) {
    if (!this.emptyCells().length) return { ok: false, code: 'board_full' };
    if (this.#cells[cell]) return { ok: false, code: 'cell_taken', detail: { cell } };
    const unit = { id: this.#nextId++, type, rank: 1 };
    this.#cells[cell] = unit;
    return { ok: true, cell, unit };
  }

  canMerge(from, to) {
    const a = this.#cells[from], b = this.#cells[to];
    if (from === to) return { ok: false, code: 'same_cell' };
    if (!a || !b) return { ok: false, code: 'empty' };
    if (a.type !== b.type) return { ok: false, code: 'different_type' };
    if (a.rank !== b.rank) return { ok: false, code: 'different_rank' };
    if (a.rank >= this.maxRank) return { ok: false, code: 'max_rank' };
    return { ok: true };
  }

  // Result is placed in the destination cell as a new unit: a higher-rank entity gets its own identity.
  merge(from, to) {
    const verdict = this.canMerge(from, to);
    if (!verdict.ok) return verdict;
    const { type, rank } = this.#cells[to];
    const unit = { id: this.#nextId++, type, rank: rank + 1 };
    this.#cells[from] = null;
    this.#cells[to] = unit;
    return { ok: true, from, to, unit };
  }

  // First pair that can be merged — used for the "drag here" tutorial hint.
  mergeablePair() {
    for (let a = 0; a < this.size; a++) {
      for (let b = a + 1; b < this.size; b++) if (this.canMerge(a, b).ok) return [a, b];
    }
    return null;
  }

  cellOf(col, row) {
    return row * this.cols + col;
  }

  colRow(cell) {
    return { col: cell % this.cols, row: Math.floor(cell / this.cols) };
  }
}

// Type of the n-th summon: scripted onboarding sequence first, then random. RNG is injected.
export function summonType(n, { scripted, types }, random) {
  return n < scripted.length ? scripted[n] : types[Math.floor(random() * types.length)];
}
