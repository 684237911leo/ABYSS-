// Процедурный слоистый фон (параллакс) и светящийся кристалл. Всё рисуется кодом, картинки не нужны.
// Каждый слой строится в низком разрешении (1 пиксель слоя = PX пикселей мира) и растягивается без сглаживания.

const PX = 4;

export function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// Силуэт-гребень: сумма синусов даёт неровную линию, ниже её — заливка.
function ridgeCanvas(W, H, rand, { color, edge, top, amp, freq, stalactites = 0, grass = null }) {
  const w = Math.ceil(W / PX);
  const h = Math.ceil(H / PX);
  const c = makeCanvas(w, h);
  const g = c.getContext('2d');
  const p1 = rand() * 6.28;
  const p2 = rand() * 6.28;
  // top и amp заданы в мировых пикселях, здесь переводим в пиксели слоя.
  const topPx = top / PX;
  const ampPx = amp / PX;
  const ridge = (x) =>
    topPx + ampPx * (0.6 * Math.sin(x * freq + p1) + 0.3 * Math.sin(x * freq * 2.9 + p2) + 0.1 * Math.sin(x * freq * 6.1));
  for (let x = 0; x < w; x++) {
    const y0 = Math.round(ridge(x));
    g.fillStyle = color;
    g.fillRect(x, y0, 1, h - y0);
    g.fillStyle = edge;
    g.fillRect(x, y0, 1, 1);
    if (grass && rand() < grass.chance) {
      g.fillStyle = grass.color;
      g.fillRect(x, y0 - 1, 1, 1 + Math.floor(rand() * 2));
    }
  }
  for (let i = 0; i < stalactites; i++) {
    const x = Math.floor(rand() * w);
    const len = 3 + Math.floor(rand() * 9);
    g.fillStyle = color;
    g.fillRect(x, 0, 2, len);
    g.fillRect(x, len, 1, 1);
  }
  return c;
}

// Ближний слой: тёмная листва по нижнему краю и редкие светлые листья.
function foliageCanvas(W, H, rand) {
  const w = Math.ceil(W / PX);
  const h = Math.ceil(H / PX);
  const c = makeCanvas(w, h);
  const g = c.getContext('2d');
  for (let i = 0; i < 70; i++) {
    const cx = rand() * w;
    const cy = h - 6 + rand() * 14;
    const r = 4 + rand() * 8;
    g.fillStyle = rand() < 0.3 ? '#16352c' : '#0c1a17';
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.fill();
  }
  for (let i = 0; i < 40; i++) {
    g.fillStyle = '#2f6b52';
    g.fillRect(Math.floor(rand() * w), h - 4 - Math.floor(rand() * 20), 1, 1);
  }
  return c;
}

export function buildParallax(room) {
  const { width: W, height: H } = room.size;
  const rand = rng(hashSeed(room.id ?? 'room'));
  return [
    // Дальний слой: тёмно-синие скалы, движется медленнее всего.
    {
      factor: 0.15,
      canvas: ridgeCanvas(W, H, rand, { color: '#2c3654', edge: '#4a5778', top: H * 0.5, amp: H * 0.08, freq: 0.012 }),
    },
    // Средний слой: скалы со сталактитами и травой по гребню.
    {
      factor: 0.4,
      canvas: ridgeCanvas(W, H, rand, {
        color: '#1c2436',
        edge: '#33405e',
        top: H * 0.66,
        amp: H * 0.06,
        freq: 0.02,
        stalactites: 40,
        grass: { color: '#2f5d3f', chance: 0.25 },
      }),
    },
    // Ближний слой: листва у низа, движется почти со скоростью камеры.
    { factor: 0.75, canvas: foliageCanvas(W, H, rand) },
  ];
}

// Слои рисуются с повтором по ширине, чтобы при прокрутке не было пустых краёв.
export function drawParallax(r, layers, camX, W, H) {
  for (const layer of layers) {
    const off = camX * (1 - layer.factor);
    const pos = ((off % W) + W) % W;
    r.image(layer.canvas, pos - W, 0, W, H);
    r.image(layer.canvas, pos, 0, W, H);
  }
}

export function drawCrystal(r, d, timeSec) {
  const { ctx } = r;
  const pulse = 0.75 + 0.25 * Math.sin(timeSec * 2.1 + d.x);
  ctx.save();
  // Свечение: аддитивное наложение радиального градиента.
  ctx.globalCompositeOperation = 'lighter';
  const gx = d.x;
  const gy = d.y - 34;
  const grad = ctx.createRadialGradient(gx, gy, 4, gx, gy, 120);
  grad.addColorStop(0, `rgba(130, 180, 255, ${0.55 * pulse})`);
  grad.addColorStop(0.5, `rgba(70, 110, 240, ${0.18 * pulse})`);
  grad.addColorStop(1, 'rgba(40, 60, 200, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(gx - 120, gy - 120, 240, 240);
  ctx.restore();

  // Основание из камня.
  r.rect(d.x - 12, d.y - 6, 24, 6, '#1a2131');
  r.rect(d.x - 12, d.y - 6, 24, 1, '#3a4666');

  // Кристалл: два ромба — внешний и светлое ядро.
  const shape = (color, k) => {
    ctx.beginPath();
    ctx.moveTo(d.x, d.y - 58 * k);
    ctx.lineTo(d.x + 12 * k, d.y - 34);
    ctx.lineTo(d.x, d.y - 6);
    ctx.lineTo(d.x - 12 * k, d.y - 34);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  };
  shape('#1b2a4d', 1.08);
  shape('#5f93e8', 1);
  shape('#e8f4ff', 0.45);
}
