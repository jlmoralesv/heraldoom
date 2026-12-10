import { bolt } from './lightning.js';
import { FLAT_AXES } from './runeCircle.js';

/** Esfera de energía verde con anillos orbitales, crepitar interno y anillo rúnico. */
export function drawOrb(ctx, x, y, r, t, alpha, circle, { ring = true } = {}) {
  if (alpha <= 0.01 || r < 1) return;

  // Halo exterior
  const halo = ctx.createRadialGradient(x, y, r * 0.3, x, y, r * 3);
  halo.addColorStop(0, `rgba(80,255,130,${0.45 * alpha})`);
  halo.addColorStop(0.4, `rgba(30,180,80,${0.18 * alpha})`);
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y, r * 3, 0, Math.PI * 2);
  ctx.fill();

  if (ring && circle) {
    circle.draw(ctx, x, y, FLAT_AXES, r * 2.1, t * 1.3, alpha * 0.75, { layers: [0, 2] });
  }

  // Núcleo
  const core = ctx.createRadialGradient(x, y, 0, x, y, r);
  core.addColorStop(0, `rgba(255,255,255,${alpha})`);
  core.addColorStop(0.25, `rgba(210,255,220,${alpha})`);
  core.addColorStop(0.6, `rgba(70,255,120,${0.85 * alpha})`);
  core.addColorStop(1, 'rgba(20,160,60,0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();

  // Anillos orbitales (elipses que giran → sensación de esfera 3D)
  ctx.lineWidth = Math.max(1, r * 0.05);
  ctx.strokeStyle = '#b8ffc8';
  for (let i = 0; i < 4; i++) {
    const rot = t * (0.8 + i * 0.35) * (i % 2 ? -1 : 1) + i * 1.3;
    const squash = Math.abs(Math.sin(t * (0.6 + i * 0.2) + i));
    ctx.globalAlpha = alpha * 0.6;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.05, r * 1.05 * (0.15 + squash * 0.6), rot, 0, Math.PI * 1.4);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Crepitar interno
  for (let i = 0; i < 2; i++) {
    const a = Math.random() * Math.PI * 2;
    bolt(ctx, x, y, x + Math.cos(a) * r * 0.95, y + Math.sin(a) * r * 0.95, {
      width: Math.max(1, r * 0.03),
      alpha: alpha * 0.8,
      branches: 1,
    });
  }
}
