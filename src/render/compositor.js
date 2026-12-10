// Composición final: video espejado + atmósfera + capa de efectos con bloom.
export class Compositor {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.fx = document.createElement('canvas');
    this.fxCtx = this.fx.getContext('2d');
    this.bloom = document.createElement('canvas');
    this.bloomCtx = this.bloom.getContext('2d');
    this.supportsFilter = typeof this.bloomCtx.filter === 'string';
    this.rect = { x: 0, y: 0, w: 1, h: 1 };
    this.tint = true;
    this.bloomOn = true;
  }

  resize(videoW, videoH) {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.round(window.innerWidth * dpr);
    const h = Math.round(window.innerHeight * dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = this.fx.width = w;
      this.canvas.height = this.fx.height = h;
      this.bloom.width = Math.max(1, Math.round(w / 2));
      this.bloom.height = Math.max(1, Math.round(h / 2));
    }
    // Ajuste "cover": el video llena la pantalla sin deformarse.
    const s = Math.max(w / videoW, h / videoH);
    const vw = videoW * s;
    const vh = videoH * s;
    this.rect = { x: (w - vw) / 2, y: (h - vh) / 2, w: vw, h: vh };
  }

  /** Coordenadas normalizadas de MediaPipe → píxeles del canvas (con espejo). */
  toScreen = (nx, ny) => ({ x: this.rect.x + (1 - nx) * this.rect.w, y: this.rect.y + ny * this.rect.h });

  drawVideo(video, shake = 0) {
    const { ctx, canvas, rect } = this;
    const sx = shake ? (Math.random() * 2 - 1) * shake : 0;
    const sy = shake ? (Math.random() * 2 - 1) * shake : 0;
    this.shakeOffset = { x: sx, y: sy };
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.translate(canvas.width + sx, sy);
    ctx.scale(-1, 1);
    ctx.drawImage(video, rect.x, rect.y, rect.w, rect.h);
    ctx.restore();

    if (this.tint) {
      ctx.fillStyle = 'rgba(2, 16, 8, 0.45)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const g = ctx.createRadialGradient(
        canvas.width / 2,
        canvas.height / 2,
        Math.min(canvas.width, canvas.height) * 0.3,
        canvas.width / 2,
        canvas.height / 2,
        Math.max(canvas.width, canvas.height) * 0.75,
      );
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(0,0,0,0.7)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  }

  beginFx() {
    const c = this.fxCtx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;
    c.clearRect(0, 0, this.fx.width, this.fx.height);
    c.globalCompositeOperation = 'lighter';
    return c;
  }

  composite(flash = 0) {
    const { ctx, canvas, fx, bloom, bloomCtx } = this;
    const o = this.shakeOffset || { x: 0, y: 0 };
    ctx.globalCompositeOperation = 'lighter';

    if (this.bloomOn) {
      bloomCtx.globalCompositeOperation = 'source-over';
      bloomCtx.clearRect(0, 0, bloom.width, bloom.height);
      if (this.supportsFilter) {
        bloomCtx.filter = 'blur(10px)';
        bloomCtx.drawImage(fx, 0, 0, bloom.width, bloom.height);
        bloomCtx.filter = 'none';
      } else {
        bloomCtx.drawImage(fx, 0, 0, bloom.width / 4, bloom.height / 4);
        bloomCtx.drawImage(bloom, 0, 0, bloom.width / 4, bloom.height / 4, 0, 0, bloom.width, bloom.height);
      }
      ctx.globalAlpha = 0.95;
      ctx.drawImage(bloom, o.x, o.y, canvas.width, canvas.height);
      ctx.globalAlpha = 1;
    }
    ctx.drawImage(fx, o.x, o.y);

    if (flash > 0.01) {
      ctx.fillStyle = `rgba(90, 255, 140, ${flash * 0.35})`;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.globalCompositeOperation = 'source-over';
  }
}
