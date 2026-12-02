import { STATES } from '../core/state-machine.js';

// Заглушка экранов: меню + строка состояния, текущей комнаты и здоровья игрока.
export function registerScreens({ bus, content }) {
  const playerDef = content?.entities?.find((e) => e.role === 'player');
  let currentRoom = content?.rooms?.[0] ?? null;
  let health = playerDef ? { hp: playerDef.health, maxHp: playerDef.health } : null;

  bus.on('room:changed', (payload) => {
    if (payload) {
      currentRoom = { id: payload.id, type: payload.type };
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
      const roomLabel = currentRoom ? ` | room: ${currentRoom.id} (${currentRoom.type})` : '';
      const hpLabel = health ? ` | hp: ${health.hp}/${health.maxHp}` : '';
      r.text(`state: ${state}${roomLabel}${hpLabel}`, 12, 20, { size: 13, color: '#9aa' });
    }
  });
}
