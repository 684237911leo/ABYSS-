// Допуск на ошибки округления чисел с плавающей точкой: тело, прижатое к стене
// (x = s.x - w), не должно «пересекаться» с ней на 1e-14 и выталкиваться на другую сторону.
const EPS = 1e-6;

export function overlaps(a, b) {
  return a.x < b.x + b.w - EPS && a.x + a.w > b.x + EPS &&
         a.y < b.y + b.h - EPS && a.y + a.h > b.y + EPS;
}

// Движение по осям раздельно: простое и устойчивое «скольжение» вдоль стен.
// Ось с нулевым смещением не обрабатывается, чтобы случайное касание не выталкивало тело.
export function moveAndCollide(rect, dx, dy, solids) {
  if (dx !== 0) {
    rect.x += dx;
    for (const s of solids) {
      if (!overlaps(rect, s)) continue;
      rect.x = dx > 0 ? s.x - rect.w : s.x + s.w;
    }
  }
  if (dy !== 0) {
    rect.y += dy;
    for (const s of solids) {
      if (!overlaps(rect, s)) continue;
      rect.y = dy > 0 ? s.y - rect.h : s.y + s.h;
    }
  }
  return rect;
}
