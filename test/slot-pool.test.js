import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SlotPool } from '../src/core/slot-pool.js';

test('pool hands out each slot once and returns -1 when full', () => {
  const pool = new SlotPool(4);
  const got = [pool.acquire(), pool.acquire(), pool.acquire(), pool.acquire()];
  assert.deepEqual([...got].sort(), [0, 1, 2, 3]);
  assert.equal(pool.acquire(), -1);
  assert.equal(pool.used, 4);
});

test('release is idempotent: releasing a slot twice does not make it acquirable twice', () => {
  const pool = new SlotPool(2);
  const a = pool.acquire();
  pool.release(a);
  pool.release(a);
  const x = pool.acquire();
  const y = pool.acquire();
  assert.notEqual(x, y);
  assert.equal(pool.acquire(), -1);
});

test('thousands of acquire/release cycles never grow the pool', () => {
  const pool = new SlotPool(8);
  for (let i = 0; i < 10_000; i++) {
    const s = pool.acquire();
    assert.ok(s >= 0 && s < 8);
    if (i % 3 !== 0) pool.release(s);
    if (pool.used === 8) pool.releaseAll();
  }
  assert.ok(pool.used <= 8);
});
