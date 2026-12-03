import baseData from './test.json';
import enemiesData from './enemies.json';
import roomWeightsData from './room-weights.json';
import safeEntry from './rooms/safe_entry.json';
import trapCorridor from './rooms/trap_corridor.json';
import combatHall from './rooms/combat_hall.json';
import puzzleChamber from './rooms/puzzle_chamber.json';
import descentShaft from './rooms/descent_shaft.json';
import descentEntry from './rooms/descent_entry.json';
import descentWell from './rooms/descent_well.json';
import descentDeep from './rooms/descent_deep.json';
import { CONTENT_SCHEMA_VERSION, validateContent } from './validate.js';

export class ContentError extends Error {
  constructor(errors) {
    super(`Ошибка схемы данных контента (${errors.length})`);
    this.name = 'ContentError';
    this.errors = errors;
  }
}

export const DEFAULT_ROOM_SEQUENCE = Object.freeze([
  safeEntry,
  trapCorridor,
  combatHall,
]);

export const ALL_ROOM_TEMPLATES = Object.freeze([
  safeEntry,
  trapCorridor,
  combatHall,
  puzzleChamber,
  descentShaft,
  descentEntry,
  descentWell,
  descentDeep,
]);

// Собирает последовательность комнат из явного списка шаблонов (без мутации исходных JSON).
export function buildFloor(templates = DEFAULT_ROOM_SEQUENCE) {
  return templates.map((tpl) => structuredClone(tpl));
}

export function createContent(
  templates = DEFAULT_ROOM_SEQUENCE,
  enemies = enemiesData,
  roomTemplates = ALL_ROOM_TEMPLATES,
  generation = roomWeightsData,
) {
  return {
    schemaVersion: CONTENT_SCHEMA_VERSION,
    entities: structuredClone(baseData.entities),
    enemies: structuredClone(enemies),
    generation: structuredClone(generation),
    roomTemplates: buildFloor(roomTemplates),
    rooms: buildFloor(templates),
  };
}

export function loadContent(
  templates = DEFAULT_ROOM_SEQUENCE,
  enemies = enemiesData,
  roomTemplates = ALL_ROOM_TEMPLATES,
  generation = roomWeightsData,
) {
  const content = createContent(templates, enemies, roomTemplates, generation);
  const errors = validateContent(content);
  if (errors.length) throw new ContentError(errors);
  return content;
}
