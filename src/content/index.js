import baseData from './test.json';
import safeEntry from './rooms/safe_entry.json';
import trapCorridor from './rooms/trap_corridor.json';
import combatHall from './rooms/combat_hall.json';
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

// Собирает последовательность комнат из явного списка шаблонов (без мутации исходных JSON).
export function buildFloor(templates = DEFAULT_ROOM_SEQUENCE) {
  return templates.map((tpl) => structuredClone(tpl));
}

export function createContent(templates = DEFAULT_ROOM_SEQUENCE) {
  return {
    schemaVersion: CONTENT_SCHEMA_VERSION,
    entities: structuredClone(baseData.entities),
    rooms: buildFloor(templates),
  };
}

export function loadContent(templates = DEFAULT_ROOM_SEQUENCE) {
  const content = createContent(templates);
  const errors = validateContent(content);
  if (errors.length) throw new ContentError(errors);
  return content;
}
