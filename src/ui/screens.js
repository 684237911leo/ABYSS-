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

  // Меню: «Старт» или «Комната» (режим разработчика). Джойстик — выбор, A/B — подтверждение.
  const pool = content?.roomTemplates ?? [];
  let view = 'main';
  let menuIndex = 0;
  let roomIndex = 0;
  let prevX = 0;
  let prevY = 0;

  bus.on('tick', ({ state, input }) => {
    if (state !== STATES.MENU) return;
    const up = input.y <= -0.6 && prevY > -0.6;
    const down = input.y >= 0.6 && prevY < 0.6;
    const left = input.x <= -0.6 && prevX > -0.6;
    const right = input.x >= 0.6 && prevX < 0.6;
    prevX = input.x;
    prevY = input.y;
    const select = Boolean(input.jumpPressed || input.attackPressed);

    if (view === 'main') {
      if (up || down) menuIndex = 1 - menuIndex;
      if (select) {
        if (menuIndex === 0) bus.emit('ui:start');
        else view = 'rooms';
      }
      return;
    }

    if (pool.length === 0) return;
    if (left) roomIndex = (roomIndex - 1 + pool.length) % pool.length;
    if (right) roomIndex = (roomIndex + 1) % pool.length;
    if (up || down) {
      view = 'main';
      return;
    }
    if (select) {
      bus.emit('dev:loadRoom', { id: pool[roomIndex].id });
      bus.emit('ui:start');
    }
  });

  bus.on('render:ui', ({ r, state }) => {
    if (state === STATES.MENU) {
      const cx = r.width / 2;
      const cy = r.height / 2;
      if (view === 'main') {
        r.text('ABYSS', cx, cy - 60, { size: 28, align: 'center' });
        const items = ['Старт', 'Комната (разработчик)'];
        items.forEach((label, i) => {
          const sel = i === menuIndex;
          r.text(`${sel ? '▶ ' : '  '}${label}`, cx, cy - 10 + i * 30, { size: 18, align: 'center', color: sel ? '#fff' : '#9aa' });
        });
        r.text('Джойстик — выбор, кнопка A или B — подтвердить', cx, cy + 80, { size: 13, align: 'center', color: '#667' });
      } else {
        r.text('Выбор комнаты', cx, cy - 120, { size: 22, align: 'center' });
        const windowSize = 9;
        const start = Math.max(0, Math.min(roomIndex - Math.floor(windowSize / 2), pool.length - windowSize));
        pool.slice(Math.max(0, start), start + windowSize).forEach((tpl, k) => {
          const i = Math.max(0, start) + k;
          const sel = i === roomIndex;
          const label = `${tpl.id}  (${tpl.type}, ${tpl.size.width}×${tpl.size.height})`;
          r.text(`${sel ? '▶ ' : '  '}${label}`, cx, cy - 80 + k * 22, { size: 15, align: 'center', color: sel ? '#fff' : '#9aa' });
        });
        r.text('Влево/вправо — выбор, A/B — играть, вверх/вниз — назад', cx, cy + 130, { size: 13, align: 'center', color: '#667' });
      }
    } else {
      const floorLabel = ` | floor: ${currentDepth}`;
      const roomLabel = currentRoom ? ` | room: ${currentRoom.id} (${currentRoom.type})` : '';
      const hpLabel = health ? ` | hp: ${health.hp}/${health.maxHp}` : '';
      r.text(`state: ${state}${floorLabel}${roomLabel}${hpLabel}`, 12, 20, { size: 13, color: '#9aa' });
    }
  });
}
