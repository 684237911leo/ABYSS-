// Проверка модели персонажа: части, слоты, экипировка.
// Чистые функции, без Canvas.

export const SLOTS = Object.freeze(['head', 'body', 'legs', 'feet', 'hand_main']);

export function validateCharacter(body, gear, loadout) {
  const errors = [];
  const partIds = new Set(body.parts.map((p) => p.id));
  const items = new Map(gear.items.map((g) => [g.id, g]));

  for (const [slot, parts] of Object.entries(body.slots)) {
    if (!SLOTS.includes(slot)) errors.push(`character.body.slots: неизвестный слот «${slot}»`);
    for (const id of parts) {
      if (!partIds.has(id)) errors.push(`character.body.slots.${slot}: нет части «${id}»`);
    }
  }

  for (const [slot, itemId] of Object.entries(loadout || {})) {
    if (!SLOTS.includes(slot)) {
      errors.push(`loadout: неизвестный слот «${slot}»`);
      continue;
    }
    if (itemId === null) continue;
    const item = items.get(itemId);
    if (!item) {
      errors.push(`loadout.${slot}: нет предмета «${itemId}»`);
      continue;
    }
    if (item.slot !== slot) errors.push(`loadout.${slot}: предмет «${itemId}» для слота «${item.slot}»`);
  }

  for (const item of gear.items) {
    if (!SLOTS.includes(item.slot)) errors.push(`gear.${item.id}: неизвестный слот «${item.slot}»`);
    for (const layer of item.layers) {
      if (layer.part !== undefined && !partIds.has(layer.part)) {
        errors.push(`gear.${item.id}: нет части «${layer.part}»`);
      }
      if (layer.part === undefined && !layer.rect) {
        errors.push(`gear.${item.id}: слой без части и без прямоугольника`);
      }
    }
  }
  return errors;
}

