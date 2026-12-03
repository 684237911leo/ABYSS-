// Визуал платформ: каждое препятствие запекается в пиксельный «остров» (трава, почва, камень).
// Это только картинка: коллизии (AABB) не меняются.
import { hashSeed, rng, makeCanvas } from './parallax.js';

const CELL = 2; // 1 клетка спрайта = 2 px мира

function pick(rand, list) {
  return list[Math.floor(rand() * list.length)];
}

// Тонкие плиты (h < 100) сужаются книзу; пол (толстый блок) остаётся прямоугольным.
export function buildIsland(o, seed) {
  const rand = rng(seed);
  const cols = Math.ceil(o.w / CELL);
  const bodyRows = Math.ceil(o.h / CELL);
  const topPad = 3; // место для травинок над верхней гранью
  const rows = bodyRows + topPad;
  const c = makeCanvas(cols, rows);
  const g = c.getContext('2d');
  const thin = o.h < 100;

  for (let x = 0; x < cols; x++) {
    // Неровная верхняя и нижняя кромка по детерминированному шуму (сумма синусов).
    const wave = Math.round(Math.sin(x * 0.45 + seed) * 0.8 + Math.sin(x * 1.1 + seed * 0.3) * 0.5);
    const top = topPad + Math.max(0, wave);
    const bottomWave = Math.round(Math.sin(x * 0.7 + seed * 0.5) * 1.2);
    for (let y = top; y < rows + 0 && y < bodyRows + topPad + Math.max(0, bottomWave); y++) {
      const r = y - top; // глубина от верхней грани
      if (thin) {
        const inset = Math.floor(Math.max(0, r - 1) * 0.5);
        if (x < inset || x >= cols - inset) continue;
      }
      let color;
      if (r === 0) color = pick(rand, ['#76b041', '#5a8f3d', '#8fc85a']);
      else if (r <= 2) color = pick(rand, ['#5a8f3d', '#4c7d33']);
      else if (r <= 7) color = rand() < 0.12 ? '#3f2a1c' : pick(rand, ['#6e4730', '#543422']);
      else {
        const depthShade = Math.min(1, (r - 7) / 12);
        color = depthShade > 0.5 && rand() < 0.5 ? '#3d424d' : pick(rand, ['#525866', '#474d5a']);
      }
      g.fillStyle = color;
      g.fillRect(x, y, 1, 1);
    }
    // Травинки над верхней гранью (~40% колонок).
    if (rand() < 0.4) {
      g.fillStyle = pick(rand, ['#76b041', '#8fc85a']);
      const len = 1 + Math.floor(rand() * 3);
      g.fillRect(x, top - len, 1, len);
    }
  }
  return { canvas: c, cols, rows, topPad };
}

const cache = new WeakMap();
export function drawIslands(r, room) {
  if (!cache.has(room)) {
    const list = (room.obstacles ?? []).map((o, i) => ({
      o,
      art: buildIsland(o, hashSeed(`${room.id}:${i}`)),
    }));
    cache.set(room, list);
  }
  for (const { o, art } of cache.get(room)) {
    // Спрайт растягивается на исходный размер препятствия по ширине, высота — по клеткам.
    const drawH = art.rows * CELL;
    r.image(art.canvas, o.x, o.y - art.topPad * CELL, art.cols * CELL, drawH);
  }
}
