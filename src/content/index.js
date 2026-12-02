import raw from './test.json';
import { validateContent } from './validate.js';

export class ContentError extends Error {
  constructor(errors) {
    super(`Ошибка схемы данных контента (${errors.length})`);
    this.name = 'ContentError';
    this.errors = errors;
  }
}

export function loadContent() {
  const errors = validateContent(raw);
  if (errors.length) throw new ContentError(errors);
  return raw;
}
