// Герой: пиксельный спрайт, нарисован текстовой сеткой. Символ = цвет из HERO_PALETTE, '.' = прозрачно.
// Посох добавляется отдельной колонкой справа, чтобы не смешивать с сеткой тела.
import { makeCanvas } from './parallax.js';

export const HERO_PALETTE = {
  o: '#0b1216', // контур
  B: '#2b58a8', // синяя мантия
  L: '#4f86d8', // свет на мантии
  D: '#1a366b', // тень на мантии
  G: '#ffd54f', // золото (кайма, пояс, навершие)
  g: '#b8862b', // тёмное золото
  s: '#f5cba7', // кожа
  S: '#c98f6c', // тень на коже
  e: '#0b1216', // глаза
  K: '#3b2418', // сапоги
  k: '#6b4a2e', // блик на сапогах
  W: '#6e4730', // древко посоха
  w: '#543422', // тень древка
};

// Тело 16×24. Голова с капюшоном сверху, мантия, пояс, ноги и сапоги.
export const HERO_BODY = [
  '.....oooooo.....',
  '....oBLBBBBo....',
  '...oBLBBBBBBo...',
  '..oBLBBBBBBBBo..',
  '..oBBssssssBBo..',
  '..oBsesessBBBo..',
  '..oBBssSssBBBo..',
  '..oBBBBBBBBBBo..',
  '..oGBBBBBBBBGo..',
  '.oBBBBBBDBBBBBo.',
  '.oBBBBBDBBBBBBo.',
  'oBBBLBBBBDBBBBBo',
  'oBBBGGGGGGGGGBBo',
  'oBBBBBBDBBBBBBBo',
  'oBBDBBBBBBBBDBBo',
  'oBBBBBBBBBBBBBBo',
  'oGGGGGGGGGGGGGGo',
  'oBBBBBBBBBBBBBBo',
  '.oBBBBo..oBBBBo.',
  '.oBBBBo..oBBBBo.',
  '.oBDBBo..oBBDBo.',
  '.oBBBBo..oBBBBo.',
  '.oKKKKo..oKKKKo.',
  '.oKkKKo..oKkKKo.',
  '.ooooooo..ooooo.',
  '................',
];

const STAFF_COL = 16; // колонка посоха (справа от тела)

export function buildHeroCanvas() {
  const rows = HERO_BODY.length;
  const width = 17;
  const c = makeCanvas(width, rows);
  const g = c.getContext('2d');
  HERO_BODY.forEach((row, y) => {
    if (row.length !== 16) throw new Error(`hero-sprite: строка ${y} длиной ${row.length}, нужно 16`);
    for (let x = 0; x < 16; x++) {
      const ch = row[x];
      if (ch === '.') continue;
      const color = HERO_PALETTE[ch];
      if (!color) throw new Error(`hero-sprite: нет цвета «${ch}»`);
      g.fillStyle = color;
      g.fillRect(x, y, 1, 1);
    }
  });
  // Посох: древко от пояса до земли, навершие-кристалл сверху.
  for (let y = 4; y < rows - 1; y++) {
    g.fillStyle = HERO_PALETTE.W;
    g.fillRect(STAFF_COL, y, 1, 1);
  }
  g.fillStyle = HERO_PALETTE.w;
  g.fillRect(STAFF_COL - 1, rows - 2, 1, 1);
  g.fillStyle = HERO_PALETTE.G;
  g.fillRect(STAFF_COL - 1, 1, 3, 3);
  g.fillStyle = HERO_PALETTE.L;
  g.fillRect(STAFF_COL, 2, 1, 1);
  g.fillStyle = HERO_PALETTE.o;
  g.fillRect(STAFF_COL - 2, 2, 1, 3);
  g.fillRect(STAFF_COL + 2, 2, 1, 3);
  return c;
}

// Рисуется в масштабе 2 (1 клетка = 2 px мира), по низу совпадает с низом хитбокса.
export function drawHero(r, box, facing, canvas) {
  const scale = 2;
  const w = canvas.width * scale;
  const h = canvas.height * scale;
  const x = box.x + box.w / 2 - 8 * scale;
  const y = box.y + box.h - h;
  r.image(canvas, x, y, w, h, facing < 0);
}
