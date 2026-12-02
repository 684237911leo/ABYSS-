export function overlaps(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x &&
         a.y < b.y + b.h && a.y + a.h > b.y;
}

// Движение по осям раздельно: простое и устойчивое «скольжение» вдоль стен.
export function moveAndCollide(rect, dx, dy, solids) {
  rect.x += dx;
  for (const s of solids) {
    if (!overlaps(rect, s)) continue;
    rect.x = dx > 0 ? s.x - rect.w : s.x + s.w;
  }
  rect.y += dy;
  for (const s of solids) {
    if (!overlaps(rect, s)) continue;
    rect.y = dy > 0 ? s.y - rect.h : s.y + s.h;
  }
  return rect;
}
