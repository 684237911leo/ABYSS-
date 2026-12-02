import { initWorldView } from './world-view.js';
import { initPlayerSystem } from './player-system.js';
import { initEnemySystem } from './enemy-system.js';
import { initProgressionSystem } from './progression-system.js';
import { initRoomSystem } from './room-system.js';

const SYSTEMS = [
  initWorldView,
  initPlayerSystem,
  initEnemySystem,
  initProgressionSystem,
  initRoomSystem,
];

export function registerSystems(ctx) {
  for (const init of SYSTEMS) init(ctx);
}
