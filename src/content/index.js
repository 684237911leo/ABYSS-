import baseData from './test.json';
import enemiesData from './enemies.json';
import roomWeightsData from './room-weights.json';
import { CONTENT_SCHEMA_VERSION, validateContent } from './validate.js';
import bodyData from './character/body.json';
import gearData from './character/gear.json';
import paletteData from './character/palette.json';
import { validateCharacter } from './character/validate.js';

export class ContentError extends Error {
  constructor(errors) {
    super(`Ошибка схемы данных контента (${errors.length})`);
    this.name = 'ContentError';
    this.errors = errors;
  }
}

// Копилка комнат: любой JSON, положенный в src/content/rooms/, попадает в пул автоматически.
// Порядок — по имени файла, чтобы список в режиме разработчика не менялся между сборками.
const roomFiles = import.meta.glob('./rooms/*.json', { eager: true, import: 'default' });
const poolRooms = Object.keys(roomFiles).sort().map((k) => roomFiles[k]);

export const ALL_ROOM_TEMPLATES = Object.freeze(poolRooms);

// Стартовая последовательность комнат для первого этажа: пока одна ручная комната.
export const DEFAULT_ROOM_SEQUENCE = Object.freeze(
  poolRooms.filter((r) => r.id === 'spider_cave_01'),
);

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
    character: { body: structuredClone(bodyData), gear: structuredClone(gearData), palette: structuredClone(paletteData) },
  };
}

export function loadContent(
  templates = DEFAULT_ROOM_SEQUENCE,
  enemies = enemiesData,
  roomTemplates = ALL_ROOM_TEMPLATES,
  generation = roomWeightsData,
) {
  const content = createContent(templates, enemies, roomTemplates, generation);
  const player = content.entities.find((e) => e.role === 'player');
  const errors = [
    ...validateContent(content),
    ...validateCharacter(content.character.body, content.character.gear, player?.loadout, content.character.palette),
  ];
  if (errors.length) throw new ContentError(errors);
  return content;
}
