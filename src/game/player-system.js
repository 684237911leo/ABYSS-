import { STATES } from '../core/state-machine.js';
import { moveAndCollide } from '../engine/collision.js';

export function initPlayerSystem({ bus, content }) {
  const def = content.entities.find((e) => e.role === 'player');
  const p = { x: def.spawn.x, y: def.spawn.y, w: def.size.w, h: def.size.h };
  const solids = content.obstacles;
  const { world } = content;

  // Игрок сообщает, за чем должна следить камера. Кто подписан — его дело.
  const emitCameraTarget = () =>
    bus.emit('camera:target', { x: p.x + p.w / 2, y: p.y + p.h / 2, world });

  bus.emit('player:moved', { ...p });
  emitCameraTarget();

  bus.on('tick', ({ dt, state, input }) => {
    if (state !== STATES.SURFACE) return;
    const dx = input.x * def.speed * dt;
    const dy = input.y * def.speed * dt;
    if (!dx && !dy) return;
    moveAndCollide(p, dx, dy, solids);
    p.x = Math.max(0, Math.min(p.x, world.width - p.w));
    p.y = Math.max(0, Math.min(p.y, world.height - p.h));
    bus.emit('player:moved', { ...p });
    emitCameraTarget();
  });

  bus.on('render:world', ({ r, state }) => {
    if (state !== STATES.SURFACE) return;
    r.rect(p.x, p.y, p.w, p.h, def.color);
  });
}
