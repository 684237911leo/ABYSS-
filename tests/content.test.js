import { describe, it, expect } from 'vitest';
import { loadContent, ContentError } from '../src/content/index.js';
import { createFixtureContent, loadFixtureContent } from './fixtures/content.js';
import { validateContent } from '../src/content/validate.js';

const clone = () => structuredClone(createFixtureContent());

describe('схема контента', () => {
  it('принимает валидный контент с комнатами, весами и врагами и отклоняет испорченный с понятными ошибками', () => {
    const valid = createFixtureContent();
    expect(validateContent(valid)).toEqual([]);
    expect(() => loadFixtureContent()).not.toThrow();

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

  it('отклоняет вход не у левого края и выход не у правого края комнаты', () => {
    const entryInMiddle = clone();
    entryInMiddle.rooms[1].entry.x = 300;
    const errors = validateContent(entryInMiddle);
    expect(errors.join('\n')).toMatch(/rooms\[1\]\.entry.*у левого края/);

    const exitInMiddle = clone();
    const r0 = exitInMiddle.rooms[0];
    r0.exit.x = 200;
    expect(validateContent(exitInMiddle).join('\n')).toMatch(/rooms\[0\]\.exit.*у правого края/);
    expect(() => loadContent(entryInMiddle.rooms)).toThrow(ContentError);
  });

  it('отклоняет неизвестный тип комнаты и лестницу в первой комнате', () => {
    const badType = clone();
    badType.rooms[0].type = 'shop';
    expect(validateContent(badType).join('\n')).toMatch(/rooms\[0\]\.type/);

    const firstLadder = clone();
    firstLadder.rooms[0].ladder = { x: 200, y: 672, w: 40, h: 128 };
    expect(validateContent(firstLadder).join('\n')).toMatch(/rooms\[0\]\.ladder/);
  });

  it('принимает валидную комнату типа "descent" и отклоняет "descent" с лишними элементами или на первом месте', () => {
    const withDescent = clone();
    withDescent.rooms.push({
      id: 'final_descent',
      type: 'descent',
      size: { width: 800, height: 800 },
      entry: { x: 80, y: 736, w: 40, h: 64 },
      descent: { x: 380, y: 672, w: 40, h: 128 },
      obstacles: [],
    });
    expect(validateContent(withDescent)).toEqual([]);

    const descentWithExit = clone();
    descentWithExit.rooms.push({
      id: 'bad_descent_exit',
      type: 'descent',
      size: { width: 800, height: 800 },
      entry: { x: 80, y: 736, w: 40, h: 64 },
      exit: { x: 700, y: 736, w: 40, h: 64 },
      descent: { x: 380, y: 672, w: 40, h: 128 },
      obstacles: [],
    });
    expect(validateContent(descentWithExit).join('\n')).toMatch(/exit/);

    const descentWithEnemies = clone();
    descentWithEnemies.rooms.push({
      id: 'bad_descent_enemies',
      type: 'descent',
      size: { width: 800, height: 800 },
      entry: { x: 80, y: 736, w: 40, h: 64 },
      descent: { x: 380, y: 672, w: 40, h: 128 },
      obstacles: [],
      enemies: [{ type: 'crawler', x: 200, y: 772 }],
    });
    expect(validateContent(descentWithEnemies).join('\n')).toMatch(/enemies/);

    const descentFirst = clone();
    descentFirst.rooms = [{
      id: 'descent_first',
      type: 'descent',
      size: { width: 800, height: 800 },
      entry: { x: 80, y: 736, w: 40, h: 64 },
      descent: { x: 380, y: 672, w: 40, h: 128 },
      obstacles: [],
    }];
    expect(validateContent(descentFirst).join('\n')).toMatch(/rooms\[0\]\.type/);
  });

  it('отклоняет неизвестные или отрицательные веса в параметрах генерации', () => {
    const unknownWeight = clone();
    unknownWeight.generation.roomTypeWeights.secret_vault = 10;
    expect(validateContent(unknownWeight).join('\n')).toMatch(/generation\.roomTypeWeights\.secret_vault/);

    const negativeWeight = clone();
    negativeWeight.generation.roomTypeWeights.combat = -5;
    expect(validateContent(negativeWeight).join('\n')).toMatch(/generation\.roomTypeWeights\.combat/);

    const zeroAllWeights = clone();
    for (const k of Object.keys(zeroAllWeights.generation.roomTypeWeights)) {
      zeroAllWeights.generation.roomTypeWeights[k] = 0;
    }
    expect(validateContent(zeroAllWeights).join('\n')).toMatch(/сумма весов/);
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
