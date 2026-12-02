import { STATES } from '../core/state-machine.js';

// Заглушка экранов: меню + строка состояния.
export function registerScreens({ bus }) {
  bus.on('tick', ({ state, input }) => {
    if (state === STATES.MENU && input.aPressed) bus.emit('ui:start');
  });

  bus.on('render:ui', ({ r, state }) => {
    if (state === STATES.MENU) {
      r.text('Заглушка меню', r.width / 2, r.height / 2 - 20, { size: 28, align: 'center' });
      r.text('Нажмите Пробел или кнопку A', r.width / 2, r.height / 2 + 20,
             { size: 16, align: 'center', color: '#9aa' });
    } else {
      r.text(`state: ${state}`, 12, 20, { size: 13, color: '#9aa' });
    }
  });
}
