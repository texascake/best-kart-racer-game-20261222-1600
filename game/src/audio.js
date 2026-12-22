// Procedural WebAudio: engine hum, countdown bleeps, item/drift/finish cues.
// No audio files. Starts on first user gesture; M toggles mute.

export class GameAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);
    // Two detuned saws through a lowpass = little kart engine.
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 55;
    const sub = this.ctx.createOscillator();
    sub.type = 'square';
    sub.frequency.value = 28;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 620;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(filter);
    sub.connect(filter);
    filter.connect(this.engineGain);
    this.engineGain.connect(this.master);
    this.engineOsc.start();
    sub.start();
    this.engineSub = sub;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  setEngine(speedFraction, racing) {
    if (!this.ctx || !this.engineOsc) return;
    const t = this.ctx.currentTime;
    const freq = 52 + speedFraction * 165;
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.06);
    this.engineSub.frequency.setTargetAtTime(freq / 2, t, 0.06);
    this.engineGain.gain.setTargetAtTime(racing ? 0.055 + speedFraction * 0.05 : 0, t, 0.09);
  }

  blip(freq, seconds, type = 'sine', gain = 0.16, slideTo = null) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + seconds);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    osc.connect(g); g.connect(this.master);
    osc.start(t); osc.stop(t + seconds + 0.02);
  }

  countdown(final) {
    this.blip(final ? 880 : 440, final ? 0.45 : 0.18, 'square', 0.14);
  }
  pickup() { this.blip(660, 0.12, 'sine', 0.18, 990); }
  useItem() { this.blip(520, 0.2, 'triangle', 0.18, 1040); }
  driftBoost(tier) { this.blip(300 + tier * 160, 0.32, 'sawtooth', 0.10, 900 + tier * 300); }
  bump() { this.blip(120, 0.16, 'square', 0.16, 70); }
  lap(finalLap) {
    this.blip(587, 0.14, 'triangle', 0.16);
    setTimeout(() => this.blip(finalLap ? 880 : 740, 0.2, 'triangle', 0.16), 130);
  }
  finish(won) {
    const notes = won ? [523, 659, 784, 1047] : [392, 440, 523];
    notes.forEach((n, i) => setTimeout(() => this.blip(n, 0.34, 'triangle', 0.18), i * 150));
  }
}
