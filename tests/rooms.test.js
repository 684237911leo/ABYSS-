import { describe, it, expect } from 'vitest';
import { EventBus } from '../src/core/events.js';
import { STATES } from '../src/core/state-machine.js';
import { Camera } from '../src/engine/camera.js';
import { loadContent } from '../src/content/index.js';
import { registerSystems } from '../src/game/index.js';

function setupGame() {
  const content = loadContent();
  const bus = new EventBus();
  const camera = new Camera();
  camera.setViewport(400, 300);

  const roomEvents = [];
  let lastPlayer = null;
  let lastWorld = null;

  bus.on('camera:target', ({ x, y, world }) => {
    lastWorld = world;
    camera.follow(x, y, world);
  });
  bus.on('room:changed', (payload) => roomEvents.push(payload));
  bus.on('player:moved', (p) => {
    lastPlayer = p;
  });

  registerSystems({ bus, content });

  return {
    content,
    bus,
    camera,
    roomEvents,
    getPlayer: () => lastPlayer,
    getWorld: () => lastWorld,
  };
}

const idleInput = { x: 0, y: 0, a: false, b: false, aPressed: false, bPressed: false };

// Идём в направлении dir и прыгаем каждые 40 тиков, чтобы перелезать препятствия.
function walk(bus, dir, shouldStop) {
  for (let i = 0; i < 900 && !shouldStop(); i++) {
    const jump = i % 40 === 0;
    bus.emit('tick', {
      dt: 1 / 60,
      state: STATES.SURFACE,
      input: { x: dir, y: 0, a: jump, b: false, aPressed: jump, bPressed: false },
    });
  }
}

describe('комнаты-шаблоны и переходы между ними', () => {
  it('инициализирует первую комнату и ставит игрока у точки входа', () => {
    const { content, roomEvents, getPlayer, getWorld } = setupGame();
    const first = content.rooms[0];
    const player = getPlayer();

    expect(roomEvents).toHaveLength(1);
    expect(roomEvents[0]).toMatchObject({ id: first.id, type: first.type, index: 0 });
    expect(getWorld()).toEqual(first.size);

    expect(player.x).toBeGreaterThanOrEqual(first.entry.x);
    expect(player.x + player.w).toBeLessThanOrEqual(first.entry.x + first.entry.w);
    expect(player.y + player.h).toBe(first.entry.y + first.entry.h);
  });

  it('переключает комнату при касании выхода, обновляет границы мира и ставит игрока у входа новой комнаты', () => {
    const { content, bus, camera, roomEvents, getPlayer, getWorld } = setupGame();
    const [r0, r1] = content.rooms;

    walk(bus, 1, () => roomEvents.length > 1);

    expect(roomEvents).toHaveLength(2);
    expect(roomEvents[1]).toMatchObject({
      id: r1.id,
      type: r1.type,
      index: 1,
      direction: 'down',
    });

    expect(getWorld()).toEqual(r1.size);
    expect(camera.world).toEqual(r1.size);

    const player = getPlayer();
    expect(player.x).toBeGreaterThanOrEqual(r1.entry.x);
    expect(player.x + player.w).toBeLessThanOrEqual(r1.entry.x + r1.entry.w);
    expect(player.y + player.h).toBe(r1.entry.y + r1.entry.h);

    expect(r0.id).not.toBe(r1.id);
  });

  it('выполняет обратный переход наверх при касании лестницы', () => {
    const { content, bus, roomEvents, getPlayer, getWorld } = setupGame();
    const [r0, r1] = content.rooms;

    walk(bus, 1, () => roomEvents.length > 1);
    expect(roomEvents.at(-1).id).toBe(r1.id);

    walk(bus, -1, () => roomEvents.length > 2);

    expect(roomEvents).toHaveLength(3);
    expect(roomEvents[2]).toMatchObject({
      id: r0.id,
      type: r0.type,
      index: 0,
      direction: 'up',
    });
    expect(getWorld()).toEqual(r0.size);

    const player = getPlayer();
    expect(player.x).toBeGreaterThanOrEqual(r0.exit.x);
    expect(player.x + player.w).toBeLessThanOrEqual(r0.exit.x + r0.exit.w);
    expect(player.y + player.h).toBe(r0.exit.y + r0.exit.h);

    bus.emit('tick', { dt: 1 / 60, state: STATES.SURFACE, input: idleInput });
    expect(roomEvents).toHaveLength(3);
  });
});
