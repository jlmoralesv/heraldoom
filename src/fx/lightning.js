// Rayos por desplazamiento de punto medio, dibujados en 3 pasadas (halo, cuerpo, núcleo).

export function boltPoints(x1, y1, x2, y2, displace, minSeg = 5) {
  let pts = [x1, y1, x2, y2];
  let off = displace;
  let guard = 0;
  while (off > minSeg && guard++ < 7) {
    const next = [pts[0], pts[1]];
    for (let i = 0; i < pts.length - 2; i += 2) {
      const ax = pts[i];
      const ay = pts[i + 1];
      const bx = pts[i + 2];
      const by = pts[i + 3];
      const dx = bx - ax;
      const dy = by - ay;
      const len = Math.hypot(dx, dy) || 1;
      const r = (Math.random() * 2 - 1) * off;
      next.push((ax + bx) / 2 + (-dy / len) * r, (ay + by) / 2 + (dx / len) * r, bx, by);
    }
    pts = next;
    off /= 2;
  }
  return pts;
}

function strokePts(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.stroke();
}

export function drawBoltPts(ctx, pts, width, alpha) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalAlpha = alpha * 0.3;
  ctx.strokeStyle = '#2cff6a';
  ctx.lineWidth = width * 4.5;
  strokePts(ctx, pts);
  ctx.globalAlpha = alpha * 0.75;
  ctx.strokeStyle = '#6dff98';
  ctx.lineWidth = width * 1.8;
  strokePts(ctx, pts);
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = '#effff2';
  ctx.lineWidth = Math.max(1, width * 0.6);
  strokePts(ctx, pts);
  ctx.globalAlpha = 1;
}

/** Rayo completo con ramificaciones. Devuelve el punto final por si se quieren chispas. */
export function bolt(ctx, x1, y1, x2, y2, { width = 2, alpha = 1, jag = 0.22, branches = 2 } = {}) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 4) return;
  const pts = boltPoints(x1, y1, x2, y2, len * jag, Math.max(3, len / 40));
  drawBoltPts(ctx, pts, width, alpha);

  for (let b = 0; b < branches; b++) {
    if (Math.random() > 0.55) continue;
    const n = pts.length / 2;
    const i = 1 + Math.floor(Math.random() * (n - 2));
    const sx = pts[i * 2];
    const sy = pts[i * 2 + 1];
    const ang = Math.atan2(y2 - y1, x2 - x1) + (Math.random() * 2 - 1) * 1.1;
    const bl = len * (0.15 + Math.random() * 0.3);
    const bp = boltPoints(sx, sy, sx + Math.cos(ang) * bl, sy + Math.sin(ang) * bl, bl * 0.3, Math.max(3, bl / 20));
    drawBoltPts(ctx, bp, width * 0.5, alpha * 0.7);
  }
}
