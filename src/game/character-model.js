// Сборка спрайта персонажа: тело + надетые вещи → слои клеток → пиксели.
// Чистые функции, без Canvas. Canvas создаётся в renderer / player-system.
import { rasterize, dilateCells, renderSprite } from '../engine/pixel-sprite.js';

// Порядок отрисовки надетых вещей поверх тела.
const GEAR_ORDER = ['legs', 'body', 'head', 'feet', 'hand_main'];

// Слои тела в порядке из body.json; позже слои перекрывают ранние.
export function bodyLayers(body) {
  const shapes = body.shapes.map((s) => ({ id: s.id, mat: s.material, cells: rasterize(s) }));
  const details = (body.details ?? []).map((d) => ({ id: d.id, mat: d.material, cells: d.cells }));
  return [...shapes, ...details];
}

// Слои надетых вещей. grow — расширение фигуры части на n клеток (одежда «+1 px»).
export function gearLayers(body, gear, loadout) {
  const items = new Map(gear.items.map((g) => [g.id, g]));
  const shapes = new Map(body.shapes.map((s) => [s.id, s]));
  const layers = [];
  for (const slot of GEAR_ORDER) {
    const itemId = loadout?.[slot];
    if (!itemId) continue;
    const item = items.get(itemId);
    if (!item) continue;
    for (const layer of item.layers) {
      if (layer.rect) {
        const r = layer.rect;
        const cells = [];
        for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) cells.push([x, y]);
        layers.push({ mat: layer.material, cells });
        continue;
      }
      const shape = shapes.get(layer.part);
      let cells = dilateCells(rasterize(shape), layer.grow ?? 0);
      if (layer.cut) {
        const c = layer.cut;
        cells = cells.filter(([x, y]) => !(x >= c.x && x < c.x + c.w && y >= c.y && y < c.y + c.h));
      }
      layers.push({ mat: layer.material, cells });
    }
  }
  return layers;
}

// Готовый спрайт: { width, height, rgba }. Пересобирается только при смене экипировки.
export function buildSprite(body, gear, loadout, palette) {
  const layers = [...bodyLayers(body), ...gearLayers(body, gear, loadout)];
  return renderSprite(layers, palette, body.width, body.height);
}

// Превращает готовый спрайт в canvas (DOM, только в браузере).
export function makeSpriteCanvas(sprite) {
  const c = document.createElement('canvas');
  c.width = sprite.width;
  c.height = sprite.height;
  c.getContext('2d').putImageData(new ImageData(sprite.rgba, sprite.width, sprite.height), 0, 0);
  return c;
}

// Рисует спрайт по низу и центру коллайдера игрока; зеркалит при развороте.
export function drawSprite(r, box, facing, sprite, canvas) {
  const x = box.x + box.w / 2 - sprite.width / 2;
  const y = box.y + box.h - sprite.height;
  r.image(canvas, x, y, sprite.width, sprite.height, facing < 0);
}
