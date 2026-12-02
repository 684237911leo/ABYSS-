import { STATES } from '../core/state-machine.js';

export function initWorldView({ bus, content }) {
  const { width, height } = content.world;
  bus.on('render:world', ({ r, state }) => {
    if (state !== STATES.SURFACE) return;
    for (let x = 0; x <= width; x += 100) r.line(x, 0, x, height, 'rgba(255,255,255,0.06)');
    for (let y = 0; y <= height; y += 100) r.line(0, y, width, y, 'rgba(255,255,255,0.06)');
    r.strokeRect(0, 0, width, height, '#5c6bc0', 3);
    for (const o of content.obstacles) r.rect(o.x, o.y, o.w, o.h, '#37474f');
  });
}
