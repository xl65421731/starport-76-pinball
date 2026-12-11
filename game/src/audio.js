// Starport 76 Pinball - WebAudio synthesized sound effects.
// Every sound is generated with oscillators and noise; the game ships no
// audio files, keeping the references rule (zero network imports) intact.
// Master volume and mute live on config.AUDIO.
import { AUDIO } from './config.js';

export class Sfx {
  constructor() {
    this.ctx = null;       // created on first user gesture (browser policy)
    this.master = null;
    this.muted = false;
  }
  #ensure() {
    if (this.ctx) return true;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : AUDIO.master;
      this.master.connect(this.ctx.destination);
    } catch { return false; }
    return true;
  }
  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : AUDIO.master;
  }
  // Core primitives -------------------------------------------------------
  tone(freq, dur, { type = 'sine', gain = 0.2, slideTo = null, delay = 0 } = {}) {
    if (!this.#ensure() || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g); g.connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }
  noise(dur, { gain = 0.15, freq = 1200, q = 1, delay = 0 } = {}) {
    if (!this.#ensure() || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    const g = this.ctx.createGain(); g.gain.value = gain;
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t0);
  }
  // Game sounds -----------------------------------------------------------
  plungerCharge(k) { this.tone(120 + 300 * k, 0.08, { type: 'sawtooth', gain: 0.06 }); }
  plungerRelease(power) { this.noise(0.12, { gain: 0.2, freq: 2400 }); this.tone(340 * power + 90, 0.25, { type: 'square', gain: 0.12, slideTo: 60 }); }
  flipper() { this.tone(180, 0.05, { type: 'square', gain: 0.08, slideTo: 140 }); }
  bumperHit() { this.tone(880, 0.12, { type: 'sine', gain: 0.22 }); this.tone(220, 0.15, { type: 'triangle', gain: 0.18 }); }
  slingshot() { this.tone(520, 0.09, { type: 'square', gain: 0.1, slideTo: 260 }); }
  target(n) { this.tone(660 + n * 120, 0.14, { type: 'triangle', gain: 0.16, delay: n * 0.05 }); }
  loop() { this.tone(400, 0.3, { type: 'sine', gain: 0.14, slideTo: 1300 }); }
  bankClear() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.18, { type: 'triangle', gain: 0.18, delay: i * 0.09 })); }
  multiplier(m) { this.tone(392, 0.4, { type: 'sawtooth', gain: 0.1 }); this.tone(392 * m, 0.5, { type: 'sine', gain: 0.16, delay: 0.05 }); }
  drain() { this.tone(220, 0.5, { type: 'sine', gain: 0.2, slideTo: 50 }); this.noise(0.3, { gain: 0.1, freq: 300 }); }
  tilt() { this.tone(110, 0.3, { type: 'square', gain: 0.2 }); this.tone(110, 0.3, { type: 'square', gain: 0.2, delay: 0.35 }); }
  gameOver() { [784, 659, 523, 392].forEach((f, i) => this.tone(f, 0.3, { type: 'triangle', gain: 0.16, delay: i * 0.18 })); }
}
