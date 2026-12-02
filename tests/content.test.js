import { describe, it, expect } from 'vitest';
import { createContent, loadContent, ContentError } from '../src/content/index.js';
import { validateContent } from '../src/content/validate.js';

const clone = () => structuredClone(createContent());

describe('схема контента', () => {
  it('принимает валидный контент с комнатами и врагами и отклоняет испорченный с понятными ошибками', () => {
    const valid = createContent();
    expect(validateContent(valid)).toEqual([]);
    expect(() => loadContent()).not.toThrow();

    const broken = clone();
    broken.entities[0].speed = 'быстро';
    delete broken.rooms;

    const errors = validateContent(broken);
    expect(errors.length).toBeGreaterThanOrEqual(2);
    expect(errors.join('\n')).toMatch(/entities\[0\]\.speed/);
    expect(errors.join('\n')).toMatch(/rooms/);
  });

  it('отклоняет шаблон комнаты без точки входа или точки выхода', () => {
    const noEntry = clone();
    delete noEntry.rooms[0].entry;
    expect(validateContent(noEntry).join('\n')).toMatch(/rooms\[0\]\.entry/);

    const noExit = clone();
    delete noExit.rooms[1].exit;
    expect(validateContent(noExit).join('\n')).toMatch(/rooms\[1\]\.exit/);
  });

  it('отклоняет препятствия и точки перехода за границами комнаты (с учётом w/h)', () => {
    const badObstacle = clone();
    const r0 = badObstacle.rooms[0];
    r0.obstacles[0] = { x: r0.size.width - 50, y: 100, w: 60, h: 20 };
    expect(validateContent(badObstacle).join('\n')).toMatch(/rooms\[0\]\.obstacles\[0\].*выходит за границы/);

    const badExit = clone();
    const r1 = badExit.rooms[1];
    r1.exit = { x: 100, y: r1.size.height - 10, w: 40, h: 64 };
    expect(validateContent(badExit).join('\n')).toMatch(/rooms\[1\]\.exit.*выходит за границы/);

    const badEntry = clone();
    badEntry.rooms[0].entry = { x: -1, y: 100, w: 40, h: 64 };
    expect(validateContent(badEntry).join('\n')).toMatch(/rooms\[0\]\.entry/);
  });

  it('отклоняет нестыкующиеся координаты выхода предыдущей комнаты и входа следующей', () => {
    const mismatched = clone();
    mismatched.rooms[1].entry.x += 20;

    const errors = validateContent(mismatched);
    expect(errors.join('\n')).toMatch(/rooms\[1\]\.entry.*не стыкуется/);
    expect(() => loadContent(mismatched.rooms)).toThrow(ContentError);
  });

  it('отклоняет неизвестный тип комнаты и лестницу в первой комнате', () => {
    const badType = clone();
    badType.rooms[0].type = 'shop';
    expect(validateContent(badType).join('\n')).toMatch(/rooms\[0\]\.type/);

    const firstLadder = clone();
    firstLadder.rooms[0].ladder = { x: 200, y: 672, w: 40, h: 128 };
    expect(validateContent(firstLadder).join('\n')).toMatch(/rooms\[0\]\.ladder/);
  });

  it('отклоняет врага без описания или с отрицательным/нулевым здоровьем', () => {
    const unknownEnemy = clone();
    unknownEnemy.rooms[0].enemies = [{ type: 'ghost_boss', x: 200, y: 760 }];
    const errUnknown = validateContent(unknownEnemy);
    expect(errUnknown.join('\n')).toMatch(/rooms\[0\]\.enemies\[0\]\.type.*неизвестный тип врага/);
    expect(() => loadContent(unknownEnemy.rooms)).toThrow(ContentError);

    const negativeHp = clone();
    negativeHp.enemies[0].health = -10;
    const errNeg = validateContent(negativeHp);
    expect(errNeg.join('\n')).toMatch(/enemies\[0\]\.health/);
    expect(() => loadContent(negativeHp.rooms, negativeHp.enemies)).toThrow(ContentError);

    const zeroHp = clone();
    zeroHp.enemies[1].health = 0;
    expect(validateContent(zeroHp).join('\n')).toMatch(/enemies\[1\]\.health/);
  });

  it('отклоняет врага в комнате, выходящего за её границы, и некорректные параметры атаки игрока', () => {
    const outOfBounds = clone();
    outOfBounds.rooms[2].enemies[0].x = outOfBounds.rooms[2].size.width - 5;
    expect(validateContent(outOfBounds).join('\n')).toMatch(/rooms\[2\]\.enemies\[0\].*выходит за границы/);

    const badAttack = clone();
    badAttack.entities[0].attack.damage = 0;
    expect(validateContent(badAttack).join('\n')).toMatch(/entities\[0\]\.attack\.damage/);
  });
});
