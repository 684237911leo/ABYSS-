const KEYS = new Set([
  'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown',
  'KeyA', 'KeyD', 'KeyW', 'KeyS', 'Space', 'KeyJ', 'KeyK',
]);

// Слева: плавающий виртуальный джойстик. Справа: кнопки A и B.
// Только Pointer Events + клавиатура: работает и в десктопе, и в мобильном WebView.
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.width = 0;
    this.keys = new Set();
    this.joy = { id: null, ox: 0, oy: 0, px: 0, py: 0, radius: 56 };
    this.buttons = [
      { id: 'a', cx: 0, cy: 0, r: 36, pointerId: null },
      { id: 'b', cx: 0, cy: 0, r: 30, pointerId: null },
    ];
    this.prevA = false;
    this.prevB = false;
    this.bind();
  }

  layout(w, h) {
    this.width = w;
    const [a, b] = this.buttons;
    a.cx = w - 64;  a.cy = h - 120;
    b.cx = w - 140; b.cy = h - 64;
  }

  pos(e) {
    const r = this.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  bind() {
    const c = this.canvas;

    c.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const { x, y } = this.pos(e);
      const btn = this.buttons.find(
        (b) => b.pointerId === null && Math.hypot(x - b.cx, y - b.cy) <= b.r * 1.4);
      if (btn) {
        btn.pointerId = e.pointerId;
      } else if (this.joy.id === null && x < this.width / 2) {
        Object.assign(this.joy, { id: e.pointerId, ox: x, oy: y, px: x, py: y });
      } else {
        return;
      }
      c.setPointerCapture(e.pointerId);
    });

    c.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.joy.id) return;
      const { x, y } = this.pos(e);
      this.joy.px = x; this.joy.py = y;
    });

    const release = (e) => {
      if (e.pointerId === this.joy.id) this.joy.id = null;
      for (const b of this.buttons) if (b.pointerId === e.pointerId) b.pointerId = null;
    };
    c.addEventListener('pointerup', release);
    c.addEventListener('pointercancel', release);
    c.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('keydown', (e) => {
      if (!KEYS.has(e.code)) return;
      this.keys.add(e.code);
      e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
  }

  // Вызывается ровно один раз за тик обновления.
  poll() {
    const k = this.keys;
    let x = (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0);
    let y = (k.has('ArrowDown') || k.has('KeyS') ? 1 : 0) - (k.has('ArrowUp') || k.has('KeyW') ? 1 : 0);

    const j = this.joy;
    if (j.id !== null) {
      x += (j.px - j.ox) / j.radius;
      y += (j.py - j.oy) / j.radius;
    }
    const len = Math.hypot(x, y);
    if (len < 0.12) { x = 0; y = 0; }
    else if (len > 1) { x /= len; y /= len; }

    const a = k.has('Space') || k.has('KeyJ') || this.buttons[0].pointerId !== null;
    const b = k.has('KeyK') || this.buttons[1].pointerId !== null;
    const out = { x, y, a, b, aPressed: a && !this.prevA, bPressed: b && !this.prevB };
    this.prevA = a; this.prevB = b;
    return out;
  }
}
