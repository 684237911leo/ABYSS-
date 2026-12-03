// Тестовые комнаты: эталонные шаблоны движка. Игра их не использует, копилка (src/content/rooms) — отдельно.
import safeEntry from './rooms/safe_entry.json';
import trapCorridor from './rooms/trap_corridor.json';
import combatHall from './rooms/combat_hall.json';
import puzzleChamber from './rooms/puzzle_chamber.json';
import descentShaft from './rooms/descent_shaft.json';
import descentEntry from './rooms/descent_entry.json';
import descentWell from './rooms/descent_well.json';
import descentDeep from './rooms/descent_deep.json';
import { createContent, loadContent } from '../../src/content/index.js';

export const FIXTURE_SEQUENCE = [safeEntry, trapCorridor, combatHall];
export const FIXTURE_POOL = [
  safeEntry, trapCorridor, combatHall, puzzleChamber,
  descentShaft, descentEntry, descentWell, descentDeep,
];

export const loadFixtureContent = () => loadContent(FIXTURE_SEQUENCE, undefined, FIXTURE_POOL);
export const createFixtureContent = () => createContent(FIXTURE_SEQUENCE, undefined, FIXTURE_POOL);
