import { describe, it, expect } from 'vitest';
import { loadContent } from '../src/content/index.js';

// Проходимость по данным: от входа до выхода должна существовать цепочка плит,
// где каждый подъём не выше прыжка и горизонтальный разрыв не больше досягаемости.
const JUMP_HEIGHT = (() => {
  const { jumpSpeed, gravity } = loadContent().entities.find((e) => e.role === 'player').movement;
  return (jumpSpeed * jumpSpeed) / (2 * gravity);
})();
const JUMP_REACH_X = 150; // запас по горизонтали, px

function surfaces(room) {
  // Верхние грани препятствий плюс пол: нижняя граница комнаты, на которую можно встать.
  const floor = { x1: 0, x2: room.size.width, y: room.size.height };
  return [floor, ...room.obstacles.map((o) => ({ x1: o.x, x2: o.x + o.w, y: o.y }))];
}

function standingSurfaces(all, zone) {
  const feetY = zone.y + zone.h;
  return all.filter((s) => Math.abs(s.y - feetY) <= 2 && zone.x + zone.w > s.x1 && zone.x < s.x2);
}

function canReach(a, b) {
  const rise = a.y - b.y; // > 0 — подъём
  if (rise > JUMP_HEIGHT) return false;
  const gap = Math.max(0, Math.max(b.x1 - a.x2, a.x1 - b.x2));
  return gap <= JUMP_REACH_X;
}

function reachableExit(room) {
  const all = surfaces(room);
  const starts = standingSurfaces(all, room.entry);
  const goals = room.exit ? standingSurfaces(all, room.exit) : [];
  if (starts.length === 0 || goals.length === 0) return false;
  const seen = new Set(starts);
  const queue = [...starts];
  while (queue.length) {
    const cur = queue.shift();
    if (goals.includes(cur)) return true;
    for (const next of all) {
      if (!seen.has(next) && canReach(cur, next)) {
        seen.add(next);
        queue.push(next);
      }
    }
  }
  return false;
}

describe('проходимость комнат по данным', () => {
  const { roomTemplates } = loadContent();

  for (const room of roomTemplates.filter((r) => r.exit)) {
    it(`комната ${room.id}: от входа можно дойти до выхода`, () => {
      expect(reachableExit(room)).toBe(true);
    });
  }
});
