// Рисование пиксель-арта кодом: фигуры → клетки → затенение → контур → RGBA.
// Чистые функции, без DOM. Клетка — целое (x, y) в локальной сетке спрайта.

// Клетки, которые покрывает фигура. Поддерживаются rect, ellipse, capsule.
export function rasterize(shape) {
  const cells = [];
  if (shape.kind === 'rect') {
    for (let y = shape.y; y < shape.y + shape.h; y++) {
      for (let x = shape.x; x < shape.x + shape.w; x++) cells.push([x, y]);
    }
    return cells;
  }
  if (shape.kind === 'ellipse') {
    const { cx, cy, rx, ry } = shape;
    for (let y = Math.floor(cy - ry) - 1; y <= Math.ceil(cy + ry) + 1; y++) {
      for (let x = Math.floor(cx - rx) - 1; x <= Math.ceil(cx + rx) + 1; x++) {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) cells.push([x, y]);
      }
    }
    return cells;
  }
  if (shape.kind === 'capsule') {
    const { ax, ay, bx, by, r } = shape;
    const minX = Math.floor(Math.min(ax, bx) - r) - 1;
    const maxX = Math.ceil(Math.max(ax, bx) + r) + 1;
    const minY = Math.floor(Math.min(ay, by) - r) - 1;
    const maxY = Math.ceil(Math.max(ay, by) + r) + 1;
    const vx = bx - ax;
    const vy = by - ay;
    const len2 = vx * vx + vy * vy || 1;
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const px = x + 0.5;
        const py = y + 0.5;
        const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / len2));
        const dx = px - (ax + vx * t);
        const dy = py - (ay + vy * t);
        if (dx * dx + dy * dy <= r * r) cells.push([x, y]);
      }
    }
    return cells;
  }
  if (shape.kind === 'polygon') {
    // Точка внутри многоугольника (метод чётности по лучу), проверяем центр клетки.
    const pts = shape.points;
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
      for (let x = Math.floor(Math.min(...xs)); x <= Math.ceil(Math.max(...xs)); x++) {
        const px = x + 0.5;
        const py = y + 0.5;
        let inside = false;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
          const [xi, yi] = pts[i];
          const [xj, yj] = pts[j];
          if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
        }
        if (inside) cells.push([x, y]);
      }
    }
    return cells;
  }
  throw new Error(`неизвестная фигура: ${shape.kind}`);
}

// Расширяет набор клеток на n шагов по четырём соседям (одежда «+1 px» и т.п.).
export function dilateCells(cells, n = 1) {
  let set = new Set(cells.map(([x, y]) => `${x},${y}`));
  for (let i = 0; i < n; i++) {
    const next = new Set(set);
    for (const key of set) {
      const [x, y] = key.split(',').map(Number);
      next.add(`${x + 1},${y}`);
      next.add(`${x - 1},${y}`);
      next.add(`${x},${y + 1}`);
      next.add(`${x},${y - 1}`);
    }
    set = next;
  }
  return [...set].map((k) => k.split(',').map(Number));
}

// layers: [{ mat, cells }] — позже слои перекрывают более ранние.
// palette: { outline, ramps: { mat: [тень, база, свет, блик] } }.
// Возвращает { width, height, rgba } (Uint8ClampedArray, 4 канала).
export function renderSprite(layers, palette, width, height) {
  const mat = new Array(width * height).fill(null);
  const inside = (x, y) => x >= 0 && y >= 0 && x < width && y < height;
  const at = (x, y) => (inside(x, y) ? mat[y * width + x] : null);

  for (const layer of layers) {
    for (const [x, y] of layer.cells) {
      if (inside(x, y)) mat[y * width + x] = layer.mat;
    }
  }

  const rgba = new Uint8ClampedArray(width * height * 4);
  const put = (i, hex) => {
    const n = parseInt(hex.slice(1), 16);
    rgba[i] = (n >> 16) & 255;
    rgba[i + 1] = (n >> 8) & 255;
    rgba[i + 2] = n & 255;
    rgba[i + 3] = 255;
  };

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const m = mat[i];
      if (m) {
        // Свет сверху-слева: грань, открытая к свету, светлее; открытая справа-внизу — темнее.
        const lit = at(x - 1, y) === null || at(x, y - 1) === null;
        const shadow = at(x + 1, y) === null || at(x, y + 1) === null;
        let level = 1;
        if (lit && !shadow) level = 2;
        else if (shadow && !lit) level = 0;
        // Объём: клетка, которая далеко от света (второй пиксель), темнее; край на свету — светлее.
        const deepLit = at(x - 2, y) === null || at(x, y - 2) === null;
        if (level === 1 && !deepLit && !lit) level = 0;
        if (lit && at(x - 1, y - 1) === null) level = 3;
        const ramp = palette.ramps[m];
        if (!ramp) throw new Error(`нет палитры для материала «${m}»`);
        put(i * 4, ramp[level]);
      } else {
        // Пустая клетка рядом с фигурой — контур. Со стороны света (фигура справа/снизу) — рим-лайт,
        // чтобы силуэт читался на тёмном фоне.
        const touches = at(x + 1, y) || at(x - 1, y) || at(x, y + 1) || at(x, y - 1);
        if (touches) {
          const lightEdge = at(x + 1, y) || at(x, y + 1);
          put(i * 4, lightEdge && palette.rim ? palette.rim : palette.outline);
        }
      }
    }
  }
  return { width, height, rgba };
}
