import { drawRune } from './runes.js';

const SIZE = 640; // resolución de cada capa pre-renderizada
const R = SIZE / 2;

function makeLayer(draw) {
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  const g = c.getContext('2d');
  g.translate(R, R);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  // Dos pasadas: halo ancho + núcleo brillante, para el look de energía.
  const passes = [
    { color: 'rgba(60,255,120,0.35)', width: 3.2, blur: 18 },
    { color: 'rgba(170,255,190,0.95)', width: 1.0, blur: 6 },
  ];
  for (const p of passes) {
    g.save();
    g.strokeStyle = p.color;
    g.fillStyle = p.color;
    g.shadowColor = '#3dff6e';
    g.shadowBlur = p.blur;
    draw(g, p.width);
    g.restore();
  }
  return c;
}

function ring(g, r, w) {
  g.lineWidth = w;
  g.beginPath();
  g.arc(0, 0, r * R, 0, Math.PI * 2);
  g.stroke();
}

function polygon(g, r, n, rot, w) {
  g.lineWidth = w;
  g.beginPath();
  for (let i = 0; i <= n; i++) {
    const a = rot + (i / n) * Math.PI * 2;
    const x = Math.cos(a) * r * R;
    const y = Math.sin(a) * r * R;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.stroke();
}

function runeBand(g, r, count, h, w, seed) {
  g.lineWidth = w;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    g.save();
    g.rotate(a);
    g.translate(0, -r * R);
    drawRune(g, seed + i * 7, h * R);
    g.restore();
  }
}

function ticks(g, r1, r2, count, w) {
  g.lineWidth = w;
  g.beginPath();
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    g.moveTo(c * r1 * R, s * r1 * R);
    g.lineTo(c * r2 * R, s * r2 * R);
  }
  g.stroke();
}

/**
 * Círculo arcano procedural en 4 capas que giran a distinta velocidad.
 * Se dibuja con una transformación afín para "pegarlo" al plano de la palma.
 */
export class RuneCircle {
  constructor() {
    this.layers = [
      // 0: anillo exterior con banda de runas
      {
        speed: 0.25,
        img: makeLayer((g, w) => {
          ring(g, 0.985, w * 1.6);
          ring(g, 0.94, w);
          runeBand(g, 0.865, 24, 0.085, w, 0);
          ring(g, 0.79, w);
          ticks(g, 0.94, 0.985, 72, w * 0.6);
        }),
      },
      // 1: anillo medio con marcas y nodos
      {
        speed: -0.45,
        img: makeLayer((g, w) => {
          ring(g, 0.72, w);
          ticks(g, 0.72, 0.76, 48, w * 0.8);
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2;
            g.lineWidth = w;
            g.beginPath();
            g.arc(Math.cos(a) * 0.72 * R, Math.sin(a) * 0.72 * R, 0.045 * R, 0, Math.PI * 2);
            g.stroke();
          }
          g.setLineDash([6, 8]);
          ring(g, 0.64, w * 0.8);
          g.setLineDash([]);
        }),
      },
      // 2: hexagrama
      {
        speed: 0.7,
        img: makeLayer((g, w) => {
          polygon(g, 0.6, 3, -Math.PI / 2, w * 1.2);
          polygon(g, 0.6, 3, Math.PI / 2, w * 1.2);
          ring(g, 0.6, w * 0.7);
          ring(g, 0.4, w);
        }),
      },
      // 3: núcleo con runas internas y doble cuadrado
      {
        speed: -1.1,
        img: makeLayer((g, w) => {
          runeBand(g, 0.31, 12, 0.07, w * 0.9, 3);
          polygon(g, 0.22, 4, 0, w);
          polygon(g, 0.22, 4, Math.PI / 4, w);
          ring(g, 0.1, w);
          g.beginPath();
          g.arc(0, 0, 0.025 * R, 0, Math.PI * 2);
          g.fill();
        }),
      },
    ];
    this.glow = (() => {
      const c = document.createElement('canvas');
      c.width = c.height = 256;
      const g = c.getContext('2d');
      const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
      grad.addColorStop(0, 'rgba(120,255,150,0.55)');
      grad.addColorStop(0.55, 'rgba(40,200,90,0.18)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, 256, 256);
      return c;
    })();
  }

  /**
   * @param axes {ux,uy,vx,vy} ejes del plano proyectados (unitarios en 3D)
   * @param radius radio en px
   * @param t tiempo (s) para la rotación
   * @param alpha opacidad 0..1
   * @param opts.minSquash achatamiento mínimo; opts.layers subconjunto de capas
   */
  draw(ctx, cx, cy, axes, radius, t, alpha, opts = {}) {
    if (alpha <= 0.005 || radius < 2) return;
    let { ux, uy, vx, vy } = axes;
    const minSquash = opts.minSquash ?? 0.22;
    const det = Math.abs(ux * vy - uy * vx);
    if (det < minSquash) {
      // Palma casi de canto: mezclamos hacia un círculo plano para que no desaparezca.
      const k = (minSquash - det) / minSquash;
      ux += (1 - ux) * k * 0.6;
      uy += (0 - uy) * k * 0.6;
      vx += (0 - vx) * k * 0.6;
      vy += (1 - vy) * k * 0.6;
    }
    const layers = opts.layers ?? [0, 1, 2, 3];
    const spin = opts.spin ?? 1;
    const offset = opts.offset ?? 0;

    ctx.save();
    ctx.setTransform(ux * radius, uy * radius, vx * radius, vy * radius, cx, cy);
    ctx.globalAlpha = alpha * 0.8;
    ctx.drawImage(this.glow, -1.1, -1.1, 2.2, 2.2);
    for (const i of layers) {
      const L = this.layers[i];
      ctx.save();
      ctx.rotate(offset + t * L.speed * spin);
      ctx.globalAlpha = alpha;
      ctx.drawImage(L.img, -1, -1, 2, 2);
      ctx.restore();
    }
    ctx.restore();
  }
}

export const FLAT_AXES = Object.freeze({ ux: 1, uy: 0, vx: 0, vy: 1 });
