import { describe, it, expect } from 'vitest';
import { loadContent } from '../src/content/index.js';
import { validateCharacter } from '../src/content/character/validate.js';
import { rasterize, dilateCells, renderSprite } from '../src/engine/pixel-sprite.js';
import { buildSprite, drawSprite } from '../src/game/character-model.js';

const content = loadContent();
const { body, gear, palette } = content.character;
const player = content.entities.find((e) => e.role === 'player');
const PIXELS = (s) => s.rgba.reduce((n, _, i) => n + (i % 4 === 3 && s.rgba[i] ? 1 : 0), 0);
const hasColor = (s, hex) => {
  const n = parseInt(hex.slice(1), 16);
  const [R, G, B] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  for (let i = 0; i < s.rgba.length; i += 4) {
    if (s.rgba[i + 3] && s.rgba[i] === R && s.rgba[i + 1] === G && s.rgba[i + 2] === B) return true;
  }
  return false;
};

describe('пиксельный рендер', () => {
  it('фигуры дают клетки: прямоугольник точно, эллипс и капсула — не пусто', () => {
    expect(rasterize({ kind: 'rect', x: 0, y: 0, w: 3, h: 2 })).toHaveLength(6);
    expect(rasterize({ kind: 'ellipse', cx: 5, cy: 5, rx: 3, ry: 3 }).length).toBeGreaterThan(20);
    expect(rasterize({ kind: 'capsule', ax: 0, ay: 0, bx: 0, by: 6, r: 2 }).length).toBeGreaterThan(20);
  });

  it('расширение на 1 клетку добавляет соседей по четырём сторонам', () => {
    const grown = dilateCells([[5, 5]], 1);
    expect(grown).toHaveLength(5);
  });

  it('контур рисуется вокруг фигуры, а пустые клетки остаются прозрачными', () => {
    const s = renderSprite([{ mat: 'skin', cells: [[1, 1]] }], palette, 4, 4);
    expect(s.rgba[(1 * 4 + 1) * 4 + 3]).toBe(255);
    expect(s.rgba[(0 * 4 + 0) * 4 + 3]).toBe(0);
    expect(s.rgba[(0 * 4 + 1) * 4 + 3]).toBe(255); // контур сверху
  });
});

describe('модель персонажа', () => {
  it('базовые данные проходят проверку', () => {
    expect(validateCharacter(body, gear, player.loadout, palette)).toEqual([]);
  });

  it('спрайт имеет размер тела и без экипировки содержит кожу и контур', () => {
    const s = buildSprite(body, gear, {}, palette);
    expect(s.width).toBe(body.width);
    expect(s.height).toBe(body.height);
    expect(hasColor(s, palette.ramps.skin[1])).toBe(true);
    expect(hasColor(s, palette.outline)).toBe(true);
  });

  it('надетый шлем добавляет металл, снятый — убирает', () => {
    expect(hasColor(buildSprite(body, gear, {}, palette), palette.ramps.metal[1])).toBe(false);
    expect(hasColor(buildSprite(body, gear, { head: 'iron_helm' }, palette), palette.ramps.metal[1])).toBe(true);
  });

  it('шлем с окном для лица: в клетке выреза нет металла', () => {
    const withHelm = buildSprite(body, gear, { head: 'iron_helm' }, palette);
    const k = (8 * body.width + 18) * 4; // клетка внутри выреза (x 18, y 8)
    const metalRgb = palette.ramps.metal.map((h) => parseInt(h.slice(1), 16)).map((v) => [(v >> 16) & 255, (v >> 8) & 255, v & 255]);
    const px = [withHelm.rgba[k], withHelm.rgba[k + 1], withHelm.rgba[k + 2]];
    expect(metalRgb.some((c) => c.every((v, j) => v === px[j]))).toBe(false);
  });

  it('рим-лайт есть на освещённой стороне', () => {
    const s = renderSprite([{ mat: 'skin', cells: [[2, 2]] }], palette, 5, 5);
    // освещённый край — клетка слева-сверху от фигуры (1,2) — если фигура справа/снизу
    const k = (2 * 5 + 1) * 4;
    const rim = parseInt(palette.rim.slice(1), 16);
    expect([s.rgba[k], s.rgba[k + 1], s.rgba[k + 2]]).toEqual([(rim >> 16) & 255, (rim >> 8) & 255, rim & 255]);
  });

  it('ошибки данных: неизвестный материал, часть, предмет и слот', () => {
    const badBody = structuredClone(body);
    badBody.shapes[0].material = 'glass';
    expect(validateCharacter(badBody, gear, {}, palette).join('\n')).toMatch(/нет палитры «glass»/);

    const badGear = structuredClone(gear);
    badGear.items[0].layers[0].part = 'tail';
    expect(validateCharacter(body, badGear, {}, palette).join('\n')).toMatch(/нет части «tail»/);

    const errors = validateCharacter(body, gear, { head: 'leather_boots', legs: 'ghost' }, palette);
    expect(errors.join('\n')).toMatch(/для слота «feet»/);
    expect(errors.join('\n')).toMatch(/нет предмета «ghost»/);
  });

  it('при развороте спрайт зеркалится', () => {
    const calls = [];
    const r = { image: (img, x, y, w, h, flip) => calls.push({ x, flip }) };
    const box = { x: 100, y: 500, w: 28, h: 28 };
    const sprite = { width: 32, height: 64 };
    drawSprite(r, box, 1, sprite, {});
    drawSprite(r, box, -1, sprite, {});
    expect(calls[0].flip).toBe(false);
    expect(calls[1].flip).toBe(true);
    expect(calls[0].x).toBe(calls[1].x);
  });
});
