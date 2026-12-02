export const CONTENT_SCHEMA_VERSION = 3;

export const ROOM_TYPES = Object.freeze(['combat', 'trap', 'puzzle', 'safe']);

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const num = (v, min = -Infinity) => typeof v === 'number' && Number.isFinite(v) && v >= min;
const positive = (v) => num(v) && v > 0;

// Параметры движения платформера. Окна допуска — в секундах, разумный предел 1 с.
const MOVEMENT_RULES = {
  gravity:      { ok: positive,                   hint: 'число > 0 (px/с²)' },
  maxFallSpeed: { ok: positive,                   hint: 'число > 0 (px/с)' },
  jumpSpeed:    { ok: positive,                   hint: 'число > 0 (px/с)' },
  coyoteTime:   { ok: (v) => num(v, 0) && v <= 1, hint: 'число от 0 до 1 (с)' },
  jumpBuffer:   { ok: (v) => num(v, 0) && v <= 1, hint: 'число от 0 до 1 (с)' },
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

// Прямоугольник {x, y, w, h} целиком внутри области [0..W] x [0..H].
const insideBounds = (r, W, H) => r.x >= 0 && r.y >= 0 && r.x + r.w <= W && r.y + r.h <= H;

function validateRect(r, path, W, H, sizeOk, err, label = 'прямоугольник') {
  const ok = isObj(r) && num(r.x) && num(r.y) && num(r.w, 1) && num(r.h, 1);
  if (!ok) {
    err(path, 'ожидалось {x, y, w>0, h>0}');
    return false;
  }
  if (sizeOk && !insideBounds(r, W, H)) {
    err(path, `${label} (x=${r.x}, y=${r.y}, ${r.w}×${r.h}) выходит за границы комнаты ${W}×${H}`);
    return false;
  }
  return true;
}

function validateRoom(room, index, roomIds, prevRoom, err) {
  const p = `rooms[${index}]`;
  if (!isObj(room)) {
    err(p, 'ожидался объект комнаты');
    return;
  }

  if (typeof room.id !== 'string' || !room.id) {
    err(`${p}.id`, 'ожидалась непустая строка');
  } else if (roomIds.has(room.id)) {
    err(`${p}.id`, `дубликат "${room.id}"`);
  } else {
    roomIds.add(room.id);
  }

  if (!ROOM_TYPES.includes(room.type)) {
    err(`${p}.type`, `ожидалось одно из [${ROOM_TYPES.join(', ')}], получено ${JSON.stringify(room.type)}`);
  }

  let sizeOk = false;
  if (!isObj(room.size)) {
    err(`${p}.size`, 'обязательный объект {width, height}');
  } else {
    for (const k of ['width', 'height']) {
      if (!num(room.size[k], 1)) err(`${p}.size.${k}`, 'ожидалось число > 0');
    }
    sizeOk = num(room.size.width, 1) && num(room.size.height, 1);
  }
  const W = sizeOk ? room.size.width : 0;
  const H = sizeOk ? room.size.height : 0;

  const entryOk = room.entry !== undefined
    ? validateRect(room.entry, `${p}.entry`, W, H, sizeOk, err, 'точка входа')
    : (err(`${p}.entry`, 'обязательная точка входа {x, y, w>0, h>0}'), false);

  if (room.exit !== undefined) {
    validateRect(room.exit, `${p}.exit`, W, H, sizeOk, err, 'точка выхода');
  } else {
    err(`${p}.exit`, 'обязательная точка выхода {x, y, w>0, h>0}');
  }

  if (room.ladder !== undefined) {
    validateRect(room.ladder, `${p}.ladder`, W, H, sizeOk, err, 'лестница');
    if (index === 0) {
      err(`${p}.ladder`, 'лестница наверх недопустима в первой комнате последовательности');
    }
  }

  if (prevRoom && isObj(prevRoom.exit) && entryOk) {
    if (room.entry.x !== prevRoom.exit.x || room.entry.y !== prevRoom.exit.y) {
      err(
        `${p}.entry`,
        `точка входа (${room.entry.x}, ${room.entry.y}) не стыкуется с выходом предыдущей комнаты "${prevRoom.id}" (${prevRoom.exit.x}, ${prevRoom.exit.y})`
      );
    }
  }

  if (!Array.isArray(room.obstacles)) {
    err(`${p}.obstacles`, 'обязательный массив');
  } else {
    room.obstacles.forEach((o, i) => {
      validateRect(o, `${p}.obstacles[${i}]`, W, H, sizeOk, err, 'препятствие');
    });
  }
}

// Возвращает массив человекочитаемых ошибок; пустой массив = данные валидны.
export function validateContent(d) {
  const errors = [];
  const err = (path, msg) => errors.push(`${path}: ${msg}`);

  if (!isObj(d)) return ['<корень>: ожидался объект'];

  if (d.schemaVersion !== CONTENT_SCHEMA_VERSION) {
    err('schemaVersion', `ожидалось ${CONTENT_SCHEMA_VERSION}, получено ${JSON.stringify(d.schemaVersion)}`);
  }

  if (!Array.isArray(d.entities)) {
    err('entities', 'обязательный массив');
  } else {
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
    });
    if (players !== 1) err('entities', `нужна ровно одна сущность с role="player", найдено ${players}`);
  }

  if (!Array.isArray(d.rooms) || d.rooms.length === 0) {
    err('rooms', 'ожидался непустой массив шаблонов комнат');
  } else {
    const roomIds = new Set();
    d.rooms.forEach((room, i) => {
      validateRoom(room, i, roomIds, i > 0 ? d.rooms[i - 1] : null, err);
    });
  }

  return errors;
}
