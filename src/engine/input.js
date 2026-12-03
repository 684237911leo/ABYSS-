// Единый ввод: клавиатура (WASD / стрелки, J — удар, K / Space — прыжок) и экранные контролы (джойстик + A/B).
// Игровая логика получает только нормализованный снимок { x, y, attack, jump, attackPressed, jumpPressed, a, b, aPressed, bPressed }.

const STICK_RADIUS = 56;
const BTN_RADIUS = 34;

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.prevAttack = false;
    this.prevJump = false;
    this.debugEdge = false; // нажатие отладочной кнопки «КОЛ» с прошлого чтения

    // Состояние касаний: id -> { kind: 'stick' | 'btnA' | 'btnB', startX, startY, curX, curY }
    this.pointers = new Map();

    this._onKeyDown = (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      this.keys.add(e.code);
    };
    this._onKeyUp = (e) => this.keys.delete(e.code);
    this._onPointerDown = (e) => this._pointerDown(e);
    this._onPointerMove = (e) => this._pointerMove(e);
    this._onPointerUp = (e) => this.pointers.delete(e.pointerId);

    window.addEventListener('keydown', this._onKeyDown, { passive: false });
    window.addEventListener('keyup', this._onKeyUp);
    canvas.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointermove', this._onPointerMove);
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('pointercancel', this._onPointerUp);
  }

  _layout() {
    const rect = this.canvas.getBoundingClientRect();
    const w = rect.width || window.innerWidth;
    const h = rect.height || window.innerHeight;
    return {
      rect,
      stick: { x: 96, y: h - 96, r: STICK_RADIUS },
      btnA: { x: w - 76, y: h - 84, r: BTN_RADIUS },
      btnB: { x: w - 156, y: h - 124, r: BTN_RADIUS },
      dbg: { x: w - 110, y: 44, r: 20 },
    };
  }

  _local(e, rect) {
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  _pointerDown(e) {
    const L = this._layout();
    const p = this._local(e, L.rect);
    const hit = (c, mult = 1.35) => Math.hypot(p.x - c.x, p.y - c.y) <= c.r * mult;

    if (hit(L.dbg, 1.6)) this.debugEdge = true;
    else if (hit(L.btnA)) this.pointers.set(e.pointerId, { kind: 'btnA' });
    else if (hit(L.btnB)) this.pointers.set(e.pointerId, { kind: 'btnB' });
    else if (p.x < L.rect.width * 0.5) {
      this.pointers.set(e.pointerId, { kind: 'stick', startX: p.x, startY: p.y, curX: p.x, curY: p.y });
    }
  }

  _pointerMove(e) {
    const entry = this.pointers.get(e.pointerId);
    if (!entry || entry.kind !== 'stick') return;
    const p = this._local(e, this.canvas.getBoundingClientRect());
    entry.curX = p.x;
    entry.curY = p.y;
  }

  read() {
    const k = this.keys;
    let x = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
    let y = (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) - (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0);
    // Кнопка A и клавиша J — удар; кнопка B, клавиши K и Space — прыжок.
    let attack = k.has('KeyJ');
    let jump = k.has('KeyK') || k.has('Space');

    for (const p of this.pointers.values()) {
      if (p.kind === 'btnA') attack = true;
      else if (p.kind === 'btnB') jump = true;
      else if (p.kind === 'stick') {
        const dx = p.curX - p.startX;
        const dy = p.curY - p.startY;
        const len = Math.hypot(dx, dy);
        if (len > 8) {
          const clamped = Math.min(len, STICK_RADIUS) / STICK_RADIUS;
          x += (dx / len) * clamped;
          y += (dy / len) * clamped;
        }
      }
    }

    const mag = Math.hypot(x, y);
    if (mag > 1) { x /= mag; y /= mag; }

    const debugPressed = this.debugEdge;
    this.debugEdge = false;
    const attackPressed = attack && !this.prevAttack;
    const jumpPressed = jump && !this.prevJump;
    this.prevAttack = attack;
    this.prevJump = jump;

    return {
      x,
      y,
      attack,
      jump,
      attackPressed,
      jumpPressed,
      // Совместимость со старыми именами флагов.
      a: attack,
      b: jump,
      aPressed: attackPressed,
      bPressed: jumpPressed,
      debugPressed,
    };
  }

  // Отрисовка полупрозрачных сенсорных кнопок поверх мира.
  renderOverlay(r) {
    const L = this._layout();
    let stick = null;
    let aDown = false;
    let bDown = false;
    for (const p of this.pointers.values()) {
      if (p.kind === 'stick') stick = p;
      if (p.kind === 'btnA') aDown = true;
      if (p.kind === 'btnB') bDown = true;
    }

    const base = stick ? { x: stick.startX, y: stick.startY } : L.stick;
    r.circle(base.x, base.y, STICK_RADIUS, 'rgba(255,255,255,0.12)', 'rgba(255,255,255,0.28)');
    if (stick) {
      const dx = stick.curX - stick.startX;
      const dy = stick.curY - stick.startY;
      const len = Math.hypot(dx, dy);
      const k = len > STICK_RADIUS ? STICK_RADIUS / len : 1;
      r.circle(base.x + dx * k, base.y + dy * k, 22, 'rgba(255,255,255,0.35)');
    }

    r.circle(L.btnA.x, L.btnA.y, L.btnA.r, aDown ? 'rgba(100,200,255,0.45)' : 'rgba(255,255,255,0.14)', 'rgba(255,255,255,0.3)');
    r.text('A', L.btnA.x, L.btnA.y + 5, { size: 16, align: 'center', color: 'rgba(255,255,255,0.75)' });

    r.circle(L.btnB.x, L.btnB.y, L.btnB.r, bDown ? 'rgba(100,200,255,0.45)' : 'rgba(255,255,255,0.14)', 'rgba(255,255,255,0.3)');
    r.text('B', L.btnB.x, L.btnB.y + 5, { size: 16, align: 'center', color: 'rgba(255,255,255,0.75)' });

    r.circle(L.dbg.x, L.dbg.y, L.dbg.r, 'rgba(255,255,255,0.10)', 'rgba(255,255,255,0.25)');
    r.text('КОЛ', L.dbg.x, L.dbg.y, { size: 10, align: 'center', color: 'rgba(255,255,255,0.7)' });
  }
}
