export const CONTENT_SCHEMA_VERSION = 5;

// Допуск до края комнаты, в пределах которого стоит вход (слева) или выход (справа).
export const STITCH_EDGE = 100;

export const ROOM_TYPES = Object.freeze(['combat', 'trap', 'puzzle', 'safe', 'descent']);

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

const ATTACK_RULES = {
  range:    { ok: positive,         hint: 'число > 0 (px)' },
  height:   { ok: positive,         hint: 'число > 0 (px)' },
  duration: { ok: positive,         hint: 'число > 0 (с)' },
  cooldown: { ok: (v) => num(v, 0), hint: 'число ≥ 0 (с)' },
  damage:   { ok: positive,         hint: 'число > 0' },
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

function validateAttack(a, path, err) {
  if (!isObj(a)) return err(path, `обязательный объект {${Object.keys(ATTACK_RULES).join(', ')}}`);
  for (const [k, rule] of Object.entries(ATTACK_RULES)) {
    if (!rule.ok(a[k])) err(`${path}.${k}`, `ожидалось ${rule.hint}, получено ${JSON.stringify(a[k])}`);
  }
  for (const k of Object.keys(a)) {
    if (!(k in ATTACK_RULES)) err(`${path}.${k}`, 'неизвестный параметр атаки');
  }
}

function validateEnemyDefs(enemies, err) {
  const map = new Map();
  if (!Array.isArray(enemies)) {
    err('enemies', 'обязательный массив описаний врагов');
    return map;
  }

  enemies.forEach((en, i) => {
    const p = `enemies[${i}]`;
    if (!isObj(en)) {
      err(p, 'ожидался объект описания врага');
      return;
    }

    if (typeof en.id !== 'string' || !en.id) {
      err(`${p}.id`, 'ожидалась непустая строка');
    } else if (map.has(en.id)) {
      err(`${p}.id`, `дубликат "${en.id}"`);
    } else {
      map.set(en.id, en);
    }

    if (!positive(en.health)) {
      err(`${p}.health`, `ожидалось число > 0, получено ${JSON.stringify(en.health)}`);
    }
    if (!num(en.speed, 0)) {
      err(`${p}.speed`, 'ожидалось число ≥ 0');
    }
    if (!num(en.damage, 0)) {
      err(`${p}.damage`, 'ожидалось число ≥ 0');
    }
    if (!isObj(en.size) || !num(en.size.w, 1) || !num(en.size.h, 1)) {
      err(`${p}.size`, 'ожидалось {w, h} > 0');
    }
    if (typeof en.color !== 'string' || !en.color) {
      err(`${p}.color`, 'ожидалась непустая строка');
    }
    if (en.invulnTime !== undefined && !num(en.invulnTime, 0)) {
      err(`${p}.invulnTime`, 'ожидалось число ≥ 0');
    }
  });

  return map;
}

function validateGeneration(gen, enemyMap, err) {
  if (!isObj(gen)) {
    err('generation', 'обязательный объект параметров генерации');
    return;
  }

  if (!isObj(gen.roomTypeWeights)) {
    err('generation.roomTypeWeights', 'обязательный объект весов типов комнат');
  } else {
    let totalWeight = 0;
    for (const [type, weight] of Object.entries(gen.roomTypeWeights)) {
      if (!ROOM_TYPES.includes(type)) {
        err(`generation.roomTypeWeights.${type}`, `неизвестный тип комнаты "${type}"`);
      } else if (!num(weight, 0)) {
        err(`generation.roomTypeWeights.${type}`, `ожидался вес ≥ 0, получено ${JSON.stringify(weight)}`);
      } else {
        totalWeight += weight;
      }
    }
    for (const type of ROOM_TYPES) {
      if (!(type in gen.roomTypeWeights)) {
        err(`generation.roomTypeWeights.${type}`, `отсутствует вес для типа комнаты "${type}"`);
      }
    }
    if (totalWeight <= 0) {
      err('generation.roomTypeWeights', 'сумма весов типов комнат должна быть > 0');
    }
  }

  if (gen.minRoomsBeforeDescent !== undefined && (!Number.isInteger(gen.minRoomsBeforeDescent) || gen.minRoomsBeforeDescent < 1)) {
    err('generation.minRoomsBeforeDescent', 'ожидалось целое число ≥ 1');
  }

  if (gen.ladderChance !== undefined && (!num(gen.ladderChance, 0) || gen.ladderChance > 1)) {
    err('generation.ladderChance', 'ожидалось число от 0 до 1');
  }

  if (gen.enemySpawn !== undefined) {
    const es = gen.enemySpawn;
    if (!isObj(es)) {
      err('generation.enemySpawn', 'ожидался объект настроек спавна врагов');
      return;
    }
    if (es.weights !== undefined) {
      if (!isObj(es.weights)) {
        err('generation.enemySpawn.weights', 'ожидался объект весов врагов');
      } else {
        for (const [enemyId, w] of Object.entries(es.weights)) {
          if (!enemyMap.has(enemyId)) {
            err(`generation.enemySpawn.weights.${enemyId}`, `неизвестный тип врага "${enemyId}"`);
          }
          if (!num(w, 0)) {
            err(`generation.enemySpawn.weights.${enemyId}`, 'ожидался вес ≥ 0');
          }
        }
      }
    }
    if (es.countByRoomType !== undefined) {
      if (!isObj(es.countByRoomType)) {
        err('generation.enemySpawn.countByRoomType', 'ожидался объект диапазонов количества врагов');
      } else {
        for (const [type, range] of Object.entries(es.countByRoomType)) {
          if (!ROOM_TYPES.includes(type)) {
            err(`generation.enemySpawn.countByRoomType.${type}`, `неизвестный тип комнаты "${type}"`);
            continue;
          }
          if (!isObj(range) || !Number.isInteger(range.min) || !Number.isInteger(range.max) || range.min < 0 || range.max < range.min) {
            err(`generation.enemySpawn.countByRoomType.${type}`, 'ожидалось {min, max} целых чисел 0 ≤ min ≤ max');
          }
        }
      }
    }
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

export function validateRoom(room, index, roomIds, prevRoom, enemyMap, err, options = {}) {
  const { prefix = 'rooms', isSequence = true } = options;
  const p = `${prefix}[${index}]`;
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

  const isDescent = room.type === 'descent';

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

  if (isDescent) {
    if (isSequence && index === 0) {
      err(`${p}.type`, 'первая комната этажа не может быть типа "descent"');
    }
    if (room.descent !== undefined) {
      validateRect(room.descent, `${p}.descent`, W, H, sizeOk, err, 'лестница вниз');
    } else {
      err(`${p}.descent`, 'обязательная лестница вниз {x, y, w>0, h>0} для комнаты типа "descent"');
    }
    if (room.exit !== undefined) {
      err(`${p}.exit`, 'комната типа "descent" не должна иметь exit');
    }
    if (room.ladder !== undefined) {
      err(`${p}.ladder`, 'комната типа "descent" не должна иметь лестницу наверх (ladder)');
    }
    if (room.obstacles !== undefined && (!Array.isArray(room.obstacles) || room.obstacles.length > 0)) {
      err(`${p}.obstacles`, 'комната типа "descent" не должна содержать препятствий');
    }
    if (room.enemies !== undefined && (!Array.isArray(room.enemies) || room.enemies.length > 0)) {
      err(`${p}.enemies`, 'комната типа "descent" не должна содержать врагов');
    }
  } else {
    if (room.exit !== undefined) {
      validateRect(room.exit, `${p}.exit`, W, H, sizeOk, err, 'точка выхода');
    } else {
      err(`${p}.exit`, 'обязательная точка выхода {x, y, w>0, h>0}');
    }

    if (room.descent !== undefined) {
      err(`${p}.descent`, 'лестница вниз (descent) допустима только в комнате типа "descent"');
    }

    if (room.ladder !== undefined) {
      validateRect(room.ladder, `${p}.ladder`, W, H, sizeOk, err, 'лестница');
      if (isSequence && index === 0) {
        err(`${p}.ladder`, 'лестница наверх недопустима в первой комнате последовательности');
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

  // Стыковка по краям: вход у левого края, выход у правого. Ширина комнат может быть любой.
  if (entryOk && room.entry.x > STITCH_EDGE) {
    err(`${p}.entry`, `вход должен быть у левого края (x <= ${STITCH_EDGE}), получено x=${room.entry.x}`);
  }
  if (sizeOk && isObj(room.exit) && num(room.exit.x) && num(room.exit.w, 1) && room.exit.x + room.exit.w < W - STITCH_EDGE) {
    err(`${p}.exit`, `выход должен быть у правого края (правая граница >= ${W - STITCH_EDGE}), получено ${room.exit.x + room.exit.w}`);
  }

  if (!isDescent && room.enemies !== undefined) {
    if (!Array.isArray(room.enemies)) {
      err(`${p}.enemies`, 'ожидался массив врагов');
    } else {
      room.enemies.forEach((sp, i) => {
        const ep = `${p}.enemies[${i}]`;
        if (!isObj(sp)) {
          err(ep, 'ожидался объект размещения врага');
          return;
        }
        if (typeof sp.type !== 'string' || !sp.type) {
          err(`${ep}.type`, 'ожидалась непустая строка типа врага');
        } else if (!enemyMap.has(sp.type)) {
          err(`${ep}.type`, `неизвестный тип врага "${sp.type}" (нет описания в enemies)`);
        }

        if (!num(sp.x)) err(`${ep}.x`, 'ожидалось число');
        if (!num(sp.y)) err(`${ep}.y`, 'ожидалось число');

        if (sp.dir !== undefined && sp.dir !== 1 && sp.dir !== -1) {
          err(`${ep}.dir`, 'ожидалось 1 или -1');
        }

        const def = enemyMap.get(sp.type);
        if (def && isObj(def.size) && num(def.size.w, 1) && num(def.size.h, 1) && num(sp.x) && num(sp.y) && sizeOk) {
          const box = { x: sp.x, y: sp.y, w: def.size.w, h: def.size.h };
          if (!insideBounds(box, W, H)) {
            err(ep, `враг "${sp.type}" (x=${sp.x}, y=${sp.y}, ${box.w}×${box.h}) выходит за границы комнаты ${W}×${H}`);
          }
        }
      });
    }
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

  const enemyMap = validateEnemyDefs(d.enemies, err);
  validateGeneration(d.generation, enemyMap, err);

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
      if (en.role === 'player') {
        if (!positive(en.health)) err(`${p}.health`, `ожидалось число > 0, получено ${JSON.stringify(en.health)}`);
        if (!num(en.invulnTime, 0)) err(`${p}.invulnTime`, 'ожидалось число ≥ 0');
        if (!isObj(en.knockback) || !num(en.knockback.x, 0) || !num(en.knockback.y, 0)) {
          err(`${p}.knockback`, 'ожидалось {x, y} ≥ 0');
        }
        validateAttack(en.attack, `${p}.attack`, err);
      }
      if (typeof en.color !== 'string') err(`${p}.color`, 'ожидалась строка');
      const spawnOk = isObj(en.spawn) && num(en.spawn.x) && num(en.spawn.y);
      if (!spawnOk) err(`${p}.spawn`, 'ожидалось {x, y}');
    });
    if (players !== 1) err('entities', `нужна ровно одна сущность с role="player", найдено ${players}`);
  }

  if (d.roomTemplates !== undefined) {
    if (!Array.isArray(d.roomTemplates) || d.roomTemplates.length === 0) {
      err('roomTemplates', 'ожидался непустой массив шаблонов комнат');
    } else {
      const tplIds = new Set();
      d.roomTemplates.forEach((tpl, i) => {
        validateRoom(tpl, i, tplIds, null, enemyMap, err, { prefix: 'roomTemplates', isSequence: false });
      });
    }
  }

  if (!Array.isArray(d.rooms) || d.rooms.length === 0) {
    err('rooms', 'ожидался непустой массив комнат');
  } else {
    const roomIds = new Set();
    d.rooms.forEach((room, i) => {
      validateRoom(room, i, roomIds, i > 0 ? d.rooms[i - 1] : null, enemyMap, err, { prefix: 'rooms', isSequence: true });
    });
  }

  return errors;
}
