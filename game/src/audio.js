// All sound is synthesized: engine note follows revs, skid is filtered
// noise, countdown/lap/finish are short jingles, plus a driving bass pulse.

export class RaceAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.beatTimer = 0;
    this.beatStep = 0;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    // Engine: two detuned saws through a lowpass, pitch set per frame.
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 700;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineA = this.ctx.createOscillator();
    this.engineA.type = 'sawtooth';
    this.engineB = this.ctx.createOscillator();
    this.engineB.type = 'square';
    this.engineA.connect(this.engineFilter);
    this.engineB.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.master);
    this.engineA.start();
    this.engineB.start();
    // Skid: looped noise buffer through a bandpass.
    const len = this.ctx.sampleRate;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buffer;
    this.skidSource = this.ctx.createBufferSource();
    this.skidSource.buffer = buffer;
    this.skidSource.loop = true;
    this.skidFilter = this.ctx.createBiquadFilter();
    this.skidFilter.type = 'bandpass';
    this.skidFilter.frequency.value = 900;
    this.skidGain = this.ctx.createGain();
    this.skidGain.gain.value = 0;
    this.skidSource.connect(this.skidFilter);
    this.skidFilter.connect(this.skidGain);
    this.skidGain.connect(this.master);
    this.skidSource.start();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  setEngine(rpm01, throttle, racing) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const freq = 55 + rpm01 * 265;
    this.engineA.frequency.setTargetAtTime(freq, t, 0.03);
    this.engineB.frequency.setTargetAtTime(freq * 0.5 + 2, t, 0.03);
    this.engineFilter.frequency.setTargetAtTime(500 + rpm01 * 2200, t, 0.05);
    this.engineGain.gain.setTargetAtTime(racing ? 0.05 + throttle * 0.075 : 0.018, t, 0.08);
  }

  setSkid(amount) {
    if (!this.ctx) return;
    this.skidGain.gain.setTargetAtTime(Math.min(0.16, amount * 0.16), this.ctx.currentTime, 0.04);
  }

  blip(freq, dur, type = 'sine', gain = 0.22, when = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  countdownBeep(final) {
    this.blip(final ? 880 : 440, final ? 0.55 : 0.22, 'square', 0.16);
  }

  lapJingle(finalLap) {
    const notes = finalLap ? [523, 659, 784, 1047] : [659, 784, 1047];
    notes.forEach((f, i) => this.blip(f, 0.28, 'triangle', 0.2, i * 0.11));
  }

  finishFanfare() {
    [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => this.blip(f, 0.42, 'triangle', 0.22, i * 0.16));
  }

  nearMissWhoosh() {
    this.blip(1180, 0.16, 'sine', 0.14);
    this.blip(1560, 0.2, 'sine', 0.1, 0.05);
  }

  crashThud() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(t);
    src.stop(t + 0.3);
  }

  boostIgnite() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, t);
    osc.frequency.exponentialRampToValueAtTime(990, t + 0.32);
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.4);
  }

  // Driving bass pulse while racing; called every frame with dt.
  updateMusic(dt, racing) {
    if (!this.ctx || this.muted || !racing) return;
    this.beatTimer -= dt;
    if (this.beatTimer > 0) return;
    this.beatTimer = 0.21;
    const bassLine = [55, 55, 65.4, 55, 82.4, 55, 73.4, 98];
    this.blip(bassLine[this.beatStep % bassLine.length], 0.19, 'triangle', 0.16);
    if (this.beatStep % 4 === 2) this.blip(440, 0.07, 'square', 0.035);
    this.beatStep++;
  }
}
