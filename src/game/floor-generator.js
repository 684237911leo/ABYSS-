import { STITCH_EDGE } from '../content/validate.js';
// Чистый детерминированный генератор этажа (без DOM и без шины событий).
// Выдаёт комнаты лениво по мере запроса (nextRoom), соблюдая стыковку координат и правила этажа.
import { createRng, deriveFloorSeed } from './rng.js';

function isZoneClear(x, y, w, h, room) {
  const pad = 24;
  const zones = [room.entry, room.exit, room.ladder, room.descent].filter(Boolean);
  for (const z of zones) {
    if (x < z.x + z.w + pad && x + w > z.x - pad && y < z.y + z.h + pad && y + h > z.y - pad) {
      return false;
    }
  }
  for (const obs of room.obstacles || []) {
    if (x < obs.x + obs.w && x + w > obs.x && y < obs.y + obs.h && y + h > obs.y) {
      return false;
    }
  }
  return true;
}

function findLadderRect(room, rng) {
  const w = 40;
  const h = 128;
  const y = room.size.height - h;
  const candidates = [
    room.entry.x + room.entry.w + 48,
    room.entry.x - w - 48,
    Math.floor(room.size.width / 2) - 20,
  ].filter((cx) => cx >= 16 && cx + w <= room.size.width - 16);

  const valid = candidates.filter((cx) => isZoneClear(cx, y, w, h, room));
  if (valid.length === 0) return null;
  const x = rng.pick(valid);
  return { x, y, w, h };
}

function generateEnemiesForRoom(room, template, content, rng) {
  const enemyDefs = Array.isArray(content.enemies) ? content.enemies : [];
  if (enemyDefs.length === 0) return [];

  const enemyMap = new Map(enemyDefs.map((e) => [e.id, e]));
  const gen = content.generation || {};
  const spawnCfg = gen.enemySpawn || {};
  const countRange = spawnCfg.countByRoomType?.[room.type];

  const baseSpawns = Array.isArray(template.enemies) ? template.enemies : [];
  const minCount = countRange ? countRange.min : baseSpawns.length;
  const maxCount = countRange ? countRange.max : baseSpawns.length;
  const targetCount = rng.int(minCount, maxCount);

  if (targetCount <= 0) return [];

  const weightsMap = spawnCfg.weights || {};
  const weightedPool = enemyDefs.filter((def) => (weightsMap[def.id] ?? 1) > 0);
  const pickPool = weightedPool.length > 0 ? weightedPool : enemyDefs;

  const result = [];
  for (let i = 0; i < targetCount; i++) {
    const chosenDef = rng.weightedPick(pickPool, (def) => weightsMap[def.id] ?? 1);
    const dir = rng.next() < 0.5 ? -1 : 1;

    if (i < baseSpawns.length) {
      const anchor = baseSpawns[i];
      const anchorDef = enemyMap.get(anchor.type);
      const anchorFootY = anchorDef ? anchor.y + anchorDef.size.h : room.size.height;
      const y = Math.max(0, Math.min(room.size.height - chosenDef.size.h, anchorFootY - chosenDef.size.h));
      const x = Math.max(0, Math.min(room.size.width - chosenDef.size.w, anchor.x));
      result.push({ type: chosenDef.id, x, y, dir });
    } else {
      const y = room.size.height - chosenDef.size.h;
      const minX = 120;
      const maxX = Math.max(minX, room.size.width - chosenDef.size.w - 120);
      let placedX = null;
      for (let attempt = 0; attempt < 8; attempt++) {
        const candidateX = rng.int(minX, maxX);
        if (isZoneClear(candidateX, y, chosenDef.size.w, chosenDef.size.h, room)) {
          placedX = candidateX;
          break;
        }
      }
      if (placedX !== null) {
        result.push({ type: chosenDef.id, x: placedX, y, dir });
      }
    }
  }

  return result;
}

