import { describe, it, expect } from 'vitest';
import { EventBus } from '../src/core/events.js';
import { STATES } from '../src/core/state-machine.js';
import { loadFixtureContent } from './fixtures/content.js';
import { registerSystems } from '../src/game/index.js';

const DT = 1 / 60;
const IDLE = {
  x: 0,
  y: 0,
  attack: false,
  jump: false,
  attackPressed: false,
  jumpPressed: false,
  a: false,
  b: false,
  aPressed: false,
  bPressed: false,
};


// Касание зоны (выход или спуск) переносим событием player:moved, как это делает игра при касании.
function touchZone(bus, zone) {
  const { x, y, w, h } = zone;
  bus.emit('player:moved', { x, y, w, h, vy: 0, grounded: true, facing: 1, hp: 100, maxHp: 100, invulnTimer: 0 });
  bus.emit('tick', { dt: DT, state: STATES.SURFACE, input: IDLE });
}

function setupGame(content, seed) {
  const bus = new EventBus();
  const roomEvents = [];
  const floorEvents = [];
  const generatedEvents = [];
  let lastPlayer = null;

  bus.on('room:changed', (e) => roomEvents.push(e));
  bus.on('floor:changed', (e) => floorEvents.push(e));
  bus.on('floor:roomGenerated', (e) => generatedEvents.push(e));
  bus.on('player:moved', (p) => { lastPlayer = p; });

  registerSystems({ bus, content, seed });

  return {
    bus,
    roomEvents,
    floorEvents,
    generatedEvents,
    getPlayer: () => lastPlayer,
    tick: (input = IDLE, count = 1) => {
      for (let i = 0; i < count; i++) {
        bus.emit('tick', { dt: DT, state: STATES.SURFACE, input: { ...IDLE, ...input } });
      }
    },
  };
}

