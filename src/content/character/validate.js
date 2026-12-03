// Проверка модели персонажа: фигуры, материалы, слоты и экипировка.
// Чистые функции, без Canvas.

export const SLOTS = Object.freeze(['head', 'body', 'legs', 'feet', 'hand_main']);
const KINDS = Object.freeze(['rect', 'ellipse', 'capsule', 'polygon']);

export function validateCharacter(body, gear, loadout, palette) {
  const errors = [];
  const shapeIds = new Set(body.shapes.map((s) => s.id));
  const items = new Map(gear.items.map((g) => [g.id, g]));
  const ramps = palette?.ramps ?? {};

  for (const shape of body.shapes) {
    if (!KINDS.includes(shape.kind)) errors.push(`character.body.${shape.id}: неизвестная фигура «${shape.kind}»`);
    if (!ramps[shape.material]) errors.push(`character.body.${shape.id}: нет палитры «${shape.material}»`);
    if (shape.kind === 'polygon' && (!Array.isArray(shape.points) || shape.points.length < 3)) {
      errors.push(`character.body.${shape.id}: у многоугольника нужно не меньше 3 точек`);
    }
  }
  for (const d of body.details ?? []) {
    if (!ramps[d.material]) errors.push(`character.body.details.${d.id}: нет палитры «${d.material}»`);
  }

  for (const [slot, parts] of Object.entries(body.slots)) {
    if (!SLOTS.includes(slot)) errors.push(`character.body.slots: неизвестный слот «${slot}»`);
    for (const id of parts) {
      if (!shapeIds.has(id)) errors.push(`character.body.slots.${slot}: нет части «${id}»`);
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
      if (!ramps[layer.material]) errors.push(`gear.${item.id}: нет палитры «${layer.material}»`);
      if (layer.part !== undefined && !shapeIds.has(layer.part)) {
        errors.push(`gear.${item.id}: нет части «${layer.part}»`);
      }
      if (layer.part === undefined && !layer.rect) {
        errors.push(`gear.${item.id}: слой без части и без прямоугольника`);
      }
    }
  }
  return errors;
}
