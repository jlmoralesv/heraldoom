import { CONFIG } from '../config.js';
import { bolt } from './lightning.js';
import { drawOrb } from './orb.js';
import { TIPS } from '../gestures/classify.js';

const easeOutBack = (x) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2;
};
const d2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const rand = (a, b) => a + Math.random() * (b - a);

function approach(v, target, dt) {
  const rate = target > v ? CONFIG.fx.fadeIn : CONFIG.fx.fadeOut;
  return v + (target - v) * Math.min(1, dt * rate);
}

/**
 * Decide qué poder corresponde a cada mano según su gesto y lo dibuja.
 * Los niveles 0..1 dan transiciones suaves al aparecer y desaparecer.
 */
export class Powers {
  constructor(particles, circle, sfx) {
    this.particles = particles;
    this.circle = circle;
    this.sfx = sfx;
    this.state = new Map();
    this.converging = false;
    this.converge = 0;
    this.convPos = { x: 0, y: 0, r: 0 };
    this.flash = 0;
    this.shake = 0;
    this.active = new Set();
    this.strikes = []; // rayos grandes que duran unos fotogramas
  }

  stateFor(hand) {
    let s = this.state.get(hand.key);
    if (!s) {
      s = { circle: 0, orb: 0, fire: 0, on: {}, spin: Math.random() < 0.5 ? 1 : -1, offset: Math.random() * 6, emit: 0 };
      this.state.set(hand.key, s);
    }
    return s;
  }

