import { STATES } from '../core/state-machine.js';

// Заглушка экранов: меню + строка состояния и текущей комнаты.
export function registerScreens({ bus, content }) {
  let currentRoom = content?.rooms?.[0] ?? null;

  bus.on('room:changed', (payload) => {
    if (payload) {
      currentRoom = { id: payload.id, type: payload.type };
    }
  });

  bus.on('tick', ({ state, input }) => {
    if (state === STATES.MENU && input.aPressed) bus.emit('ui:start');
  });

  bus.on('render:ui', ({ r, state }) => {
    if (state === STATES.MENU) {
      r.text('Заглушка меню', r.width / 2, r.height / 2 - 20, { size: 28, align: 'center' });
      r.text('Нажмите Пробел или кнопку A', r.width / 2, r.height / 2 + 20, { size: 16, align: 'center', color: '#9aa' });
    } else {
      const roomLabel = currentRoom ? ` | room: ${currentRoom.id} (${currentRoom.type})` : '';
      r.text(`state: ${state}${roomLabel}`, 12, 20, { size: 13, color: '#9aa' });
    }
  });
}
