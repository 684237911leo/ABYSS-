import { STATES } from '../core/state-machine.js';
import { createBody, stepBody } from './movement.js';

export function initPlayerSystem({ bus, content }) {
  const def = content.entities.find((e) => e.role === 'player');
  const initialRoom = content.rooms[0];
  const body = createBody({ x: def.spawn.x, y: def.spawn.y, w: def.size.w, h: def.size.h });
  const params = { speed: def.speed, ...def.movement };

  let solids = initialRoom.obstacles;
  let world = initialRoom.size;

  // Игрок сообщает, за чем должна следить камера. Кто подписан — его дело.
  const emitCameraTarget = () => bus.emit('camera:target', { x: body.x + body.w / 2, y: body.y + body.h / 2, world });
  const snapshot = () => ({ x: body.x, y: body.y, w: body.w, h: body.h, vy: body.vy, grounded: body.grounded });

  bus.on('room:changed', ({ room }) => {
    solids = room.obstacles;
    world = room.size;
    emitCameraTarget();
  });

  bus.on('player:spawn', ({ x, y, room }) => {
    if (room) {
      solids = room.obstacles;
      world = room.size;
    }
    body.x = x;
    body.y = y;
    body.vy = 0;
    body.grounded = false;
    body.coyote = 0;
    body.buffer = 0;
    emitCameraTarget();
    bus.emit('player:moved', snapshot());
  });

  bus.emit('player:moved', snapshot());
  emitCameraTarget();

  bus.on('tick', ({ dt, state, input }) => {
    if (state !== STATES.SURFACE) return;
    const { x, y } = body;
    const ev = stepBody(body, input, params, solids, world, dt);
    if (ev.jumped) bus.emit('player:jumped', snapshot());
    if (ev.landed) bus.emit('player:landed', snapshot());
    if (body.x !== x || body.y !== y) {
      bus.emit('player:moved', snapshot());
      emitCameraTarget();
    }
  });

  bus.on('render:world', ({ r, state }) => {
    if (state !== STATES.SURFACE) return;
    r.rect(body.x, body.y, body.w, body.h, def.color);
  });
}
