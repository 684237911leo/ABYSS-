// Детерминированный PRNG с сидом (без DOM и без Math.random).

export function hashSeed(seed) {
  if (typeof seed === 'number' && Number.isFinite(seed)) {
    let h = (seed >>> 0) || 0x9e3779b9;
    h ^= h >>> 16;
    h = Math.imul(h, 0x85ebca6b);
    h ^= h >>> 13;
    h = Math.imul(h, 0xc2b2ae35);
    h ^= h >>> 16;
    return h >>> 0;
  }

  const str = String(seed ?? 'abyss');
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) || 0x9e3779b9;
}

// Выводит детерминированный 32-битный сид этажа по (seedЭтажа, индексЭтажа).
export function deriveFloorSeed(seed, floorIndex = 0) {
  const base = hashSeed(seed);
  const idx = Math.trunc(Number(floorIndex) || 0) >>> 0;
  let mixed = (base ^ Math.imul(idx + 1, 0x9e3779b9)) >>> 0;
  mixed ^= mixed >>> 16;
  mixed = Math.imul(mixed, 0x85ebca6b);
  mixed ^= mixed >>> 13;
  mixed = Math.imul(mixed, 0xc2b2ae35);
  mixed ^= mixed >>> 16;
  return (mixed >>> 0) || 0x6d2b79f5;
}

// Алгоритм Mulberry32: возвращает функцию () => number в диапазоне [0, 1).
export function mulberry32(seed) {
  let a = hashSeed(seed);
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createRng(seed) {
  const next = mulberry32(seed);

  return {
    next,
    int(min, max) {
      const lo = Math.ceil(min);
      const hi = Math.floor(max);
      if (hi <= lo) return lo;
      return lo + Math.floor(next() * (hi - lo + 1));
    },
    float(min = 0, max = 1) {
      return min + next() * (max - min);
    },
    pick(items) {
      if (!Array.isArray(items) || items.length === 0) return undefined;
      return items[Math.floor(next() * items.length)];
    },
    weightedPick(items, getWeight) {
      if (!Array.isArray(items) || items.length === 0) return undefined;
      let total = 0;
      const weights = items.map((item) => {
        const w = Math.max(0, Number(getWeight(item)) || 0);
        total += w;
        return w;
      });
      if (total <= 0) return items[0];
      let roll = next() * total;
      for (let i = 0; i < items.length; i++) {
        roll -= weights[i];
        if (roll < 0) return items[i];
      }
      return items[items.length - 1];
    },
  };
}
