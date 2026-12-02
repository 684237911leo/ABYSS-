export const SAVE_SCHEMA_VERSION = 1;
const KEY = 'save';

// Миграции: ключ — версия, ИЗ которой мигрируем. Пример на будущее:
// 1: (d) => ({ ...d, schemaVersion: 2, newField: 0 }),
const migrations = {};

export const createDefaultSave = () => ({
  schemaVersion: SAVE_SCHEMA_VERSION,
  updatedAt: 0,
  progress: {},
});

export function migrate(data) {
  let d = data;
  while (d.schemaVersion < SAVE_SCHEMA_VERSION) {
    const fn = migrations[d.schemaVersion];
    if (!fn) throw new Error(`нет миграции с версии ${d.schemaVersion}`);
    d = fn(d);
  }
  return d;
}

export function loadSave(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(KEY);
    if (!raw) return createDefaultSave();
    const d = JSON.parse(raw);
    if (!d || !Number.isInteger(d.schemaVersion)) throw new Error('нет schemaVersion');
    if (d.schemaVersion > SAVE_SCHEMA_VERSION) throw new Error('сохранение из более новой версии игры');
    return migrate(d);
  } catch (e) {
    console.warn('[save] не удалось загрузить, создано пустое сохранение:', e);
    return createDefaultSave();
  }
}

export function writeSave(data, storage = globalThis.localStorage) {
  try {
    storage.setItem(KEY, JSON.stringify({ ...data, schemaVersion: SAVE_SCHEMA_VERSION, updatedAt: Date.now() }));
    return true;
  } catch (e) {
    console.warn('[save] не удалось записать:', e);
    return false;
  }
}
