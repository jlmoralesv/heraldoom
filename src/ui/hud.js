// Interfaz: leyenda de poderes activos, FPS, estado y botones.
export class Hud {
  constructor() {
    this.powers = [...document.querySelectorAll('.power')];
    this.fpsEl = document.getElementById('fps');
    this.statusEl = document.getElementById('status');
    this.frames = 0;
    this.acc = 0;
  }

  setActive(active) {
    for (const el of this.powers) el.classList.toggle('active', active.has(el.dataset.power));
  }

  tick(dt) {
    this.frames++;
    this.acc += dt;
    if (this.acc >= 0.5) {
      this.fpsEl.textContent = `${Math.round(this.frames / this.acc)} FPS`;
      this.frames = 0;
      this.acc = 0;
    }
  }

  status(text) {
    this.statusEl.textContent = text;
  }

  /** Conecta un botón y una tecla a un interruptor. */
  toggle(id, key, initial, onChange) {
    const btn = document.getElementById(id);
    let value = initial;
    const apply = () => {
      btn.classList.toggle('off', !value);
      onChange(value);
    };
    btn.addEventListener('click', () => {
      value = !value;
      apply();
      btn.blur();
    });
    window.addEventListener('keydown', (e) => {
      if (e.key.toLowerCase() === key) {
        value = !value;
        apply();
      }
    });
    apply();
  }
}

const BONES = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20], [0, 17],
];

export function drawSkeleton(ctx, hand) {
  if (!hand.present) return;
  ctx.save();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.beginPath();
  for (const [a, b] of BONES) {
    ctx.moveTo(hand.pts[a].x, hand.pts[a].y);
    ctx.lineTo(hand.pts[b].x, hand.pts[b].y);
  }
  ctx.stroke();
  ctx.fillStyle = '#5dff8a';
  for (const p of hand.pts) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Ejes de la palma
  const { center: c, axes: A, size } = hand;
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#ff5050';
  ctx.beginPath();
  ctx.moveTo(c.x, c.y);
  ctx.lineTo(c.x + A.ux * size, c.y + A.uy * size);
  ctx.stroke();
  ctx.strokeStyle = '#50a0ff';
  ctx.beginPath();
  ctx.moveTo(c.x, c.y);
  ctx.lineTo(c.x + A.vx * size, c.y + A.vy * size);
  ctx.stroke();
  ctx.font = `${Math.max(14, size * 0.18)}px Segoe UI, sans-serif`;
  ctx.fillStyle = '#fff';
  ctx.fillText(`${hand.gesture.toUpperCase()}  ${hand.bendAvg.toFixed(0)}°`, c.x - size * 0.5, c.y + size * 1.3);
  ctx.restore();
}
