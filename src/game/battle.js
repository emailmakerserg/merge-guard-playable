import { summonType } from '../core/board.js';

const _a = { x: 0, y: 0 };
const _b = { x: 0, y: 0 };

// Battle orchestrates all participants: each frame it steps them and interprets their facts.
// Board reports "merged / rejected", projectile reports "hit", enemy reports "leaked", flow reports "show end card";
// only this class connects facts to consequences (energy, damage, effects, audio, hints).
export class Battle {
  #d; // participants
  #c; // config values
  #now = 0;
  #energy;
  #summons = 0;
  #kills = 0;
  #idle = 0;
  #pairSince = -1;
  #stats = new Map(); // unit id -> { damage, interval, range, ... } — computed once, zero per-frame allocations
  #cooldown = new Map(); // unit id -> seconds until next shot

  constructor(parts, config) {
    this.#d = parts;
    this.#c = config;
    this.#energy = config.economy.startEnergy;
  }

  run() {
    const { stage, hud, summon, cta, endCard, network, sfx, boardView, enemies, shots, sparks, ground } = this.#d;
    summon.onPress(() => this.#summon());
    cta.onPress(() => network.openStore());
    endCard.onCta(() => network.openStore());
    hud.onMute(() => hud.muted(sfx.toggleMuted()));
    network.onVisibility((visible) => {
      if (visible) { stage.resume(); sfx.resume(); } else { stage.pause(); sfx.suspend(); }
    });
    stage.world.addChild(ground, boardView.layer, enemies.layer, shots.layer, sparks.layer);
    boardView.attach(stage);
    stage.app.stage.on('pointerdown', () => sfx.unlock());
    hud.lives(this.#d.flow.lives, this.#c.lives);
    stage.run((dt) => this.#frame(dt));
  }

  #frame(dt) {
    const { flow, wave, enemies, shots, sparks, boardView, hud, summon, board, debug } = this.#d;
    this.#now += dt;
    flow.tick(dt);
    for (const event of flow.drain()) this.#on(event);

    if (flow.playing) {
      for (const spawn of wave.due(flow.elapsed)) this.#spawn(spawn);
      this.#towers(dt);
    }
    enemies.update(dt, this.#now);
    shots.update(dt);
    sparks.update(dt);
    boardView.update(dt);
    if (flow.playing && wave.done && enemies.alive === 0) flow.waveCleared();

    summon.set(this.#energy, this.#c.economy.summonCost, board.free === 0);
    hud.wave(this.#kills / (this.#c.wave.count + 1));
    this.#guide(dt);
    debug?.frame(dt);
  }

  #on(event) {
    const { hud, hand, endCard, network, flow } = this.#d;
    if (event.type === 'lives') {
      hud.lives(event.lives, this.#c.lives);
      return;
    }
    switch (event.to) {
      case 'tutorial':
        hud.show();
        this.#hintSummon('TAP TO SUMMON');
        break;
      case 'won':
      case 'lost':
        hand.hide();
        network.gameEnd();
        break;
      case 'end':
        endCard.show(flow.result);
        break;
    }
  }

  #summon() {
    const { flow, board, boardView, summon, sfx, sparks, hand } = this.#d;
    sfx.unlock();
    if (!flow.canAct()) return;
    const empty = board.emptyCells();
    if (this.#energy < this.#c.economy.summonCost || !empty.length) {
      summon.shake();
      sfx.denied();
      return;
    }
    const type = summonType(this.#summons, this.#c.summon, Math.random);
    const placed = board.summon(type, empty[Math.floor(Math.random() * empty.length)]);
    if (!placed.ok) return;
    this.#summons++;
    this.#energy -= this.#c.economy.summonCost;
    this.#adopt(placed.unit);
    boardView.place(placed.cell, placed.unit);
    boardView.center(placed.cell, _a);
    sparks.burst(_a.x, _a.y, this.#c.units[type].color, { count: 14, speed: 260, life: 0.45, size: 1.1 });
    sfx.summon();
    flow.summoned();
    this.#idle = 0;
    hand.hide();
  }

  // Dragging is only allowed while gameplay is active.
  pick() {
    return this.#d.flow.canAct();
  }

  // true — merge succeeded and the sprite stays in the new cell; false — view snaps the unit back.
  drop(from, to) {
    const { board, boardView, sparks, sfx, flow, hand, flash } = this.#d;
    const merged = board.merge(from, to);
    if (!merged.ok) {
      if (merged.code !== 'same_cell' && board.at(to)) sfx.denied();
      return false;
    }
    this.#forgetRemoved();
    this.#adopt(merged.unit);
    boardView.remove(from);
    boardView.place(to, merged.unit);
    boardView.center(to, _a);
    sparks.burst(_a.x, _a.y, 0xffd36b, { count: 26, speed: 340, life: 0.6, size: 1.4 });
    flash.fire('merge');
    sfx.merge();
    flow.merged();
    this.#idle = 0;
    this.#pairSince = -1;
    hand.hide();
    return true;
  }

  #spawn({ boss, index }) {
    const { enemies, sfx, flash } = this.#d;
    const w = this.#c.wave;
    enemies.spawn(boss
      ? { hp: w.bossHp, speed: w.bossSpeed, boss: true }
      : { hp: w.hp + w.hpGrowth * index, speed: w.speed, boss: false });
    if (boss) {
      sfx.boss();
      flash.fire('boss');
    }
  }

  // Towers target whoever has walked furthest along the road within range.
  #towers(dt) {
    const { board, boardView, enemies, shots, sfx } = this.#d;
    for (let cell = 0; cell < board.size; cell++) {
      const unit = board.at(cell);
      if (!unit) continue;
      const left = (this.#cooldown.get(unit.id) ?? 0) - dt;
      if (left > 0) {
        this.#cooldown.set(unit.id, left);
        continue;
      }
      const stats = this.#stats.get(unit.id);
      boardView.center(cell, _a);
      const target = enemies.firstInRange(_a.x, _a.y, stats.range);
      if (!target) {
        this.#cooldown.set(unit.id, 0);
        continue;
      }
      if (shots.fire(_a.x, _a.y - 10, target, stats, stats.color)) {
        this.#cooldown.set(unit.id, stats.interval);
        boardView.kick(cell);
        sfx.shot(unit.type);
      }
    }
  }

  // Hit effects by unit type: fire deals splash damage, ice slows, bolt fires fast single-target shots.
  onHit = (x, y, target, stats) => {
    const { enemies, sparks } = this.#d;
    if (stats.type === 'fire') {
      enemies.forEachWithin(x, y, stats.splash, (e) => this.#hurt(e, stats.damage));
      sparks.burst(x, y, stats.color, { count: 8, speed: 220, life: 0.35, size: 0.9 });
      return;
    }
    if (!target.alive) return;
    if (stats.type === 'ice') enemies.slow(target, stats.slow, this.#now + stats.slowFor);
    this.#hurt(target, stats.damage);
    sparks.burst(x, y, stats.color, { count: 4, speed: 180, life: 0.25, size: 0.7 });
  };

  onLeak = () => {
    const { flow, sfx, flash } = this.#d;
    flow.enemyLeaked();
    sfx.leak();
    flash.fire('hit');
  };

  #hurt(e, damage) {
    const { enemies, sparks, sfx, flash } = this.#d;
    if (!enemies.damage(e, damage)) return;
    this.#kills++;
    this.#energy += this.#c.economy.energyPerKill;
    sparks.burst(e.x, e.y, e.boss ? 0xc77dff : 0xff6b5b, { count: e.boss ? 40 : 12, speed: e.boss ? 420 : 260, life: e.boss ? 0.9 : 0.45, size: e.boss ? 1.8 : 1.1 });
    if (e.boss) {
      sfx.explosion();
      flash.fire('boss');
    } else {
      sfx.pop();
    }
  }

  // Hints: in tutorial -> "tap to summon"; pair available with no merges yet -> "drag to merge"; idle -> "summon more".
  #guide(dt) {
    const { flow, board, boardView, hand, stage, summon } = this.#d;
    if (!flow.playing) return;
    this.#idle += dt;
    if (flow.merges > 0) return this.#idleHint();
    const pair = board.mergeablePair();
    if (!pair) {
      this.#pairSince = -1;
      return this.#idleHint();
    }
    if (this.#pairSince < 0) this.#pairSince = this.#now;
    if (this.#now - this.#pairSince < this.#c.flow.mergeHintAfter) return;
    boardView.center(pair[0], _a);
    boardView.center(pair[1], _b);
    stage.toScreen(_a.x, _a.y, _a);
    stage.toScreen(_b.x, _b.y, _b);
    hand.drag(_a, _b, 'DRAG TO MERGE');
  }

  #idleHint() {
    const { hand, board } = this.#d;
    if (hand.visible || this.#idle < this.#c.flow.summonHintAfter) return;
    if (this.#energy >= this.#c.economy.summonCost && board.free > 0) this.#hintSummon('SUMMON MORE');
  }

  #hintSummon(text) {
    const { hand, summon } = this.#d;
    summon.center(_a);
    hand.tap(_a.x, _a.y, text);
  }

  #adopt(unit) {
    const base = this.#c.units[unit.type];
    const k = unit.rank - 1;
    this.#stats.set(unit.id, {
      ...base,
      type: unit.type,
      damage: base.damage * this.#c.rankScale.damage ** k,
      interval: base.interval * this.#c.rankScale.interval ** k,
    });
    this.#cooldown.set(unit.id, 0.25);
  }

  // After a merge the two source units are gone from the board — drop their stats and cooldowns.
  #forgetRemoved() {
    const onBoard = new Set(this.#d.board.units().map(({ unit }) => unit.id));
    for (const id of this.#stats.keys()) {
      if (onBoard.has(id)) continue;
      this.#stats.delete(id);
      this.#cooldown.delete(id);
    }
  }
}
