// Senja Cup — every sound is synthesized with WebAudio; there are no audio
// files. The context is created lazily on the first user gesture so the page
// never tries to autoplay, and M (or the mute button) silences it.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    } catch {
      return false;
    }
    return true;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.5;
  }

  _tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  _noise(dur, vol = 0.2, lowpass = 1200, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t0);
  }

  click() { this._tone(660, 0.06, 'triangle', 0.12); }
  kick(power = 1) {
    this._noise(0.09, 0.22 * power, 900);
    this._tone(150, 0.1, 'sine', 0.2 * power, 70);
  }
  pass() { this._tone(520, 0.07, 'triangle', 0.14, 760); }
  bounce() { this._tone(220, 0.05, 'sine', 0.1, 140); }
  steal() { this._noise(0.07, 0.14, 1600); }
  // Three short blasts: the referee's full-time whistle.
  whistle(long = false) {
    const blasts = long ? [0, 0.28, 0.56] : [0];
    const dur = long ? 0.24 : 0.35;
    for (const d of blasts) this._tone(2350, dur, 'square', 0.07, 2100, d);
  }
  goalCheer() {
    this._noise(1.4, 0.3, 2400);
    this._tone(523, 0.5, 'triangle', 0.14, 784, 0.05);
    this._tone(659, 0.5, 'triangle', 0.14, 988, 0.15);
    this._tone(784, 0.6, 'triangle', 0.14, 1046, 0.25);
  }
  crowdOoh() { this._noise(0.5, 0.16, 900); }
}