export function createFloorGenerator(seedOrOptions, floorIndexArg = 0, contentArg = null) {
  let seed = 1;
  let floorIndex = 0;
  let content = null;

  if (seedOrOptions !== null && typeof seedOrOptions === 'object') {
    seed = seedOrOptions.seed ?? 1;
    floorIndex = seedOrOptions.floorIndex ?? 0;
    content = seedOrOptions.content ?? null;
  } else {
    seed = seedOrOptions ?? 1;
    floorIndex = floorIndexArg ?? 0;
    content = contentArg;
  }

  if (!content) {
    throw new Error('createFloorGenerator: требуется объект content');
  }

  const floorSeed = deriveFloorSeed(seed, floorIndex);
  const rng = createRng(floorSeed);

  const templates = Array.isArray(content.roomTemplates) && content.roomTemplates.length > 0
    ? content.roomTemplates
    : (content.rooms || []);

  const generation = content.generation || {};
  const typeWeights = generation.roomTypeWeights || {
    combat: 40,
    trap: 25,
    puzzle: 20,
    safe: 15,
    descent: 15,
  };
  const minRoomsBeforeDescent = Math.max(1, generation.minRoomsBeforeDescent ?? 2);
  const ladderChance = generation.ladderChance ?? 0.65;

  const generated = [];
  let finished = false;

  function pickTemplateForStep(index, prevRoom) {
    // Фильтруем шаблоны по стыковке координат с выходом предыдущей комнаты.
    let candidates = templates.filter((tpl) => {
      if (index === 0 && tpl.type === 'descent') return false;
      if (index < minRoomsBeforeDescent && tpl.type === 'descent') return false;
      if (!prevRoom) return true;
      if (!prevRoom.exit) return false;
      if (tpl.entry.x > STITCH_EDGE) return false;
      return prevRoom.exit.x + prevRoom.exit.w >= prevRoom.size.width - STITCH_EDGE;
    });

    if (candidates.length === 0) {
      return null;
    }

    const availableTypes = [...new Set(candidates.map((tpl) => tpl.type))];
    const chosenType = rng.weightedPick(availableTypes, (t) => typeWeights[t] ?? 1);
    const byType = candidates.filter((tpl) => tpl.type === chosenType);
    return rng.pick(byType.length > 0 ? byType : candidates);
  }

  function nextRoom() {
    if (finished) return null;

    const index = generated.length;
    const prevRoom = index > 0 ? generated[index - 1] : null;
    const tpl = pickTemplateForStep(index, prevRoom);
    if (!tpl) {
      finished = true;
      return null;
    }

    const instanceId = `f${floorIndex}_r${index}_${tpl.id}`;

    if (tpl.type === 'descent') {
      // Комната спуска содержит только геометрию, точку входа и лестницу вниз.
      const descentRoom = {
        id: instanceId,
        templateId: tpl.id,
        type: 'descent',
        size: structuredClone(tpl.size),
        entry: structuredClone(tpl.entry),
        descent: structuredClone(tpl.descent),
        obstacles: [],
      };
      generated.push(descentRoom);
      finished = true;
      return descentRoom;
    }

    const room = {
      id: instanceId,
      templateId: tpl.id,
      type: tpl.type,
      size: structuredClone(tpl.size),
      entry: structuredClone(tpl.entry),
      exit: structuredClone(tpl.exit),
      obstacles: structuredClone(tpl.obstacles || []),
    };

    // Первая комната этажа никогда не имеет лестницу наверх (ladder).
    if (index === 0) {
      // Ничего не добавляем: ladder отсутствует.
    } else if (tpl.ladder) {
      if (rng.next() < ladderChance) {
        room.ladder = structuredClone(tpl.ladder);
      }
    } else if (rng.next() < ladderChance) {
      const placedLadder = findLadderRect(room, rng);
      if (placedLadder) {
        room.ladder = placedLadder;
      }
    }

    room.enemies = generateEnemiesForRoom(room, tpl, content, rng);

    generated.push(room);
    return room;
  }

  return {
    seed,
    floorIndex,
    floorSeed,
    nextRoom,
    isFinished: () => finished,
    getRooms: () => generated.slice(),
  };
}
