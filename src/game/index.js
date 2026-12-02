import { initWorldView } from './world-view.js';
import { initPlayerSystem } from './player-system.js';
import { initCombatSystem } from './combat-system.js';
import { initProgressionSystem } from './progression-system.js';

// Системы получают только bus и content. Друг друга не импортируют.
export function registerSystems(ctx) {
  initWorldView(ctx);
  initPlayerSystem(ctx);
  initCombatSystem(ctx);
  initProgressionSystem(ctx);
}
