import { STATES } from '../core/state-machine.js';

export function initWorldView({ bus, content }) {
  let room = content.rooms[0];

  bus.on('room:changed', (payload) => {
    if (payload?.room) room = payload.room;
  });

  bus.on('render:world', ({ r, state }) => {
    if (state !== STATES.SURFACE || !room) return;
    const { width, height } = room.size;

    for (let x = 0; x <= width; x += 100) r.line(x, 0, x, height, 'rgba(255,255,255,0.06)');
    for (let y = 0; y <= height; y += 100) r.line(0, y, width, y, 'rgba(255,255,255,0.06)');
    r.strokeRect(0, 0, width, height, '#5c6bc0', 3);

    for (const o of room.obstacles) {
      r.rect(o.x, o.y, o.w, o.h, '#37474f');
    }

    if (room.entry) {
      r.rect(room.entry.x, room.entry.y, room.entry.w, room.entry.h, 'rgba(79, 195, 247, 0.25)');
      r.strokeRect(room.entry.x, room.entry.y, room.entry.w, room.entry.h, '#4fc3f7', 2);
    }

    if (room.exit) {
      r.rect(room.exit.x, room.exit.y, room.exit.w, room.exit.h, 'rgba(102, 187, 106, 0.25)');
      r.strokeRect(room.exit.x, room.exit.y, room.exit.w, room.exit.h, '#66bb6a', 2);
    }

    if (room.ladder) {
      r.rect(room.ladder.x, room.ladder.y, room.ladder.w, room.ladder.h, 'rgba(255, 202, 40, 0.22)');
      r.strokeRect(room.ladder.x, room.ladder.y, room.ladder.w, room.ladder.h, '#ffca28', 2);
      for (let y = room.ladder.y + 12; y < room.ladder.y + room.ladder.h; y += 14) {
        r.line(room.ladder.x, y, room.ladder.x + room.ladder.w, y, '#ffca28', 2);
      }
    }
  });
}
