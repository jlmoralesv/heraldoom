import { CONFIG } from '../config.js';
import { OneEuro } from './oneEuro.js';
import { classify } from '../gestures/classify.js';

const WORLD_SMOOTH = { minCutoff: 1.2, beta: 4, dCutoff: 1.0 };

function cross(a, b) {
  return { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x };
}
function normalize(v) {
  const l = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / l, y: v.y / l, z: v.z / l };
}
const d2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * Estado de una mano: puntos suavizados en pantalla, plano 3D de la palma
 * (para proyectar el círculo con perspectiva) y gesto estable.
 */
export class Hand {
  constructor(key) {
    this.key = key;
    this.filters = Array.from({ length: 63 }, () => new OneEuro(CONFIG.smoothing));
    this.wFilters = Array.from({ length: 63 }, () => new OneEuro(WORLD_SMOOTH));
    this.pts = Array.from({ length: 21 }, () => ({ x: 0, y: 0 }));
    this.world = Array.from({ length: 21 }, () => ({ x: 0, y: 0, z: 0 }));
    this.center = { x: 0, y: 0 };
    this.size = 0;
    this.axes = { ux: 1, uy: 0, vx: 0, vy: 1 }; // ejes de la palma proyectados en pantalla
    this.present = false;
    this.lastSeen = 0;
    this.gesture = 'none';
    this.prevGesture = 'none';
    this.gestureSince = 0;
    this.candidate = 'none';
    this.candidateCount = 0;
    this.bendAvg = 0;
    this.fistCharge = 0;
    this.burstPending = 0; // > 0 cuando hay que disparar una explosión (valor = carga)
    this.fresh = true;
  }

  reset() {
    this.filters.forEach((f) => f.reset());
    this.wFilters.forEach((f) => f.reset());
    this.fresh = true;
    this.gesture = this.candidate = 'none';
    this.candidateCount = 0;
    this.fistCharge = 0;
  }

  /**
   * @param lm landmarks normalizados de MediaPipe
   * @param wl worldLandmarks en metros
   * @param toScreen función (x,y normalizados) → {x,y} en px (incluye espejo)
   */
  update(lm, wl, dt, now, toScreen) {
    if (!this.present && now - this.lastSeen > CONFIG.tracking.lostGraceMs) this.reset();
    this.present = true;
    this.lastSeen = now;
    const sdt = Math.max(dt, 1 / 120);

    for (let i = 0; i < 21; i++) {
      const x = this.filters[i * 3].filter(lm[i].x, sdt);
      const y = this.filters[i * 3 + 1].filter(lm[i].y, sdt);
      const p = toScreen(x, y);
      this.pts[i].x = p.x;
      this.pts[i].y = p.y;
      // Espejamos X también en 3D para que coincida con la imagen espejada.
      this.world[i].x = -this.wFilters[i * 3].filter(wl[i].x, sdt);
      this.world[i].y = this.wFilters[i * 3 + 1].filter(wl[i].y, sdt);
      this.world[i].z = this.wFilters[i * 3 + 2].filter(wl[i].z, sdt);
    }

    this.computePalm(sdt);
    this.computeGesture(sdt, now);
    this.fresh = false;
  }

  computePalm(dt) {
    const p = this.pts;
    // Centro de la palma: más cerca de los nudillos que de la muñeca.
    const ids = [0, 0, 5, 9, 13, 17];
    let cx = 0;
    let cy = 0;
    for (const i of ids) {
      cx += p[i].x;
      cy += p[i].y;
    }
    cx /= ids.length;
    cy /= ids.length;

    const size = Math.max(d2(p[0], p[9]), d2(p[5], p[17]) * 1.45, d2(p[0], p[17]) * 1.1);
    const k = this.fresh ? 1 : Math.min(1, dt * 18);
    this.center.x += (cx - this.center.x) * k;
    this.center.y += (cy - this.center.y) * k;
    this.size += (size - this.size) * (this.fresh ? 1 : Math.min(1, dt * 10));

    // Plano de la palma en 3D (metros): e1 = a lo ancho, e2 = de dedos a muñeca.
    const w = this.world;
    const a = { x: w[17].x - w[5].x, y: w[17].y - w[5].y, z: w[17].z - w[5].z };
    const b = { x: w[0].x - w[9].x, y: w[0].y - w[9].y, z: w[0].z - w[9].z };
    const n = normalize(cross(a, b));
    const e1 = normalize(a);
    const e2 = cross(n, e1);
    let ux = e1.x;
    let uy = e1.y;
    const vx = e2.x;
    const vy = e2.y;
    // Mantener la orientación no-espejada para que las runas siempre se lean igual.
    if (ux * vy - uy * vx < 0) {
      ux = -ux;
      uy = -uy;
    }

    const s = this.fresh ? 1 : Math.min(1, dt * 14);
    const A = this.axes;
    A.ux += (ux - A.ux) * s;
    A.uy += (uy - A.uy) * s;
    A.vx += (vx - A.vx) * s;
    A.vy += (vy - A.vy) * s;
  }

  computeGesture(dt, now) {
    const { raw, avg } = classify(this.world);
    this.bendAvg = avg;
    if (raw) {
      if (raw === this.candidate) this.candidateCount++;
      else {
        this.candidate = raw;
        this.candidateCount = 1;
      }
    }
    if (this.candidateCount >= CONFIG.gestures.stableFrames && this.candidate !== this.gesture) {
      this.prevGesture = this.gesture;
      this.gesture = this.candidate;
      this.gestureSince = now;
      if (this.prevGesture === 'fist' && this.gesture === 'open' && this.fistCharge >= CONFIG.fx.burstMinCharge) {
        this.burstPending = Math.min(this.fistCharge, 2.5);
      }
    }
    if (this.gesture === 'fist') this.fistCharge += dt;
    else this.fistCharge = 0;
  }

  /** Proyecta un punto (x,y) del plano de la palma (en px) a pantalla. */
  palmPoint(x, y) {
    const A = this.axes;
    return { x: this.center.x + A.ux * x + A.vx * y, y: this.center.y + A.uy * x + A.vy * y };
  }

  markLost() {
    this.present = false;
  }
}
