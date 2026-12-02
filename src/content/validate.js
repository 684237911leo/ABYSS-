export const CONTENT_SCHEMA_VERSION = 2;

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const num = (v, min = -Infinity) => typeof v === 'number' && Number.isFinite(v) && v >= min;
const positive = (v) => num(v) && v > 0;

// Параметры движения платформера. Окна допуска — в секундах, разумный предел 1 с.
const MOVEMENT_RULES = {
  gravity:      { ok: positive,                          hint: 'число > 0 (px/с²)' },
  maxFallSpeed: { ok: positive,                          hint: 'число > 0 (px/с)' },
  jumpSpeed:    { ok: positive,                          hint: 'число > 0 (px/с)' },
  coyoteTime:   { ok: (v) => num(v, 0) && v <= 1,        hint: 'число от 0 до 1 (с)' },
  jumpBuffer:   { ok: (v) => num(v, 0) && v <= 1,        hint: 'число от 0 до 1 (с)' },
};

function validateMovement(m, path, err) {
  if (!isObj(m)) return err(path, `обязательный объект {${Object.keys(MOVEMENT_RULES).join(', ')}}`);
  for (const [k, rule] of Object.entries(MOVEMENT_RULES)) {
    if (!rule.ok(m[k])) err(`${path}.${k}`, `ожидалось ${rule.hint}, получено ${JSON.stringify(m[k])}`);
  }
  for (const k of Object.keys(m)) {
    if (!(k in MOVEMENT_RULES)) err(`${path}.${k}`, 'неизвестный параметр движения');
  }
}

// Прямоугольник {x, y, w, h} целиком внутри мира [0..W] x [0..H].
const insideWorld = (r, W, H) => r.x >= 0 && r.y >= 0 && r.x + r.w <= W && r.y + r.h <= H;

// Возвращает массив человекочитаемых ошибок; пустой массив = данные валидны.
export function validateContent(d) {
  const errors = [];
  const err = (path, msg) => errors.push(`${path}: ${msg}`);

  if (!isObj(d)) return ['<корень>: ожидался объект'];

  if (d.schemaVersion !== CONTENT_SCHEMA_VERSION) {
    err('schemaVersion', `ожидалось ${CONTENT_SCHEMA_VERSION}, получено ${JSON.stringify(d.schemaVersion)}`);
  }

  let worldOk = false;
  if (!isObj(d.world)) err('world', 'обязательный объект {width, height}');
  else {
    for (const k of ['width', 'height']) if (!num(d.world[k], 1)) err(`world.${k}`, 'ожидалось число > 0');
    worldOk = num(d.world.width, 1) && num(d.world.height, 1);
  }
  const W = worldOk ? d.world.width : 0;
  const H = worldOk ? d.world.height : 0;

  if (!Array.isArray(d.entities)) err('entities', 'обязательный массив');
  else {
    const ids = new Set();
    let players = 0;
    d.entities.forEach((en, i) => {
      const p = `entities[${i}]`;
      if (!isObj(en)) return err(p, 'ожидался объект');
      if (typeof en.id !== 'string' || !en.id) err(`${p}.id`, 'ожидалась непустая строка');
      else if (ids.has(en.id)) err(`${p}.id`, `дубликат "${en.id}"`);
      else ids.add(en.id);
      if (typeof en.role !== 'string') err(`${p}.role`, 'ожидалась строка');
      if (en.role === 'player') players++;
      const sizeOk = isObj(en.size) && num(en.size.w, 1) && num(en.size.h, 1);
      if (!sizeOk) err(`${p}.size`, 'ожидалось {w, h} > 0');
      if (!num(en.speed, 0)) err(`${p}.speed`, 'ожидалось число ≥ 0');
      if (en.role === 'player' || en.movement !== undefined) validateMovement(en.movement, `${p}.movement`, err);
      if (typeof en.color !== 'string') err(`${p}.color`, 'ожидалась строка');
      const spawnOk = isObj(en.spawn) && num(en.spawn.x) && num(en.spawn.y);
      if (!spawnOk) err(`${p}.spawn`, 'ожидалось {x, y}');

      // Спавн игрока (с учётом его размера) должен лежать внутри мира.
      if (en.role === 'player' && worldOk && sizeOk && spawnOk &&
          !insideWorld({ x: en.spawn.x, y: en.spawn.y, w: en.size.w, h: en.size.h }, W, H)) {
        err(`${p}.spawn`,
          `игрок (x=${en.spawn.x}, y=${en.spawn.y}, ${en.size.w}×${en.size.h}) выходит за границы мира ${W}×${H}`);
      }
    });
    if (players !== 1) err('entities', `нужна ровно одна сущность с role="player", найдено ${players}`);
  }

  if (!Array.isArray(d.obstacles)) err('obstacles', 'обязательный массив');
  else d.obstacles.forEach((o, i) => {
    const ok = isObj(o) && num(o.x) && num(o.y) && num(o.w, 1) && num(o.h, 1);
    if (!ok) return err(`obstacles[${i}]`, 'ожидалось {x, y, w>0, h>0}');
    if (worldOk && !insideWorld(o, W, H)) {
      err(`obstacles[${i}]`,
        `прямоугольник (x=${o.x}, y=${o.y}, ${o.w}×${o.h}) выходит за границы мира ${W}×${H}`);
    }
  });

  return errors;
}
