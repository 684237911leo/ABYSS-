export const STATES = Object.freeze({
  MENU: 'menu',
  SURFACE: 'surface',
  ABYSS: 'abyss',
  SAFE_ROOM: 'safe_room',
});

export const TRANSITIONS = Object.freeze({
  menu: ['surface'],
  surface: ['abyss', 'menu'],
  abyss: ['safe_room', 'surface'],
  safe_room: ['abyss', 'surface'],
});

export class StateMachine {
  constructor(bus, initial, transitions = TRANSITIONS) {
    this.bus = bus;
    this.transitions = transitions;
    this.current = initial;
  }

  can(next) {
    return this.transitions[this.current]?.includes(next) ?? false;
  }

  go(next) {
    if (!this.can(next)) {
      console.warn(`[state] переход ${this.current} → ${next} запрещён`);
      return false;
    }
    const from = this.current;
    this.current = next;
    this.bus.emit('state:changed', { from, to: next });
    return true;
  }
}
