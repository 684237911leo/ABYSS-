// Герой: пиксельный спрайт текстовой сеткой. Символ = цвет из HERO_PALETTE, '.' = прозрачно.
// Посох добавляется отдельно, справа от тела.
import { makeCanvas } from './parallax.js';

export const HERO_PALETTE = {
  o: '#0b1216', B: '#2b58a8', L: '#4f86d8', D: '#1a366b',
  G: '#ffd54f', g: '#b8862b', s: '#f5cba7', S: '#c98f6c',
  e: '#0b1216', K: '#3b2418', k: '#6b4a2e', W: '#6e4730', w: '#543422',
  C: '#fff3b0', c: '#ffe27a',
};

export const HERO_BODY = [
  '......oo................',
  '....oBLo................',
  '....oBLBBo..............',
  '...oBLBBBBo.............',
  '..oBLBBBBBBo............',
  '..oBLBBBBBBBo...........',
  '.oBBLBBBBBBBBo..........',
  '.oBBBBBBBBBBBBo.........',
  'oBBBBBBBGGGGGGGGGo......',
  'oBBBBBBGssssssssGo......',
  'oBBBBBBGssesssssGo......',
  'oBBBBBBGssSssssGo.......',
  'oBBBBBBGsssSsssGo.......',
  'oBBBBBBBGGGGGGGGGo......',
  'oBBBBLBBBBBGBBBBBo......',
  'oBBBBBBBBBBBBBBBBBo.....',
  '..oLLBBDBBBGGBBBBo......',
  '..oBBBBDBBBGGBBBBo......',
  '..oLLDBBBBBGGBDBBo......',
  '.oBBBBDBBBBGGBBBBBo.....',
  '.oLLBBDBBBBGGBBBBBo.....',
  '.oBBDBBBBBBGGBBDBBo.....',
  '.oLLBBDBBBBGGBBBBBBo....',
  '.oBBBBDBBBBGGBBBBBBo....',
  '.oLLDBBBBBBGGBBBDBBo....',
  '.oBBBBDBBBBGGBBBBBBBo...',
  '.oLLBBDBBBBGGBBBBBBBo...',
  '.oBBDBBBBBBGGBBBBDBBo...',
  'oGGGGGGGGGGGGGGGGGGo....',
  'oDBBBBBBBBBBBBBBBBDo....',
  'oDBBBBBBBBBBBBBBBBBo....',
  '.oBBBBBBoooBBBBBBo......',
  '.oBBBBBBo..oBBBBBo......',
  '.oKKKKKKo..oKKKKKo......',
  '.oKKKKKKo..oKKKKKo......',
  '.ooooooo..ooooooo.......',
  '........................',
];

const STAFF_COL = 22;

export function buildHeroCanvas() {
  const rows = HERO_BODY.length;
  const width = 26;
  const c = makeCanvas(width, rows);
  const g = c.getContext('2d');
  const put = (x, y, ch) => {
    g.fillStyle = HERO_PALETTE[ch];
    g.fillRect(x, y, 1, 1);
  };
  HERO_BODY.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch !== '.') put(x, y, ch);
    }
  });
  // Посох: древко от руки до земли.
  for (let y = 6; y < rows - 1; y++) put(STAFF_COL, y, 'W');
  put(STAFF_COL - 1, rows - 2, 'w');
  // Навершие-кристалл сверху.
  const crystal = [[21,1,'G'],[22,0,'c'],[23,1,'G'],[21,2,'G'],[22,1,'C'],[23,2,'G'],[22,2,'G'],[22,3,'g'],[21,3,'g'],[23,3,'g']];
  for (const [x, y, ch] of crystal) put(x, y, ch);
  // Искры вокруг кристалла.
  for (const [x, y] of [[19,0],[25,2],[24,5],[18,4]]) put(x, y, 'c');
  return c;
}

export function drawHero(r, box, facing, canvas) {
  const scale = 2;
  const w = canvas.width * scale;
  const h = canvas.height * scale;
  const x = box.x + box.w / 2 - 12 * scale;
  const y = box.y + box.h - h;
  r.image(canvas, x, y, w, h, facing < 0);
}
