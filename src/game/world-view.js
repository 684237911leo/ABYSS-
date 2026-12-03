import { STATES } from '../core/state-machine.js';
import { ROOM_BACKGROUNDS } from '../assets/backgrounds.js';
import { buildParallax, drawParallax, drawCrystal } from './parallax.js';
import { drawIslands } from './island-art.js';

// Слои параллакса строятся один раз на комнату.
const parallaxByRoom = new WeakMap();
function getParallax(room) {
  if (!parallaxByRoom.has(room)) parallaxByRoom.set(room, buildParallax(room));
  return parallaxByRoom.get(room);
}

// Картинки фонов загружаются один раз по ключу; пока не готовы, рисуется запасной цвет.
const bgImages = new Map();
function backgroundImage(key) {
  if (!key || !ROOM_BACKGROUNDS[key]) return null;
  if (!bgImages.has(key)) {
    const img = new Image();
    img.src = ROOM_BACKGROUNDS[key];
    bgImages.set(key, img);
  }
  return bgImages.get(key);
}

export function initWorldView({ bus, content }) {
  let room = content.rooms[0];
  // Отладка: прямоугольники коллизий видны по умолчанию, кнопка «КОЛ» их прячет и показывает.
  let showCollisions = true;
  bus.on('debug:toggleCollisions', () => {
    showCollisions = !showCollisions;
  });

  bus.on('room:changed', (payload) => {
    if (payload?.room) room = payload.room;
  });

  bus.on('render:world', ({ r, state, camera }) => {
    if (state !== STATES.SURFACE || !room) return;
    const { width, height } = room.size;

    // Фон комнаты и лёгкая сетка для ощущения движения камеры.
    r.rect(0, 0, width, height, '#131722');
    let drawn = false;
    if (room.parallax) {
      drawParallax(r, getParallax(room), camera?.x ?? 0, width, height);
      drawn = true;
    } else {
      drawn = r.image(backgroundImage(room.background), 0, 0, width, height);
    }
    for (const d of room.decor ?? []) {
      if (d.type === 'crystal') drawCrystal(r, d, performance.now() / 1000);
    }
    if (!drawn) {
      for (let x = 0; x <= width; x += 80) r.line(x, 0, x, height, '#1b2030');
      for (let y = 0; y <= height; y += 80) r.line(0, y, width, y, '#1b2030');
    }

    // Границы комнаты.
    r.strokeRect(0, 0, width, height, '#323a4e', 3);

    // Точка входа (слева/в начале).
    if (room.entry) {
      const e = room.entry;
      r.rect(e.x, e.y, e.w, e.h, 'rgba(102, 187, 106, 0.22)');
      r.strokeRect(e.x, e.y, e.w, e.h, '#66bb6a', 2);
    }

    // Точка выхода в следующую комнату (отсутствует в комнатах типа "descent").
    if (room.exit) {
      const ex = room.exit;
      r.rect(ex.x, ex.y, ex.w, ex.h, 'rgba(66, 165, 245, 0.22)');
      r.strokeRect(ex.x, ex.y, ex.w, ex.h, '#42a5f5', 2);
    }

    // Лестница наверх (обратный переход в предыдущую комнату).
    if (room.ladder) {
      const ld = room.ladder;
      r.rect(ld.x, ld.y, ld.w, ld.h, 'rgba(255, 202, 40, 0.2)');
      r.strokeRect(ld.x, ld.y, ld.w, ld.h, '#ffca28', 2);
      for (let ry = ld.y + 16; ry < ld.y + ld.h; ry += 20) {
        r.line(ld.x + 4, ry, ld.x + ld.w - 4, ry, '#ffca28', 2);
      }
    }

    // Лестница вниз на следующий этаж (только в комнатах типа "descent").
    if (room.descent) {
      const ds = room.descent;
      r.rect(ds.x, ds.y, ds.w, ds.h, 'rgba(239, 83, 80, 0.24)');
      r.strokeRect(ds.x, ds.y, ds.w, ds.h, '#ef5350', 2);
      for (let ry = ds.y + 16; ry < ds.y + ds.h; ry += 20) {
        r.line(ds.x + 4, ry, ds.x + ds.w - 4, ry, '#ef5350', 2);
      }
    }

    // Препятствия и платформы (коллизии). Можно скрыть кнопкой «КОЛ».
    // Острова-картинки рисуются всегда; контуры коллизий — только в режиме «КОЛ».
    if (room.parallax) drawIslands(r, room);
    if (showCollisions) {
      for (const o of room.obstacles || []) {
        if (!room.parallax) r.rect(o.x, o.y, o.w, o.h, '#2a3142');
        r.strokeRect(o.x, o.y, o.w, o.h, '#454f69', 1.5);
      }
    }
  });
}
