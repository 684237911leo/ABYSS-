import { describe, it, expect } from 'vitest';
import data from '../src/content/test.json';
import { createBody, stepBody } from '../src/game/movement.js';

const DT = 1 / 60;
const def = data.entities.find((e) => e.role === 'player');
const P = { speed: def.speed, ...def.movement };
const IDLE = { x: 0, aPressed: false };
const PRESS = { x: 0, aPressed: true };
const WORLD = { width: 1600, height: 1000 };

const bodyAt = (x, y) => createBody({ x, y, w: def.size.w, h: def.size.h });
const run = (b, n, input, solids = [], world = WORLD, p = P) => {
  for (let i = 0; i < n; i++) stepBody(b, input, p, solids, world, DT);
  return b;
};
const onFloor = () => run(bodyAt(100, WORLD.height - def.size.h), 5, IDLE);

describe('физика платформера', () => {
  it('на земле стоит неподвижно с нулевой вертикальной скоростью', () => {
    const b = onFloor();
    expect(b.grounded).toBe(true);
    expect(b.vy).toBe(0);
    expect(b.y).toBe(WORLD.height - def.size.h);
  });

  it.each([
    ['значения из контента', P],
    ['сильная гравитация', { ...P, gravity: 3200, jumpSpeed: 800 }],
    ['слабая гравитация', { ...P, gravity: 1200, jumpSpeed: 500 }],
  ])('прыжок достигает h = v²/(2g) с допуском 10%%: %s', (_, p) => {
    const b = run(bodyAt(100, WORLD.height - def.size.h), 5, IDLE, [], WORLD, p);
    const startY = b.y;
    let minY = b.y;
    stepBody(b, PRESS, p, [], WORLD, DT);
    for (let i = 0; i < 200 && !(b.grounded && i > 0); i++) {
      stepBody(b, IDLE, p, [], WORLD, DT);
      minY = Math.min(minY, b.y);
    }
    const expected = (p.jumpSpeed ** 2) / (2 * p.gravity);
    const actual = startY - minY;
    expect(Math.abs(actual - expected) / expected).toBeLessThanOrEqual(0.1);
  });

  it('скорость падения ограничена maxFallSpeed', () => {
    const b = bodyAt(100, 0);
    run(b, 120, IDLE);
    expect(b.vy).toBeLessThanOrEqual(P.maxFallSpeed);
  });

  it('не проваливается сквозь тонкую платформу при падении (в т.ч. на огромной скорости)', () => {
    const thin = [{ x: 0, y: 500, w: 400, h: 1 }];
    for (const maxFallSpeed of [P.maxFallSpeed, 3000, 20000]) {
      const p = { ...P, maxFallSpeed };
      const b = bodyAt(100, 0);
      run(b, 300, IDLE, thin, { width: 400, height: 2000 }, p);
      expect(b.y + b.h).toBeCloseTo(500, 6);
      expect(b.grounded).toBe(true);
    }
  });

  it('не проходит сквозь тонкую стену по горизонтали', () => {
    const wall = [{ x: 300, y: 0, w: 1, h: 2000 }];
    const p = { ...P, speed: 20000 };
    const b = bodyAt(100, 500);
    run(b, 10, { x: 1, aPressed: false }, wall, { width: 1000, height: 2000 }, p);
    expect(b.x + b.w).toBeLessThanOrEqual(300 + 1e-6);
  });

  it('удар головой о потолок обнуляет вертикальную скорость', () => {
    // Макушка на y=972, низ потолка на y=940: зазор 32 px, а прыжок поднял бы на ~105 px.
    const ceiling = [{ x: 0, y: 920, w: 400, h: 20 }];
    const world = { width: 400, height: 1000 };
    const b = run(bodyAt(100, 1000 - def.size.h), 5, IDLE, ceiling, world);
    expect(stepBody(b, PRESS, P, ceiling, world, DT).jumped).toBe(true);

    let bumped = false;
    for (let i = 0; i < 40; i++) {
      stepBody(b, IDLE, P, ceiling, world, DT);
      if (!bumped && b.y === 940) {
        bumped = true;
        expect(b.vy).toBe(0); // в момент удара скорость обнулена, а не отрицательна
      }
    }
    expect(bumped).toBe(true);
    expect(b.grounded).toBe(true); // после удара упало обратно на пол
  });

  it('койот-тайм: прыжок разрешён вскоре после схода с края, но не позже окна', () => {
    const ledge = [{ x: 0, y: 500, w: 100, h: 100 }];
    const world = { width: 400, height: 2000 };
    const leaveLedge = () => {
      const b = run(bodyAt(70, 472), 3, IDLE, ledge, world);
      expect(b.grounded).toBe(true);
      for (let i = 0; i < 60 && b.grounded; i++) stepBody(b, { x: 1, aPressed: false }, P, ledge, world, DT);
      expect(b.grounded).toBe(false);
      return b;
    };

    const ok = leaveLedge();
    run(ok, 3, IDLE, ledge, world); // 3 тика в воздухе < 0.1 c
    const ev = stepBody(ok, PRESS, P, ledge, world, DT);
    expect(ev.jumped).toBe(true);
    expect(ok.vy).toBeLessThan(0);
    // Второго прыжка в воздухе нет.
    run(ok, 2, IDLE, ledge, world);
    expect(stepBody(ok, PRESS, P, ledge, world, DT).jumped).toBe(false);

    const late = leaveLedge();
    run(late, 12, IDLE, ledge, world); // 12 тиков = 0.2 c > окна
    expect(stepBody(late, PRESS, P, ledge, world, DT).jumped).toBe(false);
    expect(late.vy).toBeGreaterThan(0);
  });

  it('буфер прыжка: нажатие незадолго до приземления срабатывает при касании земли', () => {
    const fall = () => bodyAt(100, 880); // 92 px до пола
    // Контроль: когда тело впервые окажется на земле без нажатий.
    const probe = fall();
    let T = 0;
    while (!probe.grounded) { stepBody(probe, IDLE, P, [], WORLD, DT); T++; }

    const withPressAt = (tick) => {
      const b = fall();
      let jumpedTick = -1;
      for (let t = 1; t <= T + 3; t++) {
        const ev = stepBody(b, t === tick ? PRESS : IDLE, P, [], WORLD, DT);
        if (ev.jumped && jumpedTick < 0) jumpedTick = t;
      }
      return { b, jumpedTick };
    };

    const early = withPressAt(T - 3); // внутри окна 0.12 c (~7 тиков)
    expect(early.jumpedTick).toBe(T + 1); // прыжок сразу после приземления
    expect(early.b.vy).toBeLessThan(0);

    const tooEarly = withPressAt(T - 15); // вне окна
    expect(tooEarly.jumpedTick).toBe(-1);
    expect(tooEarly.b.grounded).toBe(true);
  });

  it('тело, прижатое к стене с дробными координатами, не выталкивается на другую сторону', () => {
    const wall = [{ x: 100.3, y: 0, w: 20, h: 1000 }]; // стена от потолка до пола
    const b = bodyAt(60, 40);
    let maxX = 0;
    for (let i = 0; i < 120; i++) {
      stepBody(b, { x: 1, aPressed: false }, P, wall, WORLD, DT);
      maxX = Math.max(maxX, b.x + b.w);
    }
    expect(maxX).toBeLessThanOrEqual(100.3 + 1e-6);
    expect(b.x + b.w).toBeCloseTo(100.3, 6); // прижато к стене
    expect(b.y + b.h).toBeCloseTo(WORLD.height, 6); // упало до пола вдоль стены, не «взлетело»
  });
});
