import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, summonType } from '../src/core/board.js';

const make = () => new Board({ cols: 5, rows: 3, maxRank: 3 });

test('summon places a rank-1 unit; occupied cell and full board fail without modifying state', () => {
  const board = make();
  const first = board.summon('fire', 0);
  assert.equal(first.ok, true);
  assert.deepEqual({ type: first.unit.type, rank: first.unit.rank }, { type: 'fire', rank: 1 });
  assert.deepEqual(board.summon('ice', 0), { ok: false, code: 'cell_taken', detail: { cell: 0 } });
  for (const cell of board.emptyCells()) board.summon('ice', cell);
  assert.deepEqual(board.summon('ice', 3), { ok: false, code: 'board_full' });
  assert.equal(board.units().length, 15);
});

test('merge: matching type and rank produce next rank in target cell and clear source cell', () => {
  const board = make();
  board.summon('fire', 2);
  board.summon('fire', 7);
  const merged = board.merge(2, 7);
  assert.equal(merged.ok, true);
  assert.equal(board.at(2), null);
  assert.equal(board.at(7).rank, 2);
  assert.equal(board.units().length, 1);
});

test('merge rejects with a reason code and leaves board unchanged', () => {
  const board = make();
  board.summon('fire', 0);
  board.summon('ice', 1);
  board.summon('fire', 2);
  board.summon('fire', 3);
  board.merge(2, 3); // rank-2 fire unit in cell 3
  const before = JSON.stringify(board.units());
  assert.equal(board.merge(0, 1).code, 'different_type');
  assert.equal(board.merge(0, 3).code, 'different_rank');
  assert.equal(board.merge(0, 0).code, 'same_cell');
  assert.equal(board.merge(0, 9).code, 'empty');
  assert.equal(JSON.stringify(board.units()), before);
});

test('max-rank units cannot be merged', () => {
  const board = make();
  for (const cell of [0, 1, 2, 3, 4, 5, 6, 7]) board.summon('bolt', cell);
  board.merge(0, 1); board.merge(2, 3); board.merge(1, 3); // rank 3
  board.merge(4, 5); board.merge(6, 7); board.merge(5, 7); // another rank 3
  assert.equal(board.at(3).rank, 3);
  assert.equal(board.at(7).rank, 3);
  assert.equal(board.merge(3, 7).code, 'max_rank');
});

test('mergeablePair finds a pair for the tutorial hint or returns null', () => {
  const board = make();
  board.summon('fire', 4);
  assert.equal(board.mergeablePair(), null);
  board.summon('fire', 11);
  assert.deepEqual(board.mergeablePair(), [4, 11]);
});

test('initial summons follow the scripted tutorial sequence, then use the injected RNG', () => {
  const rules = { scripted: ['fire', 'fire'], types: ['fire', 'ice', 'bolt'] };
  assert.equal(summonType(0, rules, () => 0.99), 'fire');
  assert.equal(summonType(1, rules, () => 0.99), 'fire');
  assert.equal(summonType(2, rules, () => 0.99), 'bolt');
  assert.equal(summonType(3, rules, () => 0.4), 'ice');
});
