import { describe, it, expect } from 'vitest';
import data from '../src/content/test.json';
import { validateContent } from '../src/content/validate.js';

const clone = () => JSON.parse(JSON.stringify(data));

describe('схема контента', () => {
  it('принимает тестовый JSON и отклоняет испорченный с понятными ошибками', () => {
    expect(validateContent(data)).toEqual([]);

    const broken = clone();
    broken.entities[0].speed = 'быстро';
    delete broken.world;

    const errors = validateContent(broken);
    expect(errors.length).toBeGreaterThanOrEqual(2);
    expect(errors.join('\n')).toMatch(/entities\[0\]\.speed/);
    expect(errors.join('\n')).toMatch(/world/);
  });

  it('отклоняет spawn и препятствия за границами мира (с учётом w/h)', () => {
    // Спавн игрока: левый верхний угол внутри, но 28×28 не помещается справа.
    const a = clone();
    a.entities[0].spawn = { x: a.world.width - 10, y: 10 };
    expect(validateContent(a).join('\n')).toMatch(/entities\[0\]\.spawn.*выходит за границы/);

    // Отрицательная координата спавна.
    const b = clone();
    b.entities[0].spawn = { x: -1, y: 10 };
    expect(validateContent(b).join('\n')).toMatch(/entities\[0\]\.spawn/);

    // Препятствие: x в мире, но x + w выходит за правую границу.
    const c = clone();
    c.obstacles[0] = { x: c.world.width - 50, y: 100, w: 60, h: 20 };
    expect(validateContent(c).join('\n')).toMatch(/obstacles\[0\].*выходит за границы/);

    // Препятствие: y + h выходит за нижнюю границу.
    const d = clone();
    d.obstacles[1] = { x: 100, y: d.world.height - 5, w: 20, h: 10 };
    expect(validateContent(d).join('\n')).toMatch(/obstacles\[1\].*выходит за границы/);

    // Ровно по границе — допустимо.
    const e = clone();
    e.obstacles[2] = { x: e.world.width - 20, y: e.world.height - 20, w: 20, h: 20 };
    e.entities[0].spawn = { x: 0, y: 0 };
    expect(validateContent(e)).toEqual([]);
  });

  it('отклоняет некорректный блок movement у игрока', () => {
    const ok = clone();
    expect(validateContent(ok)).toEqual([]);

    const cases = [
      ['gravity', 0, /entities\[0\]\.movement\.gravity/],
      ['gravity', -5, /movement\.gravity/],
      ['maxFallSpeed', 'быстро', /movement\.maxFallSpeed/],
      ['jumpSpeed', null, /movement\.jumpSpeed/],
      ['coyoteTime', -0.1, /movement\.coyoteTime/],
      ['coyoteTime', 5, /movement\.coyoteTime/],
      ['jumpBuffer', Infinity, /movement\.jumpBuffer/],
    ];
    for (const [key, value, re] of cases) {
      const bad = clone();
      bad.entities[0].movement[key] = value;
      expect(validateContent(bad).join('\n'), `${key}=${value}`).toMatch(re);
    }

    const missing = clone();
    delete missing.entities[0].movement.jumpSpeed;
    expect(validateContent(missing).join('\n')).toMatch(/movement\.jumpSpeed/);

    const typo = clone();
    typo.entities[0].movement.gravitty = 1;
    expect(validateContent(typo).join('\n')).toMatch(/movement\.gravitty.*неизвестный/);

    const noBlock = clone();
    delete noBlock.entities[0].movement;
    expect(validateContent(noBlock).join('\n')).toMatch(/entities\[0\]\.movement.*обязательный объект/);

    const notObj = clone();
    notObj.entities[0].movement = 42;
    expect(validateContent(notObj).join('\n')).toMatch(/entities\[0\]\.movement/);
  });
});
