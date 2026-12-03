// Модель персонажа: тело из частей + слои экипировки. Чистые функции, без Canvas.
// Проверка данных — в src/content/character/validate.js.
// Координаты частей — относительные к левому верхнему углу модели (width x height).

// Порядок отрисовки надетых вещей (сверху вниз по слоям): штаны, тело, голова, сапоги, оружие.
const GEAR_ORDER = ['legs', 'body', 'head', 'feet', 'hand_main'];

// Список прямоугольников для отрисовки: сначала тело, потом надетые вещи в фиксированном порядке.
export function buildDrawList(body, gear, loadout) {
  const items = new Map(gear.items.map((g) => [g.id, g]));
  const parts = new Map(body.parts.map((p) => [p.id, p]));
  const list = body.parts.map((p) => ({ x: p.x, y: p.y, w: p.w, h: p.h, color: p.color }));

  for (const slot of GEAR_ORDER) {
    const itemId = loadout?.[slot];
    if (!itemId) continue;
    const item = items.get(itemId);
    if (!item) continue;
    for (const layer of item.layers) {
      if (layer.rect) {
        list.push({ ...layer.rect, color: layer.color });
        continue;
      }
      const p = parts.get(layer.part);
      const g = layer.grow ?? 0;
      list.push({ x: p.x - g, y: p.y - g, w: p.w + g * 2, h: p.h + g * 2, color: layer.color });
    }
  }
  return list;
}

// Рисует модель, привязанную к низу и центру коллайдера игрока; зеркалится при развороте.
export function drawCharacter(r, box, facing, body, drawList) {
  const baseX = box.x + box.w / 2 - body.width / 2;
  const baseY = box.y + box.h - body.height;
  for (const d of drawList) {
    const x = facing >= 0 ? baseX + d.x : baseX + body.width - d.x - d.w;
    r.rect(x, baseY + d.y, d.w, d.h, d.color);
  }
}
