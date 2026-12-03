export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = 0;   // логические (CSS) пиксели
    this.height = 0;
    this.dpr = 1;
    this.onResize = null;
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 100));
  }

  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 3);
    this.width = this.canvas.clientWidth;
    this.height = this.canvas.clientHeight;
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.onResize?.(this.width, this.height);
  }

  beginFrame() {
    const { ctx } = this;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = '#0b0d12';
    ctx.fillRect(0, 0, this.width, this.height);
  }

  beginWorld(cam) {
    this.ctx.save();
    this.ctx.translate(-Math.round(cam.x), -Math.round(cam.y));
  }
  endWorld() { this.ctx.restore(); }

  rect(x, y, w, h, color) {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(x, y, w, h);
  }

  // Рисует картинку; flip — зеркально по горизонтали. Пиксель-арт без сглаживания.
  image(img, x, y, w, h, flip = false) {
    if (!img || img.complete === false || img.naturalWidth === 0) return false;
    const { ctx } = this;
    ctx.imageSmoothingEnabled = false;
    if (flip) {
      ctx.save();
      ctx.translate(x + w, y);
      ctx.scale(-1, 1);
      ctx.drawImage(img, 0, 0, w, h);
      ctx.restore();
    } else {
      ctx.drawImage(img, x, y, w, h);
    }
    return true;
  }

  strokeRect(x, y, w, h, color, lw = 1) {
    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = lw;
    this.ctx.strokeRect(x, y, w, h);
  }

  line(x1, y1, x2, y2, color, lw = 1) {
    const { ctx } = this;
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }

  circle(x, y, r, { fill, stroke, lw = 2 } = {}) {
    const { ctx } = this;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
  }

  text(str, x, y, { size = 16, color = '#fff', align = 'left' } = {}) {
    const { ctx } = this;
    ctx.font = `${size}px sans-serif`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  drawControls(input) {
    // Джойстик плавающий: появляется там, где коснулись левой половины экрана.
    // Без касания не рисуется вовсе, чтобы не показывать место, где его не будет.
    const j = input.joy;
    if (j.id !== null) {
      const dx = j.px - j.ox, dy = j.py - j.oy;
      const len = Math.hypot(dx, dy) || 1;
      const k = Math.min(1, len / j.radius);
      this.circle(j.ox, j.oy, j.radius, { stroke: 'rgba(255,255,255,0.4)' });
      this.circle(j.ox + (dx / len) * j.radius * k, j.oy + (dy / len) * j.radius * k, 24,
                  { fill: 'rgba(255,255,255,0.35)' });
    }
    for (const b of input.buttons) {
      const down = b.pointerId !== null;
      this.circle(b.cx, b.cy, b.r, {
        fill: down ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.12)',
        stroke: 'rgba(255,255,255,0.4)',
      });
      this.text(b.id.toUpperCase(), b.cx, b.cy, { size: 18, align: 'center', color: 'rgba(255,255,255,0.8)' });
    }
  }
}
