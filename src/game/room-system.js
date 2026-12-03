import { STATES } from '../core/state-machine.js';
import { overlaps } from '../engine/collision.js';
import { createFloorGenerator } from './floor-generator.js';

function spawnPointFor(zone, playerSize) {
  return {
    x: zone.x + (zone.w - playerSize.w) / 2,
    y: zone.y + zone.h - playerSize.h,
  };
}

export function initRoomSystem({ bus, content, seed }) {
  const playerDef = content.entities.find((e) => e.role === 'player');
  const playerSize = playerDef.size;

  const hasExplicitSeed = seed !== undefined || content.seed !== undefined;
  const activeSeed = seed ?? content.seed ?? 1;
  const hasPresetRooms = !hasExplicitSeed && Array.isArray(content.rooms) && content.rooms.length > 0;

  let floorIndex = 0;
  let rooms = hasPresetRooms ? [...content.rooms] : [];
  let floorGenerator = createFloorGenerator({ seed: activeSeed, floorIndex, content });
  let currentIndex = 0;
  let lastPlayer = null;
  let blockedTrigger = null; // 'exit' | 'ladder' | 'descent' | null

  const currentRoom = () => rooms[currentIndex];

  function emitFloorChanged() {
    bus.emit('floor:changed', {
      seed: activeSeed,
      floorIndex,
      depth: floorIndex + 1,
    });
  }

  function generateNextRoom() {
    const room = floorGenerator.nextRoom();
    if (!room) return null;
    rooms.push(room);
    bus.emit('floor:roomGenerated', {
      floorIndex,
      index: rooms.length - 1,
      room,
    });
    return room;
  }

  function enterRoom(index, direction) {
    currentIndex = index;
    const room = currentRoom();
    if (!room) return;

    const arrivalZone = direction === 'up' && room.exit ? room.exit : room.entry;
    if (direction === 'up') {
      blockedTrigger = 'exit';
    } else if (room.ladder) {
      blockedTrigger = 'ladder';
    } else if (room.descent) {
      blockedTrigger = 'descent';
    } else {
      blockedTrigger = null;
    }

    const spawn = spawnPointFor(arrivalZone, playerSize);
    bus.emit('room:changed', {
      id: room.id,
      type: room.type,
      index: currentIndex,
      floorIndex,
      depth: floorIndex + 1,
      room,
      direction,
    });
    bus.emit('player:spawn', { ...spawn, room });
  }

  function startFloor(nextFloorIndex) {
    floorIndex = nextFloorIndex;
    floorGenerator = createFloorGenerator({ seed: activeSeed, floorIndex, content });
    rooms = [];
    currentIndex = 0;
    emitFloorChanged();
    bus.emit('floor:needRoom', { floorIndex, index: 0 });
    if (rooms.length > 0) {
      enterRoom(0, 'down');
    }
  }

  // Запрос следующей комнаты через шину событий (ленивая генерация по мере прохождения этажа).
  bus.on('floor:needRoom', () => {
    generateNextRoom();
  });

  // Смерть: забег стирается, игрок возвращается на первый этаж (поверхность).
  bus.on('player:died', () => {
    startFloor(0);
    bus.emit('run:restarted', { floorIndex: 0 });
  });

  // Режим разработчика: выбранная из меню комната становится единственной комнатой первого этажа.
  let pendingDevRoomId = null;
  bus.on('dev:loadRoom', ({ id }) => {
    pendingDevRoomId = id;
  });

  function startDevRoom(id) {
    const template = (content.roomTemplates ?? []).find((t) => t.id === id);
    if (!template) return false;
    floorIndex = 0;
    floorGenerator = createFloorGenerator({ seed: activeSeed, floorIndex, content });
    rooms = [structuredClone(template)];
    currentIndex = 0;
    emitFloorChanged();
    enterRoom(0, 'down');
    return true;
  }

  bus.on('state:changed', ({ from, to }) => {
    if (from === STATES.MENU && to === STATES.SURFACE) {
      if (pendingDevRoomId) {
        const id = pendingDevRoomId;
        pendingDevRoomId = null;
        if (startDevRoom(id)) return;
      }
      if (hasPresetRooms && floorIndex === 0) {
        emitFloorChanged();
        enterRoom(0, 'down');
      } else {
        startFloor(0);
      }
    }
  });

  bus.on('player:moved', (player) => {
    lastPlayer = player;
    const room = currentRoom();
    if (!room) return;

    if (blockedTrigger === 'exit' && (!room.exit || !overlaps(player, room.exit))) {
      blockedTrigger = null;
    } else if (blockedTrigger === 'ladder' && (!room.ladder || !overlaps(player, room.ladder))) {
      blockedTrigger = null;
    } else if (blockedTrigger === 'descent' && (!room.descent || !overlaps(player, room.descent))) {
      blockedTrigger = null;
    }

    // Лестница вниз на следующий этаж в комнате типа "descent".
    if (room.descent && blockedTrigger !== 'descent' && overlaps(player, room.descent)) {
      startFloor(floorIndex + 1);
      return;
    }

    // Горизонтальный выход в следующую комнату текущего этажа.
    if (room.exit && blockedTrigger !== 'exit' && overlaps(player, room.exit)) {
      if (currentIndex + 1 >= rooms.length) {
        bus.emit('floor:needRoom', { floorIndex, index: rooms.length });
      }
      if (currentIndex + 1 < rooms.length) {
        enterRoom(currentIndex + 1, 'down');
      }
      return;
    }

  });

  // Лестница наверх: только по нажатию «вверх» на лестнице, не автоматически.
  bus.on('tick', ({ state, input }) => {
    if (state !== STATES.SURFACE || !lastPlayer) return;
    const room = currentRoom();
    if (!room || !room.ladder || currentIndex <= 0) return;
    if (input.y <= -0.6 && overlaps(lastPlayer, room.ladder)) {
      enterRoom(currentIndex - 1, 'up');
    }
  });

  // Инициализация начального этажа и первой комнаты.
  if (hasPresetRooms) {
    emitFloorChanged();
    enterRoom(0, 'down');
  } else {
    startFloor(0);
  }
}