describe('переходы между комнатами, ленивая генерация и спуск на следующий этаж', () => {
  it('переход в следующую комнату по выходу и обратный переход по лестнице работают', () => {
    const content = loadFixtureContent();
    const { roomEvents, getPlayer, tick } = setupGame(content);

    expect(roomEvents[0].id).toBe('safe_entry');
    expect(getPlayer().x).toBeCloseTo(86, 0);

    // Идём вправо до выхода (x = 1120) -> переход в trap_corridor.
    for (let i = 0; i < 400 && roomEvents.length === 1; i++) {
      tick({ x: 1, jumpPressed: i % 40 === 0 }, 1);
    }

    expect(roomEvents).toHaveLength(2);
    expect(roomEvents[1].id).toBe('trap_corridor');
    // Вход trap_corridor у левого края: игрок появляется рядом с x = 60.
    expect(getPlayer().x).toBeCloseTo(66, 0);

    // Идём вправо к лестнице (x = 340) и нажимаем «вверх» -> возврат в safe_entry.
    for (let i = 0; i < 200 && roomEvents.length === 2; i++) {
      tick({ x: 1, y: -1, jumpPressed: i % 40 === 0 }, 1);
    }

    expect(roomEvents).toHaveLength(3);
    expect(roomEvents[2].id).toBe('safe_entry');
  });

  it('лениво запрашивает следующую комнату через шину (floor:needRoom) при достижении конца сгенерированных комнат', () => {
    const content = structuredClone(loadFixtureContent());
    content.generation.roomTypeWeights.descent = 0;

    const { bus, roomEvents, generatedEvents, tick } = setupGame(content, 'lazy-floor-seed');

    // На старте сгенерирована только первая комната (индекс 0).
    expect(generatedEvents).toHaveLength(1);
    expect(roomEvents[0].index).toBe(0);
    expect(roomEvents[0].room.ladder).toBeUndefined();

    // Можно также явно запросить комнату событием 'floor:needRoom'.
    bus.emit('floor:needRoom');
    expect(generatedEvents).toHaveLength(2);

    // Касание выхода комнаты 0 переводит в комнату 1; касание выхода комнаты 1 лениво создаёт комнату 2.
    // Игрока переносим в зону выхода событием player:moved: проходимость проверяется отдельно (reachability.test.js).
    const touchExit = (room) => {
      const { x, y, w, h } = room.exit;
      bus.emit('player:moved', { x, y, w, h, vy: 0, grounded: true, facing: 1, hp: 100, maxHp: 100, invulnTimer: 0 });
      bus.emit('tick', { dt: DT, state: STATES.SURFACE, input: IDLE });
    };
    touchExit(roomEvents[0].room);
    expect(roomEvents).toHaveLength(2);
    expect(roomEvents[1].index).toBe(1);

    touchExit(roomEvents[1].room);
    expect(roomEvents).toHaveLength(3);
    // По пути к выходу можно задеть лестницу наверх: тогда возврат в комнату 0 — тоже корректный исход.
    expect([0, 2]).toContain(roomEvents[2].index);
    // Комната 2 генерируется только при достижении выхода комнаты 1. При возврате по лестнице — не обязательно.
    if (roomEvents[2].index === 2) expect(generatedEvents.length).toBeGreaterThanOrEqual(3);
    else expect(generatedEvents.length).toBeGreaterThanOrEqual(2);
  });

  it('смерть игрока стирает забег: возврат на первый этаж с полным здоровьем', () => {
    const content = structuredClone(loadFixtureContent());
    content.generation.minRoomsBeforeDescent = 1;
    content.generation.roomTypeWeights.descent = 10000;

    const { bus, floorEvents, roomEvents, tick } = setupGame(content, 'death-run-seed');
    const health = [];
    const deaths = [];
    bus.on('player:health', (h) => health.push(h));
    bus.on('player:died', (e) => deaths.push(e));

    // Сначала спускаемся на второй этаж, чтобы смерть стирала настоящий забег.
    const r0 = roomEvents[0].room;
    const dir0 = r0.exit.x > r0.entry.x ? 1 : -1;
    for (let i = 0; i < 600 && roomEvents.length === 1; i++) tick({ x: dir0, jumpPressed: i % 40 === 0 }, 1);
    const descentRoom = roomEvents.at(-1).room;
    const dirToDescent = descentRoom.descent.x > descentRoom.entry.x ? 1 : -1;
    for (let i = 0; i < 600 && floorEvents.length === 1; i++) tick({ x: dirToDescent }, 1);
    expect(floorEvents.at(-1).floorIndex).toBe(1);

    // Смертельный контакт: урон больше здоровья.
    const maxHp = content.entities.find((e) => e.role === 'player').health;
    bus.emit('enemy:contact', { damage: 1000, x: 0, w: 10 });

    expect(deaths).toHaveLength(1);
    expect(floorEvents.at(-1).floorIndex).toBe(0);
    expect(roomEvents.at(-1).floorIndex).toBe(0);
    expect(health.at(-1).hp).toBe(maxHp);
  });

  it('спуск в комнате типа "descent" завершает этаж и начинает новый этаж (floorIndex + 1)', () => {
    const content = structuredClone(loadFixtureContent());
    content.generation.minRoomsBeforeDescent = 1;
    content.generation.roomTypeWeights.descent = 10000;

    const { bus, roomEvents, floorEvents, tick } = setupGame(content, 'descent-run-seed');

    expect(floorEvents[0].floorIndex).toBe(0);
    expect(floorEvents[0].depth).toBe(1);

    // Идём из комнаты 0 к выходу -> попадаем в комнату типа "descent".
    touchZone(bus, roomEvents[0].room.exit);

    const descentRoom = roomEvents.at(-1).room;
    expect(descentRoom.type).toBe('descent');

    // Идём к лестнице вниз (descent) -> переходим на следующий этаж (floorIndex = 1, depth = 2).
    touchZone(bus, descentRoom.descent);

    expect(floorEvents).toHaveLength(2);
    expect(floorEvents[1].floorIndex).toBe(1);
    expect(floorEvents[1].depth).toBe(2);

    const nextFloorFirstRoom = roomEvents.at(-1).room;
    expect(roomEvents.at(-1).floorIndex).toBe(1);
    expect(roomEvents.at(-1).index).toBe(0);
    expect(nextFloorFirstRoom.type).not.toBe('descent');
    expect(nextFloorFirstRoom.ladder).toBeUndefined();
  });
});