  run(ctx, hands, dt, t) {
    const P = this.particles;
    const F = CONFIG.fx;
    const G = CONFIG.gestures;
    this.active.clear();

    // ---- ¿Convergencia (dos manos juntas)? ----
    const live = hands.filter((h) => h.present);
    let convTarget = 0;
    if (live.length === 2) {
      const [a, b] = live;
      const ok = ['open', 'claw'].includes(a.gesture) && ['open', 'claw'].includes(b.gesture);
      const dist = d2(a.center, b.center) / ((a.size + b.size) / 2);
      if (ok && dist < G.convergeEnter) this.converging = true;
      if (!ok || dist > G.convergeExit) this.converging = false;
      if (this.converging) {
        convTarget = 1;
        const tips = [...TIPS.map((i) => a.pts[i]), ...TIPS.map((i) => b.pts[i])];
        const tx = tips.reduce((s, p) => s + p.x, 0) / tips.length;
        const ty = tips.reduce((s, p) => s + p.y, 0) / tips.length;
        const mx = (a.center.x + b.center.x) / 2;
        const my = (a.center.y + b.center.y) / 2;
        const cx = mx * 0.6 + tx * 0.4;
        const cy = my * 0.6 + ty * 0.4;
        const r = Math.max(a.size * 0.5, Math.min(d2(a.center, b.center) * 0.3, a.size * 1.4));
        const k = this.converge < 0.05 ? 1 : Math.min(1, dt * 14);
        this.convPos.x += (cx - this.convPos.x) * k;
        this.convPos.y += (cy - this.convPos.y) * k;
        this.convPos.r += (r - this.convPos.r) * k;
        this.convHands = [a, b];
      }
    } else {
      this.converging = false;
    }
    if (convTarget && !this.convOn) this.sfx.event('converge_summon');
    this.convOn = !!convTarget;
    this.converge = approach(this.converge, convTarget, dt);

    const lv = { rune: 0, orb: 0, fire: 0, converge: this.converge, fireCharge: 0 };

    // ---- Poderes por mano ----
    for (const h of hands) {
      const s = this.stateFor(h);
      const on = h.present;
      const tc = on && h.gesture === 'open' && !this.converging;
      const to = on && h.gesture === 'claw' && !this.converging;
      const tf = on && h.gesture === 'fist';
      // Sonido de invocación en el instante en que aparece cada poder
      if (tc && !s.on.circle && !h.burstPending) this.sfx.event('rune_summon');
      if (to && !s.on.orb) this.sfx.event('orb_summon');
      if (tf && !s.on.fire) this.sfx.event('fire_ignite');
      s.on = { circle: tc, orb: to, fire: tf };
      s.circle = approach(s.circle, tc ? 1 : 0, dt);
      s.orb = approach(s.orb, to ? 1 : 0, dt);
      s.fire = approach(s.fire, tf ? 1 : 0, dt);
      const scale = h.size / 120;

      // Círculo rúnico sobre la palma
      if (s.circle > 0.01) {
        this.active.add('circle');
        lv.rune = Math.max(lv.rune, s.circle);
        const R = h.size * F.circleRadius * easeOutBack(Math.min(1, s.circle));
        this.circle.draw(ctx, h.center.x, h.center.y, h.axes, R, t, Math.min(1, s.circle * 1.3), {
          spin: s.spin,
          offset: s.offset,
          minSquash: F.circleMinSquash,
        });

        if (s.circle > 0.6) {
          // Rayos desde las yemas hacia el borde del círculo
          const A = h.axes;
          const det = A.ux * A.vy - A.uy * A.vx || 1;
          for (const ti of TIPS) {
            if (Math.random() > 0.16) continue;
            const tip = h.pts[ti];
            const dx = tip.x - h.center.x;
            const dy = tip.y - h.center.y;
            const lx = (dx * A.vy - dy * A.vx) / det;
            const ly = (-dx * A.uy + dy * A.ux) / det;
            const th = Math.atan2(ly, lx) + rand(-0.7, 0.7);
            const rim = h.palmPoint(Math.cos(th) * R * 0.97, Math.sin(th) * R * 0.97);
            bolt(ctx, tip.x, tip.y, rim.x, rim.y, { width: 1.4 * scale, alpha: s.circle, branches: 2 });
            this.sfx.zap(0.5);
          }
          // Brasas y motas que se desprenden del borde
          s.emit += dt * 26 * s.circle;
          while (s.emit > 1) {
            s.emit--;
            const th = Math.random() * Math.PI * 2;
            const p = h.palmPoint(Math.cos(th) * R, Math.sin(th) * R);
            if (Math.random() < 0.55) P.ember(p.x, p.y, scale);
            else P.mote(p.x, p.y, rand(-20, 20) * scale, rand(-50, -10) * scale, 2.5 * scale, rand(0.5, 1.1));
          }
        }
      }

      // Orbe en la mano en garra
      if (s.orb > 0.01) {
        this.active.add('orb');
        lv.orb = Math.max(lv.orb, s.orb);
        const tx = TIPS.reduce((a, i) => a + h.pts[i].x, 0) / 5;
        const ty = TIPS.reduce((a, i) => a + h.pts[i].y, 0) / 5;
        const ox = h.center.x + (tx - h.center.x) * 0.55;
        const oy = h.center.y + (ty - h.center.y) * 0.55;
        const r = h.size * F.orbRadius * easeOutBack(Math.min(1, s.orb)) * (1 + 0.06 * Math.sin(t * 9));
        drawOrb(ctx, ox, oy, r, t, Math.min(1, s.orb * 1.2), this.circle);
        if (s.orb > 0.5) {
          for (const ti of TIPS) {
            if (Math.random() > 0.22) continue;
            const tip = h.pts[ti];
            bolt(ctx, ox, oy, tip.x, tip.y, { width: 1.2 * scale, alpha: s.orb, branches: 1, jag: 0.3 });
            this.sfx.zap(0.4);
          }
          s.emit += dt * 14 * s.orb;
          while (s.emit > 1) {
            s.emit--;
            const a = Math.random() * Math.PI * 2;
            P.ember(ox + Math.cos(a) * r * 1.5, oy + Math.sin(a) * r * 1.5, scale);
          }
        }
      }

      // Fuego verde + rayos en el puño (todo crece con la carga)
      if (s.fire > 0.01) {
        this.active.add('fire');
        const charge = Math.min(h.fistCharge, 2.5);
        const c01 = charge / 2.5;
        const k = s.fire * (0.55 + c01 * 0.9);
        lv.fire = Math.max(lv.fire, Math.min(1, k));
        lv.fireCharge = Math.max(lv.fireCharge, c01);
        const KN = [5, 9, 13, 17, 6, 10, 14, 18, 3, 4, 2];

        // Resplandor que parpadea con la electricidad
        const flicker = 0.7 + Math.random() * 0.6;
        const gr = h.size * (1.6 + c01 * 0.9) * k + 1;
        const glow = ctx.createRadialGradient(h.center.x, h.center.y, 0, h.center.x, h.center.y, gr);
        glow.addColorStop(0, `rgba(110,255,150,${0.28 * s.fire * flicker})`);
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(h.center.x, h.center.y, gr, 0, Math.PI * 2);
        ctx.fill();

        // Llamas
        let n = dt * (70 + 60 * c01) * s.fire;
        while (n > 0) {
          if (n < 1 && Math.random() > n) break;
          n--;
          const src = h.pts[KN[(Math.random() * 9) | 0]];
          const j = h.size * 0.18;
          P.flame(
            src.x + rand(-j, j),
            src.y + rand(-j, j),
            h.size * rand(0.16, 0.32) * (0.8 + charge * 0.2),
            rand(-25, 25) * scale,
            -h.size * rand(1.5, 3.2) * (1 + c01 * 0.4),
          );
        }

        // 1) Piel eléctrica: arcos cortos que saltan entre nudillos y dedos
        const skin = Math.round((1 + Math.random() * (2 + c01 * 4)) * s.fire);
        for (let i = 0; i < skin; i++) {
          const a = h.pts[KN[(Math.random() * KN.length) | 0]];
          const b = h.pts[KN[(Math.random() * KN.length) | 0]];
          if (a === b || d2(a, b) > h.size * 1.1) continue;
          bolt(ctx, a.x, a.y, b.x, b.y, { width: 0.8 * scale, alpha: 0.85 * s.fire, jag: 0.4, branches: 0 });
        }

        // 2) Tentáculos: rayos que brotan del puño (sobre todo hacia arriba, como las llamas)
        s.arcs ??= [];
        const want = Math.round((3 + c01 * 5) * s.fire);
        const newArc = () => {
          const up = Math.random() < 0.88;
          return {
            src: KN[(Math.random() * KN.length) | 0],
            ang: up ? -Math.PI / 2 + rand(-1.2, 1.2) : rand(-Math.PI, 0.3),
            len: h.size * rand(0.7, 1.3) * (1 + c01 * 0.8),
            curl: rand(-0.5, 0.5),
            life: rand(0.06, 0.2),
            fresh: true,
          };
        };
        while (s.arcs.length < want) s.arcs.push(newArc());
        if (s.arcs.length > want) s.arcs.length = want;
        for (let i = 0; i < s.arcs.length; i++) {
          let A = s.arcs[i];
          A.life -= dt;
          if (A.life <= 0) A = s.arcs[i] = newArc();
          const o = h.pts[A.src];
          const ang = A.ang + A.curl * Math.sin(t * 12 + i);
          const ex = o.x + Math.cos(ang) * A.len;
          const ey = o.y + Math.sin(ang) * A.len;
          bolt(ctx, o.x, o.y, ex, ey, { width: (0.9 + c01 * 0.9) * scale, alpha: s.fire, jag: 0.3, branches: 2 });
          if (A.fresh) {
            A.fresh = false;
            for (let j = 0; j < 3; j++) P.spark(ex, ey, h.size * 2.5, scale * 0.8);
            this.sfx.zap(0.35 + c01 * 0.3);
          }
        }

        // 3) Descargas mayores cuando el puño está muy cargado
        if (charge > 1.1 && Math.random() < dt * (1.5 + c01 * 4)) {
          const ang = -Math.PI / 2 + rand(-1.2, 1.2);
          this.strikes.push({ hand: h, ang, len: h.size * rand(2.4, 3.8), width: 2.2 * scale, life: 0.14, scale });
          this.flash = Math.max(this.flash, 0.1);
          this.sfx.zap(0.9);
        }
      } else if (s.arcs) {
        s.arcs.length = 0;
      }

      // Explosión al abrir un puño cargado
      if (h.burstPending > 0) {
        const c = h.burstPending;
        h.burstPending = 0;
        P.wave(h.center.x, h.center.y, h.size, c);
        for (let i = 0; i < 60 + c * 60; i++) P.spark(h.center.x, h.center.y, h.size * (6 + c * 3), scale);
        for (let i = 0; i < 30; i++) P.ember(h.center.x + rand(-1, 1) * h.size, h.center.y + rand(-1, 1) * h.size, scale * 1.4);
        this.flash = Math.min(1, 0.35 + c * 0.3);
        this.shake = h.size * 0.08 * (1 + c);
        for (let i = 0; i < 10 + c * 5; i++) {
          const ang = (i / (10 + c * 5)) * Math.PI * 2 + rand(-0.2, 0.2);
          this.strikes.push({ x: h.center.x, y: h.center.y, ang, len: h.size * rand(2.5, 4.5) * (1 + c * 0.3), width: 2.4 * scale, life: rand(0.12, 0.28), scale });
        }
        this.sfx.burst(c);
      }
    }

    // ---- Orbe de convergencia ----
    if (this.converge > 0.01) {
      this.active.add('converge');
      const { x, y, r } = this.convPos;
      const lvl = Math.min(1, this.converge * 1.2);
      const scale = r / 90;
      const rr = r * easeOutBack(Math.min(1, this.converge)) * (1 + 0.05 * Math.sin(t * 11));
      drawOrb(ctx, x, y, rr, t * 1.4, lvl, this.circle);
      if (this.convHands && this.converge > 0.4) {
        for (const h of this.convHands) {
          for (const ti of TIPS) {
            if (Math.random() > 0.35) continue;
            const tip = h.pts[ti];
            bolt(ctx, x, y, tip.x, tip.y, { width: 1.6 * scale, alpha: lvl, branches: 2, jag: 0.25 });
            this.sfx.zap(0.7);
          }
        }
        // Partículas que son absorbidas hacia el orbe
        for (let i = 0; i < 3; i++) {
          const a = Math.random() * Math.PI * 2;
          const d = rr * rand(2.2, 3.4);
          const life = rand(0.35, 0.6);
          this.particles.mote(x + Math.cos(a) * d, y + Math.sin(a) * d, (-Math.cos(a) * d) / life, (-Math.sin(a) * d) / life, 3 * scale, life);
        }
      }
    }

    // ---- Rayos grandes (descargas y explosiones) ----
    for (let i = this.strikes.length - 1; i >= 0; i--) {
      const S = this.strikes[i];
      S.life -= dt;
      if (S.life <= 0) {
        this.strikes.splice(i, 1);
        continue;
      }
      const ox = S.hand ? S.hand.center.x : S.x;
      const oy = S.hand ? S.hand.center.y : S.y;
      const ex = ox + Math.cos(S.ang) * S.len;
      const ey = oy + Math.sin(S.ang) * S.len;
      bolt(ctx, ox, oy, ex, ey, { width: S.width, alpha: Math.min(1, S.life * 10), jag: 0.25, branches: 4 });
      if (!S.sparked) {
        S.sparked = true;
        for (let j = 0; j < 6; j++) P.spark(ex, ey, S.len * 1.5, S.scale);
      }
    }

    // ---- Partículas globales ----
    P.update(dt);
    P.draw(ctx, this.circle, t);
    if (P.waves.length) this.active.add('burst');

    this.flash = Math.max(0, this.flash - dt * 2.2);
    this.shake = Math.max(0, this.shake - dt * this.shake * 6 - dt * 2);
    this.sfx.setLevels(lv);

    // Limpieza de estados de manos que ya no existen
    for (const [key, s] of this.state) {
      if (!hands.some((h) => h.key === key) && s.circle < 0.01 && s.orb < 0.01 && s.fire < 0.01) this.state.delete(key);
    }
    return this.active;
  }
}
