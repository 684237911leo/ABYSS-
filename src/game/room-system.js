import { STATES } from '../core/state-machine.js';
import { overlaps } from '../engine/collision.js';

function spawnPointFor(zone, playerSize) {
  return {
    x: zone.x + (zone.w - playerSize.w) / 2,
    y: zone.y + zone.h - playerSize.h,
  };
}

export function initRoomSystem({ bus, content }) {
  const { rooms } = content;
  const playerDef = content.entities.find((e) => e.role === 'player');
  const playerSize = playerDef.size;

  let currentIndex = 0;
  let blockedTrigger = null; // 'exit' | 'ladder' | null — защита от мгновенного повторного срабатывания

  const currentRoom = () => rooms[currentIndex];

  function enterRoom(index, direction) {
    currentIndex = index;
    const room = currentRoom();
    const arrivalZone = direction === 'up' ? room.exit : room.entry;
    blockedTrigger = direction === 'up' ? 'exit' : 'ladder';

    const spawn = spawnPointFor(arrivalZone, playerSize);
    bus.emit('room:changed', {
      id: room.id,
      type: room.type,
      index: currentIndex,
      room,
      direction,
    });
    bus.emit('player:spawn', { ...spawn, room });
  }

  bus.on('state:changed', ({ to }) => {
    if (to === STATES.SURFACE && currentIndex === 0) {
      enterRoom(0, 'down');
    }
  });

  bus.on('player:moved', (player) => {
    const room = currentRoom();
    if (!room) return;

    if (blockedTrigger === 'exit' && !overlaps(player, room.exit)) {
      blockedTrigger = null;
    } else if (blockedTrigger === 'ladder' && (!room.ladder || !overlaps(player, room.ladder))) {
      blockedTrigger = null;
    }

    if (blockedTrigger !== 'exit' && overlaps(player, room.exit)) {
      if (currentIndex + 1 < rooms.length) {
        enterRoom(currentIndex + 1, 'down');
      }
      return;
    }

    if (room.ladder && blockedTrigger !== 'ladder' && overlaps(player, room.ladder)) {
      if (currentIndex > 0) {
        enterRoom(currentIndex - 1, 'up');
      }
    }
  });

  // Инициализация начальной комнаты при запуске систем.
  enterRoom(0, 'down');
}
