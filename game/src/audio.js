// Synthesised sound for Neon Dumpling Grand Prix: a little engine hum that
// follows speed, countdown beeps, pickup chimes, boost whooshes, a spin
// whistle and a finish fanfare. Everything is WebAudio oscillators and
// filtered noise - the game ships no audio files and loads nothing.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.engineFilter = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.55;
    this.master.connect(this.ctx.destination);
    return true;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.55;
    return this.muted;
  }

  tone(freq, dur, type = 'sine', vol = 0.25, slideTo = null, delay = 0) {
    if (!this.ensure()) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, vol = 0.2, filterFreq = 1200, delay = 0) {
    if (!this.ensure()) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t0);
  }

  startEngine() {
    if (!this.ensure() || this.engineOsc) return;
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 420;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0.0;
    this.engineOsc.connect(this.engineFilter).connect(this.engineGain).connect(this.master);
    this.engineOsc.start();
  }

  updateEngine(speedRatio, boosting) {
    if (!this.engineOsc) return;
    const t = this.ctx.currentTime;
    const freq = 55 + speedRatio * 165 + (boosting ? 38 : 0);
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.06);
    this.engineFilter.frequency.setTargetAtTime(340 + speedRatio * 900, t, 0.08);
    this.engineGain.gain.setTargetAtTime(0.028 + speedRatio * 0.05, t, 0.09);
  }

  stopEngine() {
    if (!this.engineOsc) return;
    try { this.engineOsc.stop(); } catch { /* already stopped */ }
    this.engineOsc = null;
    this.engineGain = null;
    this.engineFilter = null;
  }

  countdownBeep(final) {
    this.tone(final ? 880 : 440, final ? 0.5 : 0.18, 'square', 0.16);
  }

  pickup() {
    this.tone(784, 0.1, 'triangle', 0.22);
    this.tone(1175, 0.14, 'triangle', 0.22, null, 0.07);
  }

  dumpling() {
    this.tone(1319, 0.09, 'sine', 0.18);
    this.tone(1760, 0.12, 'sine', 0.16, null, 0.05);
  }

  rouletteTick() {
    this.tone(990, 0.05, 'square', 0.07);
  }

  itemReady() {
    this.tone(659, 0.1, 'triangle', 0.2);
    this.tone(988, 0.16, 'triangle', 0.2, null, 0.08);
  }

  boost() {
    this.noise(0.55, 0.26, 900);
    this.tone(220, 0.5, 'sawtooth', 0.1, 660);
  }

  driftSpark(tier) {
    this.noise(0.12, 0.05 + tier * 0.03, 2600 + tier * 700);
  }

  spin() {
    this.tone(900, 0.55, 'sine', 0.2, 180);
    this.noise(0.4, 0.14, 700);
  }

  bump() {
    this.noise(0.14, 0.2, 320);
    this.tone(120, 0.14, 'triangle', 0.2, 70);
  }

  shieldPop() {
    this.tone(520, 0.2, 'sine', 0.22, 1180);
    this.noise(0.18, 0.12, 1800);
  }

  rocketLaunch() {
    this.noise(0.7, 0.2, 1400);
    this.tone(330, 0.65, 'sawtooth', 0.07, 990);
  }

  lapBell(finalLap) {
    this.tone(1047, 0.22, 'triangle', 0.22);
    this.tone(1568, 0.3, 'triangle', 0.2, null, 0.12);
    if (finalLap) this.tone(2093, 0.42, 'triangle', 0.2, null, 0.24);
  }

  fanfare() {
    const notes = [523, 659, 784, 1047, 784, 1047];
    notes.forEach((freq, i) => this.tone(freq, 0.34, 'triangle', 0.24, null, i * 0.16));
    this.noise(0.9, 0.08, 3200, 0.2);
  }

  uiClick() {
    this.tone(660, 0.07, 'triangle', 0.14);
  }
}
