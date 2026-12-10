import { CONFIG } from '../config.js';

// Índices de MediaPipe: [MCP, PIP, DIP, TIP] para índice, medio, anular y meñique.
export const FINGERS = [
  [5, 6, 7, 8],
  [9, 10, 11, 12],
  [13, 14, 15, 16],
  [17, 18, 19, 20],
];
export const TIPS = [4, 8, 12, 16, 20];

function sub(a, b) {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}
function norm(v) {
  const l = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / l, y: v.y / l, z: v.z / l };
}
/** Ángulo de flexión en la articulación b (0° = recto). */
function bend(a, b, c) {
  const u = norm(sub(b, a));
  const v = norm(sub(c, b));
  const d = Math.max(-1, Math.min(1, u.x * v.x + u.y * v.y + u.z * v.z));
  return (Math.acos(d) * 180) / Math.PI;
}

/**
 * Clasifica la mano usando coordenadas 3D en metros (independientes de la rotación).
 * Devuelve 'open' | 'claw' | 'fist' | null (zona ambigua → se mantiene el gesto previo).
 */
export function classify(world) {
  const g = CONFIG.gestures;
  const wrist = world[0];
  const bends = FINGERS.map(([m, p, d, t]) => {
    return bend(wrist, world[m], world[p]) + bend(world[m], world[p], world[d]) + bend(world[p], world[d], world[t]);
  });
  const avg = bends.reduce((s, b) => s + b, 0) / bends.length;
  const straight = bends.filter((b) => b < g.openMax + 15).length;

  let raw = null;
  if (avg < g.openMax && straight >= 3) raw = 'open';
  else if (avg > g.fistMin) raw = 'fist';
  else if (avg > g.clawMin && avg < g.fistMin - 10) raw = 'claw';
  return { raw, avg, bends };
}
