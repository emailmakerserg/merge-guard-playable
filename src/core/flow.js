// Playable flow — named states and valid transitions in one place:
//   intro -> tutorial -> battle -> won | lost -> end
// Battle starts on the first summon; win when the wave is spawned and cleared; lose when lives or time run out.
const TRANSITIONS = {
  intro: ['tutorial'],
  tutorial: ['battle'],
  battle: ['won', 'lost'],
  won: ['end'],
  lost: ['end'],
  end: [],
};

export class Flow {
  state = 'intro';
  elapsed = 0;
  merges = 0;
  result = null;
  #inState = 0;
  #events = [];

  constructor({ introSeconds, timeLimit, endCardDelay, lives }) {
    this.introSeconds = introSeconds;
    this.timeLimit = timeLimit;
    this.endCardDelay = endCardDelay;
    this.lives = lives;
  }

  get timeLeft() {
    return Math.max(0, this.timeLimit - this.elapsed);
  }

  get playing() {
    return this.state === 'battle';
  }

  get inState() {
    return this.#inState;
  }

  tick(dt) {
    this.#inState += dt;
    if (this.state === 'intro' && this.#inState >= this.introSeconds) this.#go('tutorial');
    if (this.state === 'battle') {
      this.elapsed += dt;
      if (this.elapsed >= this.timeLimit) this.#finish(false, 'timeout');
    }
    if ((this.state === 'won' || this.state === 'lost') && this.#inState >= this.endCardDelay) this.#go('end');
  }

  // The first summon starts the battle; returns true if summoning is currently allowed.
  summoned() {
    if (this.state === 'tutorial') this.#go('battle');
    return this.playing;
  }

  canAct() {
    return this.state === 'tutorial' || this.state === 'battle';
  }

  merged() {
    if (this.playing) this.merges++;
  }

  enemyLeaked() {
    if (!this.playing) return;
    this.lives = Math.max(0, this.lives - 1);
    this.#events.push({ type: 'lives', lives: this.lives });
    if (this.lives === 0) this.#finish(false, 'overrun');
  }

  waveCleared() {
    if (this.playing) this.#finish(true, 'cleared');
  }

  drain() {
    return this.#events.splice(0);
  }

  #finish(won, cause) {
    this.result = { won, cause };
    this.#go(won ? 'won' : 'lost', cause);
  }

  #go(to, cause) {
    if (!TRANSITIONS[this.state].includes(to)) return false;
    this.#events.push({ type: 'state', from: this.state, to, cause });
    this.state = to;
    this.#inState = 0;
    return true;
  }
}
