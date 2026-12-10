// Sistema de partículas: llamas verdes, brasas naranjas, chispas y ondas de choque.

function sprite(stops, size = 64) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const h = size / 2;
  const grad = g.createRadialGradient(h, h, 0, h, h, h);
  stops.forEach(([o, col]) => grad.addColorStop(o, col));
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

const MAX = 1800;

export class Particles {
  constructor() {
    this.list = [];
    this.waves = [];
    this.sprites = {
      flameCore: sprite([[0, 'rgba(225,255,228,0.75)'], [0.35, 'rgba(120,255,150,0.5)'], [1, 'rgba(0,0,0,0)']]),
      flame: sprite([[0, 'rgba(90,255,130,0.65)'], [0.45, 'rgba(25,200,75,0.35)'], [1, 'rgba(0,0,0,0)']]),
      flameDark: sprite([[0, 'rgba(30,150,60,0.6)'], [0.5, 'rgba(10,80,30,0.3)'], [1, 'rgba(0,0,0,0)']]),
      ember: sprite([[0, 'rgba(255,240,200,1)'], [0.3, 'rgba(255,140,50,0.9)'], [1, 'rgba(0,0,0,0)']], 32),
      mote: sprite([[0, 'rgba(220,255,225,1)'], [0.4, 'rgba(90,255,130,0.7)'], [1, 'rgba(0,0,0,0)']], 32),
    };
  }

  spawn(p) {
    if (this.list.length >= MAX) this.list.shift();
    p.life = p.maxLife;
    p.px = p.x;
    p.py = p.y;
    p.drag ??= 0;
    p.gravity ??= 0;
    p.seed = Math.random() * 100;
    this.list.push(p);
  }

  flame(x, y, size, vx, vy) {
    this.spawn({ type: 'flame', x, y, vx, vy, size, maxLife: 0.45 + Math.random() * 0.4, drag: 1.2, gravity: -size * 2 });
  }

  ember(x, y, scale) {
    this.spawn({
      type: 'ember',
      x,
      y,
      vx: (Math.random() - 0.5) * 40 * scale,
      vy: -(20 + Math.random() * 60) * scale,
      size: (3 + Math.random() * 4) * scale,
      maxLife: 1.2 + Math.random() * 1.6,
      drag: 0.4,
    });
  }

  mote(x, y, vx, vy, size, life) {
    this.spawn({ type: 'mote', x, y, vx, vy, size, maxLife: life, drag: 0.6 });
  }

  spark(x, y, speed, scale) {
    const a = Math.random() * Math.PI * 2;
    const s = speed * (0.4 + Math.random() * 0.8);
    this.spawn({
      type: 'spark',
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      size: (1.2 + Math.random() * 1.8) * scale,
      maxLife: 0.3 + Math.random() * 0.5,
      drag: 2.5,
      gravity: 300 * scale,
    });
  }

  wave(x, y, size, power) {
    this.waves.push({ x, y, size, power, t: 0, dur: 0.75 + power * 0.15, rot: Math.random() * 6 });
  }

  update(dt) {
    const L = this.list;
    for (let i = L.length - 1; i >= 0; i--) {
      const p = L[i];
      p.life -= dt;
      if (p.life <= 0) {
        L[i] = L[L.length - 1];
        L.pop();
        continue;
      }
      p.px = p.x;
      p.py = p.y;
      const d = Math.exp(-p.drag * dt);
      p.vx *= d;
      p.vy = p.vy * d + p.gravity * dt;
      if (p.type === 'ember') p.vx += Math.sin(p.seed + p.life * 4) * 30 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    for (let i = this.waves.length - 1; i >= 0; i--) {
      this.waves[i].t += dt;
      if (this.waves[i].t >= this.waves[i].dur) this.waves.splice(i, 1);
    }
  }

  draw(ctx, circle, time) {
    const S = this.sprites;
    for (const p of this.list) {
      const f = p.life / p.maxLife; // 1 → 0
      if (p.type === 'flame') {
        const age = 1 - f;
        const img = age < 0.25 ? S.flameCore : age < 0.6 ? S.flame : S.flameDark;
        const s = p.size * (0.35 + 0.65 * f);
        ctx.globalAlpha = Math.min(1, f * 1.4);
        ctx.drawImage(img, p.x - s, p.y - s, s * 2, s * 2);
      } else if (p.type === 'ember' || p.type === 'mote') {
        const s = p.size * (0.6 + 0.4 * Math.sin(p.seed + time * 9) ** 2);
        ctx.globalAlpha = Math.min(1, f * 2);
        ctx.drawImage(p.type === 'ember' ? S.ember : S.mote, p.x - s, p.y - s, s * 2, s * 2);
      } else if (p.type === 'spark') {
        ctx.globalAlpha = f;
        ctx.strokeStyle = '#d9ffe0';
        ctx.lineWidth = p.size;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.px - (p.x - p.px) * 2, p.py - (p.y - p.py) * 2);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;

    for (const w of this.waves) {
      const k = w.t / w.dur;
      const ease = 1 - (1 - k) ** 3;
      const r = w.size * (0.8 + ease * (5 + w.power * 2.5));
      const a = (1 - k) ** 1.6;
      ctx.globalAlpha = a;
      ctx.strokeStyle = '#7dffa2';
      ctx.lineWidth = w.size * 0.35 * (1 - k) + 1;
      ctx.beginPath();
      ctx.arc(w.x, w.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#f0fff3';
      ctx.lineWidth = w.size * 0.08 * (1 - k) + 0.5;
      ctx.stroke();
      ctx.globalAlpha = 1;
      if (circle) {
        circle.draw(ctx, w.x, w.y, { ux: 1, uy: 0, vx: 0, vy: 1 }, r * 0.75, time * 3, a * 0.8, { offset: w.rot });
      }
    }
  }
}
