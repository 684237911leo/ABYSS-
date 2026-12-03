import { STATES } from '../core/state-machine.js';

// Заглушка экранов: меню + строка состояния, этажа, текущей комнаты и здоровья игрока.
export function registerScreens({ bus, content }) {
  const playerDef = content?.entities?.find((e) => e.role === 'player');
  let currentRoom = content?.rooms?.[0] ?? null;
  let currentDepth = 1;
  let health = playerDef ? { hp: playerDef.health, maxHp: playerDef.health } : null;

  bus.on('floor:changed', (payload) => {
    if (payload && typeof payload.depth === 'number') {
      currentDepth = payload.depth;
    }
  });

  bus.on('room:changed', (payload) => {
    if (payload) {
      currentRoom = { id: payload.id, type: payload.type };
      if (typeof payload.depth === 'number') {
        currentDepth = payload.depth;
      }
    }
  });

  bus.on('player:health', (payload) => {
    if (payload) {
      health = { hp: payload.hp, maxHp: payload.maxHp };
    }
  });

  bus.on('tick', ({ state, input }) => {
    if (state === STATES.MENU && (input.jumpPressed || input.attackPressed)) {
      bus.emit('ui:start');
    }
  });

  bus.on('render:ui', ({ r, state }) => {
    if (state === STATES.MENU) {
      r.text('Заглушка меню', r.width / 2, r.height / 2 - 20, { size: 28, align: 'center' });
      r.text('Нажмите Пробел или кнопку A', r.width / 2, r.height / 2 + 20, { size: 16, align: 'center', color: '#9aa' });
    } else {
      const floorLabel = ` | floor: ${currentDepth}`;
      const roomLabel = currentRoom ? ` | room: ${currentRoom.id} (${currentRoom.type})` : '';
      const hpLabel = health ? ` | hp: ${health.hp}/${health.maxHp}` : '';
      r.text(`state: ${state}${floorLabel}${roomLabel}${hpLabel}`, 12, 20, { size: 13, color: '#9aa' });
    }
  });
}
