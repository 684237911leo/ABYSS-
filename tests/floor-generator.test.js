import { describe, it, expect } from 'vitest';
import { loadFixtureContent } from './fixtures/content.js';
import { STITCH_EDGE } from '../src/content/validate.js';
import { createFloorGenerator } from '../src/game/floor-generator.js';

function collectRooms(generator, maxSteps = 50) {
  const rooms = [];
  for (let i = 0; i < maxSteps; i++) {
    const room = generator.nextRoom();
    if (!room) break;
    rooms.push(room);
  }
  return rooms;
}

describe('генератор этажа по сиду', () => {
  it('одинаковый сид и индекс этажа дают идентичную последовательность комнат и врагов', () => {
    const content = loadFixtureContent();
    const genA = createFloorGenerator({ seed: 'abyss-seed-42', floorIndex: 3, content });
    const genB = createFloorGenerator({ seed: 'abyss-seed-42', floorIndex: 3, content });

    const roomsA = collectRooms(genA, 30);
    const roomsB = collectRooms(genB, 30);

    expect(roomsA.length).toBeGreaterThan(0);
    expect(roomsA).toEqual(roomsB);
  });

  it('разные сиды (или разные индексы этажа) дают разные последовательности комнат', () => {
    const content = loadFixtureContent();
    const signatures = new Set();

    for (let s = 1; s <= 15; s++) {
      const gen = createFloorGenerator({ seed: `seed-${s}`, floorIndex: 0, content });
      const rooms = collectRooms(gen, 25);
      signatures.add(JSON.stringify(rooms.map((r) => ({ tpl: r.templateId, ladder: Boolean(r.ladder), enemies: r.enemies }))));
    }

    expect(signatures.size).toBeGreaterThan(5);

    const floor0 = collectRooms(createFloorGenerator({ seed: 'same-run', floorIndex: 0, content }), 25);
    const floor1 = collectRooms(createFloorGenerator({ seed: 'same-run', floorIndex: 1, content }), 25);
    expect(floor0.map((r) => r.templateId)).not.toEqual(floor1.map((r) => r.templateId));
  });

  it('первая комната этажа никогда не имеет лестницу наверх (ladder) и не является descent на множестве сидов', () => {
    const content = loadFixtureContent();

    for (let i = 0; i < 120; i++) {
      const gen = createFloorGenerator({ seed: `check-first-${i}`, floorIndex: i % 7, content });
      const first = gen.nextRoom();
      expect(first).not.toBeNull();
      expect(first.ladder).toBeUndefined();
      expect(first.type).not.toBe('descent');
    }
  });

  it('найденная лестница наверх (ladder) не останавливает генерацию этажа', () => {
    const content = structuredClone(loadFixtureContent());
    // Гарантируем появление ladder начиная со второй комнаты.
    content.generation.ladderChance = 1;
    content.generation.roomTypeWeights.descent = 0;

    const gen = createFloorGenerator({ seed: 'ladder-continues', floorIndex: 0, content });
    const r0 = gen.nextRoom();
    const r1 = gen.nextRoom();
    const r2 = gen.nextRoom();
    const r3 = gen.nextRoom();

    expect(r0.ladder).toBeUndefined();
    expect(r1.ladder).toBeDefined();
    expect(r2).not.toBeNull();
    expect(r3).not.toBeNull();
    expect(gen.isFinished()).toBe(false);
  });

  it('комната типа "descent" содержит только геометрию, точку входа и лестницу вниз', () => {
    const content = structuredClone(loadFixtureContent());
    content.generation.minRoomsBeforeDescent = 1;
    content.generation.roomTypeWeights.descent = 1000;

    const gen = createFloorGenerator({ seed: 'only-descent-next', floorIndex: 2, content });
    const first = gen.nextRoom();
    expect(first.type).not.toBe('descent');

    const descent = gen.nextRoom();
    expect(descent).not.toBeNull();
    expect(descent.type).toBe('descent');
    expect(descent.size).toBeDefined();
    expect(descent.entry).toBeDefined();
    expect(descent.descent).toBeDefined();
    expect(descent.exit).toBeUndefined();
    expect(descent.ladder).toBeUndefined();
    expect(descent.enemies).toBeUndefined();
    expect(descent.obstacles).toEqual([]);
    expect(gen.isFinished()).toBe(true);
    expect(gen.nextRoom()).toBeNull();
  });

  it('стыковка по краям соблюдается на всём этаже: вход следующей у левого края, выход предыдущей у правого', () => {
    const content = loadFixtureContent();

    for (let s = 0; s < 30; s++) {
      const gen = createFloorGenerator({ seed: `stitch-${s}`, floorIndex: s, content });
      const rooms = collectRooms(gen, 60);

      for (let i = 1; i < rooms.length; i++) {
        const prev = rooms[i - 1];
        const curr = rooms[i];
        expect(prev.exit).toBeDefined();
        expect(curr.entry.x).toBeLessThanOrEqual(STITCH_EDGE);
        expect(prev.exit.x + prev.exit.w).toBeGreaterThanOrEqual(prev.size.width - STITCH_EDGE);
      }
    }
  });
});
