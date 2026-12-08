// Audio is synthesized on the fly with WebAudio: zero audio files in the bundle.
// The context is created on the first tap (browser autoplay policy) and suspended when the ad pauses.
export class Sfx {
  #ctx = null;
  #out = null;
  #noise = null;
  #muted = false;
  #last = {};

  get muted() {
    return this.#muted;
  }

  unlock() {
    if (this.#ctx) {
      if (this.#ctx.state === 'suspended') this.#ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.#ctx = new AudioCtx();
    this.#out = this.#ctx.createGain();
    this.#out.gain.value = this.#muted ? 0 : 0.5;
    this.#out.connect(this.#ctx.destination);
    const length = this.#ctx.sampleRate;
    this.#noise = this.#ctx.createBuffer(1, length, this.#ctx.sampleRate);
    const data = this.#noise.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  }

  toggleMuted() {
    this.#muted = !this.#muted;
    if (this.#out) this.#out.gain.value = this.#muted ? 0 : 0.5;
    return this.#muted;
  }

  suspend() {
    this.#ctx?.suspend();
  }

  resume() {
    if (this.#ctx?.state === 'suspended') this.#ctx.resume();
  }

  summon() {
    this.#tone('triangle', 420, 880, 0.18, 0.18);
  }

  merge() {
    this.#tone('sine', 660, 1320, 0.22, 0.22);
    setTimeout(() => this.#tone('triangle', 990, 1980, 0.15, 0.25), 90);
  }

  // Tower shots are rate-limited: a dozen simultaneous clicks would sound like crackling.
  shot(type) {
    if (!this.#throttle(`shot-${type}`, 0.07)) return;
    if (type === 'fire') this.#burst({ type: 'lowpass', frequency: 1400, to: 300 }, 0.12, 0.16);
    else if (type === 'ice') this.#tone('sine', 1800, 1200, 0.06, 0.1);
    else this.#tone('square', 1200, 600, 0.05, 0.05);
  }

  pop() {
    if (!this.#throttle('pop', 0.04)) return;
    this.#tone('sine', 300, 90, 0.2, 0.14);
  }

  boss() {
    this.#tone('sawtooth', 110, 80, 0.2, 0.8);
  }

  leak() {
    this.#tone('square', 220, 110, 0.15, 0.25);
  }

  denied() {
    this.#tone('square', 160, 140, 0.1, 0.12);
  }

  explosion() {
    this.#burst({ type: 'lowpass', frequency: 900, to: 110 }, 0.6, 0.6);
  }

  #throttle(key, gap) {
    const ctx = this.#ctx;
    if (!ctx || ctx.currentTime - (this.#last[key] ?? -1) < gap) return false;
    this.#last[key] = ctx.currentTime;
    return true;
  }

  #burst({ type, frequency, to }, gain, duration) {
    const ctx = this.#ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.#noise;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(frequency, t);
    if (to) filter.frequency.exponentialRampToValueAtTime(to, t + duration);
    src.connect(filter).connect(this.#envelope(gain, duration));
    src.start(t, Math.random() * 0.5, duration);
  }

  #tone(type, from, to, gain, duration) {
    const ctx = this.#ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + duration);
    osc.connect(this.#envelope(gain, duration));
    osc.start(t);
    osc.stop(t + duration);
  }

  #envelope(gain, duration) {
    const ctx = this.#ctx;
    const t = ctx.currentTime;
    const env = ctx.createGain();
    env.gain.setValueAtTime(gain, t);
    env.gain.exponentialRampToValueAtTime(0.001, t + duration);
    env.connect(this.#out);
    return env;
  }
}
