// Sistema de sonido híbrido:
//  1) Si existe un archivo en /public/sounds/<nombre>.(mp3|ogg|wav) se usa ese audio real.
//  2) Si no existe, se usa una versión sintetizada (Web Audio) como respaldo.
// Ver public/sounds/LEEME.md para la lista de archivos esperados.

const ONE_SHOTS = ['explosion', 'rune_summon', 'orb_summon', 'fire_ignite', 'converge_summon', 'zap1', 'zap2', 'zap3'];
const LOOPS = ['rune_loop', 'orb_loop', 'fire_loop', 'converge_loop'];
const EXTS = ['wav', 'ogg', 'mp3'];

// Volumen base de cada sonido (ajústalo si un archivo suena muy fuerte o muy bajo)
const VOLUME = {
  explosion: 1.0,
  rune_summon: 0.85,
  orb_summon: 0.75,
  fire_ignite: 0.8,
  converge_summon: 0.9,
  zap: 0.35,
  rune_loop: 0.45,
  orb_loop: 0.45,
  fire_loop: 0.55,
  converge_loop: 0.55,
};

export class Sfx {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.lastZap = 0;
    this.buffers = {};
    this.loops = {};
  }

  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());

    // Cadena maestra: compresor (pegada de cine sin saturar) → salida
    this.comp = ctx.createDynamicsCompressor();
    this.comp.threshold.value = -14;
    this.comp.ratio.value = 4;
    this.comp.attack.value = 0.003;
    this.comp.release.value = 0.25;
    this.master = ctx.createGain();
    this.master.gain.value = this.enabled ? 0.9 : 0;
    this.master.connect(this.comp).connect(ctx.destination);

    // Reverb generada (sala grande) para dar espacio a todo
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this.makeImpulse(3.2, 2.4);
    this.reverbSend = ctx.createGain();
    this.reverbSend.gain.value = 0.35;
    this.reverbSend.connect(this.reverb).connect(this.master);

    const len = ctx.sampleRate * 2;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    this.buildSynthLoops();
    this.loadSamples();
  }

  makeImpulse(seconds, decay) {
    const ctx = this.ctx;
    const n = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** decay;
    }
    return buf;
  }

  /** Conecta un nodo a la salida seca y al envío de reverb. */
  out(node, wet = 0.3) {
    node.connect(this.master);
    if (wet > 0) {
      const g = this.ctx.createGain();
      g.gain.value = wet;
      node.connect(g).connect(this.reverbSend);
    }
  }

  async loadSamples() {
    const load = async (name) => {
      for (const ext of EXTS) {
        try {
          const res = await fetch(`/sounds/${name}.${ext}`);
          const type = res.headers.get('content-type') || '';
          if (!res.ok || type.includes('text/html')) continue;
          this.buffers[name] = await this.ctx.decodeAudioData(await res.arrayBuffer());
          return name;
        } catch {
          /* siguiente extensión */
        }
      }
      return null;
    };
    const found = (await Promise.all([...ONE_SHOTS, ...LOOPS].map(load))).filter(Boolean);
    if (found.length) console.info('🔊 Sonidos cargados:', found.join(', '));
    // Los loops con archivo reemplazan a su versión sintetizada
    for (const name of LOOPS) if (this.buffers[name]) this.startSampleLoop(name);
  }

  // ---------- Loops ----------
  startSampleLoop(name) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.buffers[name];
    src.loop = true;
    const g = ctx.createGain();
    g.gain.value = 0;
    src.connect(g);
    this.out(g, 0.12);
    src.start();
    this.loops[name]?.stop?.();
    this.loops[name] = {
      gain: g,
      src,
      stop: () => {
        try {
          src.stop();
        } catch {
          /* ya detenido */
        }
        src.disconnect();
        g.disconnect();
      },
      sample: true,
    };
  }

  buildSynthLoops() {
    const ctx = this.ctx;
    // Zumbido arcano (runas): coro de senos con trémolo y brillo
    const mk = (freqs, type, filterFreq, q) => {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = filterFreq;
      f.Q.value = q;
      const g = ctx.createGain();
      g.gain.value = 0;
      f.connect(g);
      this.out(g, 0.5);
      const oscs = [];
      for (const [fr, det] of freqs) {
        const o = ctx.createOscillator();
        o.type = type;
        o.frequency.value = fr;
        o.detune.value = det;
        o.connect(f);
        o.start();
        oscs.push(o);
      }
      const lfo = ctx.createOscillator();
      const lg = ctx.createGain();
      lfo.frequency.value = 4.5;
      lg.gain.value = filterFreq * 0.25;
      lfo.connect(lg).connect(f.frequency);
      lfo.start();
      oscs.push(lfo);
      return {
        gain: g,
        filter: f,
        stop: () => {
          for (const o of oscs) {
            try {
              o.stop();
            } catch {
              /* ya detenido */
            }
            o.disconnect();
          }
          lg.disconnect();
          f.disconnect();
          g.disconnect();
        },
      };
    };
    this.loops.rune_loop = mk([[110, 0], [164.8, 4], [220, -6], [329.6, 3]], 'triangle', 1400, 3);
    this.loops.orb_loop = mk([[55, 0], [82.4, 7], [110, -5]], 'sawtooth', 500, 8);
    this.loops.converge_loop = mk([[41.2, 0], [61.7, 5], [82.4, -4], [123.5, 6]], 'sawtooth', 700, 9);

    // Fuego: ruido grave con crepitar
    const fire = ctx.createBufferSource();
    fire.buffer = this.noise;
    fire.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'lowpass';
    bp.frequency.value = 900;
    const g = ctx.createGain();
    g.gain.value = 0;
    fire.connect(bp).connect(g);
    this.out(g, 0.2);
    fire.start();
    this.loops.fire_loop = {
      gain: g,
      stop: () => {
        try {
          fire.stop();
        } catch {
          /* ya detenido */
        }
        fire.disconnect();
        bp.disconnect();
        g.disconnect();
      },
    };
  }

  setLoop(name, level, rate = 1) {
    const L = this.loops[name];
    if (!L || !this.ctx) return;
    const synthTrim = L.sample ? 1 : name === 'fire_loop' ? 0.35 : 0.12;
    L.gain.gain.setTargetAtTime(level * VOLUME[name] * synthTrim, this.ctx.currentTime, 0.12);
    if (L.src && rate !== 1) L.src.playbackRate.setTargetAtTime(rate, this.ctx.currentTime, 0.08);
  }

  // ---------- Reproducción ----------
  playSample(name, volume = 1, rate = 1) {
    const buf = this.buffers[name];
    if (!buf) return false;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;
    const g = this.ctx.createGain();
    g.gain.value = volume;
    src.connect(g);
    this.out(g, 0.15);
    src.start();
    return true;
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  setEnabled(on) {
    this.enabled = on;
    if (on) this.resume();
    if (this.master) this.master.gain.setTargetAtTime(on ? 0.9 : 0, this.ctx.currentTime, 0.05);
  }

  /** Niveles 0..1 de cada poder sostenido. */
  setLevels({ rune = 0, orb = 0, fire = 0, converge = 0, fireCharge = 0 }) {
    if (!this.ctx) return;
    this.setLoop('rune_loop', rune);
    this.setLoop('orb_loop', orb);
    this.setLoop('fire_loop', fire, 0.95 + fireCharge * 0.28);
    this.setLoop('converge_loop', converge);
  }

  /** Eventos puntuales: 'rune_summon' | 'orb_summon' | 'fire_ignite' | 'converge_summon' */
  event(name) {
    if (!this.ctx || !this.enabled) return;
    if (this.playSample(name, VOLUME[name], 0.95 + Math.random() * 0.1)) return;
    if (name === 'rune_summon') this.synthSummon(1);
    else if (name === 'converge_summon') this.synthSummon(0.6);
    else if (name === 'orb_summon') this.synthWhoosh(0.5, 300, 1800);
    else if (name === 'fire_ignite') this.synthWhoosh(0.6, 200, 900);
  }

  zap(intensity = 1) {
    if (!this.ctx || !this.enabled) return;
    const now = performance.now();
    if (now - this.lastZap < 90) return;
    this.lastZap = now;
    const variants = ['zap1', 'zap2', 'zap3'].filter((z) => this.buffers[z]);
    if (variants.length) {
      const z = variants[(Math.random() * variants.length) | 0];
      this.playSample(z, VOLUME.zap * intensity, 0.85 + Math.random() * 0.35);
      return;
    }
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
    g.gain.linearRampToValueAtTime(0.22 * intensity, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(bp).connect(g);
    this.out(g, 0.15);
    src.start(t, Math.random() * 1.5, dur + 0.02);
  }

  burst(power = 1) {
    if (!this.ctx || !this.enabled) return;
    if (this.playSample('explosion', VOLUME.explosion * Math.min(1, 0.7 + power * 0.15), 1.05 - Math.min(power, 2) * 0.05)) return;
    this.synthExplosion(power);
  }

  // ---------- Respaldo sintetizado ----------
  /** Explosión en 3 capas: golpe transitorio + caída sub-grave + cola de estruendo con reverb. */
  synthExplosion(power) {
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const p = Math.min(1, 0.6 + power * 0.2);

    // 1) Golpe (crack)
    const crack = ctx.createBufferSource();
    crack.buffer = this.noise;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1200;
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.9 * p, t);
    cg.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    crack.connect(hp).connect(cg);
    this.out(cg, 0.4);
    crack.start(t, 0, 0.15);

    // 2) Sub-grave (el "pum" de cine)
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(140, t);
    sub.frequency.exponentialRampToValueAtTime(28, t + 1.2);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.0001, t);
    sg.gain.exponentialRampToValueAtTime(1.0 * p, t + 0.01);
    sg.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
    const shaper = ctx.createWaveShaper();
    const curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) {
      const x = (i / 1023) * 2 - 1;
      curve[i] = Math.tanh(x * 3);
    }
    shaper.curve = curve;
    sub.connect(shaper).connect(sg);
    this.out(sg, 0.2);
    sub.start(t);
    sub.stop(t + 1.6);

    // 3) Estruendo (rumble) largo con filtro que se cierra
    const rumble = ctx.createBufferSource();
    rumble.buffer = this.noise;
    rumble.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(3500, t);
    lp.frequency.exponentialRampToValueAtTime(90, t + 2.8);
    lp.Q.value = 1.2;
    const rg = ctx.createGain();
    rg.gain.setValueAtTime(0.0001, t);
    rg.gain.exponentialRampToValueAtTime(0.75 * p, t + 0.03);
    rg.gain.exponentialRampToValueAtTime(0.0001, t + 3);
    rumble.connect(lp).connect(rg);
    this.out(rg, 0.8);
    rumble.start(t);
    rumble.stop(t + 3.1);

    // 4) Chisporroteo de escombros eléctricos
    for (let i = 0; i < 6; i++) setTimeout(() => this.zap(0.6), 120 + Math.random() * 700);
  }

  /** Invocación de runas: barrido ascendente + campanas cristalinas que se desvanecen en la reverb. */
  synthSummon(level) {
    const ctx = this.ctx;
    const t = ctx.currentTime;
    this.synthWhoosh(0.35 * level, 250, 3500);
    const notes = [220, 329.6, 440, 659.3, 880];
    notes.forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const o2 = ctx.createOscillator();
      o2.type = 'sine';
      o2.frequency.value = f * 2.76; // parcial inarmónico = timbre de campana
      const g = ctx.createGain();
      const st = t + i * 0.06;
      g.gain.setValueAtTime(0.0001, st);
      g.gain.exponentialRampToValueAtTime(0.12 * level, st + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 1.6);
      const g2 = ctx.createGain();
      g2.gain.value = 0.3;
      o.connect(g);
      o2.connect(g2).connect(g);
      this.out(g, 0.9);
      o.start(st);
      o2.start(st);
      o.stop(st + 1.7);
      o2.stop(st + 1.7);
    });
  }

  synthWhoosh(vol, f1, f2) {
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 2;
    bp.frequency.setValueAtTime(f1, t);
    bp.frequency.exponentialRampToValueAtTime(f2, t + 0.45);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.15);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
    src.connect(bp).connect(g);
    this.out(g, 0.6);
    src.start(t, Math.random(), 0.8);
  }
}
