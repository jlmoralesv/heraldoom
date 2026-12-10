// Sonido 100 % sintetizado con Web Audio: zumbido de energía, fuego, chasquidos y explosión.
export class Sfx {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.lastZap = 0;
  }

  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    this.master = ctx.createGain();
    this.master.gain.value = this.enabled ? 0.55 : 0;
    this.master.connect(ctx.destination);

    // Ruido blanco reutilizable
    const len = ctx.sampleRate * 2;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    // Zumbido arcano: dos sierras desafinadas + filtro resonante con LFO
    this.humFilter = ctx.createBiquadFilter();
    this.humFilter.type = 'lowpass';
    this.humFilter.frequency.value = 200;
    this.humFilter.Q.value = 7;
    this.humGain = ctx.createGain();
    this.humGain.gain.value = 0;
    this.humFilter.connect(this.humGain).connect(this.master);
    for (const [f, d] of [[55, 0], [82.4, 7], [110, -5]]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.detune.value = d;
      o.connect(this.humFilter);
      o.start();
    }
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 5.5;
    lfoGain.gain.value = 60;
    lfo.connect(lfoGain).connect(this.humFilter.frequency);
    lfo.start();

    // Fuego: ruido filtrado en bucle
    const fire = ctx.createBufferSource();
    fire.buffer = this.noise;
    fire.loop = true;
    const fbp = ctx.createBiquadFilter();
    fbp.type = 'bandpass';
    fbp.frequency.value = 700;
    fbp.Q.value = 0.6;
    this.fireGain = ctx.createGain();
    this.fireGain.gain.value = 0;
    fire.connect(fbp).connect(this.fireGain).connect(this.master);
    fire.start();
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  setEnabled(on) {
    this.enabled = on;
    if (this.master) this.master.gain.setTargetAtTime(on ? 0.55 : 0, this.ctx.currentTime, 0.05);
  }

  setLevels(power, fire) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.humGain.gain.setTargetAtTime(power * 0.09, t, 0.08);
    this.humFilter.frequency.setTargetAtTime(180 + power * 900, t, 0.1);
    this.fireGain.gain.setTargetAtTime(fire * 0.22, t, 0.08);
  }

  zap(intensity = 1) {
    if (!this.ctx || !this.enabled) return;
    const now = performance.now();
    if (now - this.lastZap < 70) return;
    this.lastZap = now;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1800 + Math.random() * 3200;
    bp.Q.value = 1.5;
    const g = ctx.createGain();
    const dur = 0.05 + Math.random() * 0.08;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.28 * intensity, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(bp).connect(g).connect(this.master);
    src.start(t, Math.random() * 1.5, dur + 0.02);
  }

  burst(power = 1) {
    if (!this.ctx || !this.enabled) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(5000, t);
    lp.frequency.exponentialRampToValueAtTime(150, t + 1.1);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.7 * Math.min(1, 0.5 + power * 0.3), t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
    src.connect(lp).connect(g).connect(this.master);
    src.start(t, 0, 1.3);

    const boom = ctx.createOscillator();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(110, t);
    boom.frequency.exponentialRampToValueAtTime(32, t + 0.8);
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0.8, t);
    bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    boom.connect(bg).connect(this.master);
    boom.start(t);
    boom.stop(t + 1);
  }
}
