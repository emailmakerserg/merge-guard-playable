import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Path, WaveSchedule } from '../src/core/path.js';
import { Flow } from '../src/core/flow.js';

test('path: total length and interpolated points along segments and past endpoints', () => {
  const path = new Path([[0, 100], [0, 0], [50, 0]]);
  assert.equal(path.length, 150);
  const p = {};
  assert.deepEqual(path.pointAt(-5, p), { x: 0, y: 100 });
  assert.deepEqual(path.pointAt(50, p), { x: 0, y: 50 });
  assert.deepEqual(path.pointAt(125, p), { x: 25, y: 0 });
  assert.deepEqual(path.pointAt(999, p), { x: 50, y: 0 });
});

test('wave: enemies spawn on schedule, boss at bossAt, done after all have spawned', () => {
  const wave = new WaveSchedule({ count: 3, delay: 1, interval: 0.5, bossAt: 5 });
  assert.deepEqual(wave.due(0.5), []);
  assert.deepEqual(wave.due(1.6).map((s) => s.index), [0, 1]);
  assert.deepEqual(wave.due(4).map((s) => s.index), [2]);
  assert.equal(wave.done, false);
  assert.deepEqual(wave.due(5), [{ boss: true, index: 3 }]);
  assert.equal(wave.done, true);
  assert.deepEqual(wave.due(100), []);
});

const make = () => new Flow({ introSeconds: 1, timeLimit: 45, endCardDelay: 1, lives: 2 });

test('flow: first summon starts battle, clearing the wave leads to victory and end card', () => {
  const flow = make();
  assert.equal(flow.canAct(), false);
  flow.tick(1.01);
  assert.equal(flow.state, 'tutorial');
  assert.equal(flow.summoned(), true);
  flow.merged();
  flow.waveCleared();
  assert.deepEqual(flow.result, { won: true, cause: 'cleared' });
  assert.equal(flow.merges, 1);
  flow.tick(1.01);
  assert.equal(flow.state, 'end');
});

test('flow: leaked enemies and timeout cause defeat, no further transitions after game over', () => {
  const overrun = make();
  overrun.tick(1.01);
  overrun.summoned();
  overrun.enemyLeaked();
  overrun.enemyLeaked();
  assert.deepEqual(overrun.result, { won: false, cause: 'overrun' });
  overrun.waveCleared();
  assert.equal(overrun.state, 'lost');

  const timeout = make();
  timeout.tick(1.01);
  timeout.summoned();
  timeout.tick(45);
  assert.equal(timeout.result.cause, 'timeout');
});

test('timer stays paused and lives are not lost before the first summon', () => {
  const flow = make();
  flow.tick(1.01);
  flow.tick(100);
  flow.enemyLeaked();
  assert.equal(flow.state, 'tutorial');
  assert.equal(flow.elapsed, 0);
  assert.equal(flow.lives, 2);
});
