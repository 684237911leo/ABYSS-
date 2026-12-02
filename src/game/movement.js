// Физика платформера: чистый модуль без DOM и без шины событий.
// Все параметры приходят из контента (см. entities[].movement и entities[].speed).
import { overlaps, moveAndCollide } from '../engine/collision.js';

const PROBE = 0.01; // на сколько «щупаем» вниз, чтобы понять, стоит ли тело на опоре

export function createBody({ x, y, w, h }) {
  return { x, y, w, h, vy: 0, grounded: false, coyote: 0, buffer: 0 };
}

function standsOnSomething(b, solids, world) {
  if (b.y + b.h >= world.height - PROBE) return true;
  const probe = { x: b.x, y: b.y + PROBE, w: b.w, h: b.h };
  return solids.some((s) => overlaps(probe, s));
}

// Длина подшага меньше половины меньшей стороны тела, поэтому тело не может
// «перепрыгнуть» препятствие любой толщины, даже на огромной скорости.
function subSteps(b, d) {
  const n = Math.max(1, Math.ceil(Math.abs(d) / (Math.min(b.w, b.h) / 2)));
  return { n, part: d / n };
}

function moveX(b, dx, solids, world) {
  if (dx === 0) return;
  const { n, part } = subSteps(b, dx);
  for (let i = 0; i < n; i++) {
    moveAndCollide(b, part, 0, solids);
    b.x = Math.max(0, Math.min(b.x, world.width - b.w));
  }
}

// Возвращает 'down', 'up' или null — с чем столкнулось тело по вертикали.
function moveY(b, dy, solids, world) {
  if (dy === 0) return null;
  const { n, part } = subSteps(b, dy);
  for (let i = 0; i < n; i++) {
    const before = b.y;
    moveAndCollide(b, 0, part, solids);
    if (b.y + b.h > world.height) b.y = world.height - b.h;
    if (b.y < 0) b.y = 0;
    if (Math.abs(b.y - (before + part)) > 1e-9) return part > 0 ? 'down' : 'up';
  }
  return null;
}

// Один фиксированный тик. input: { x, aPressed }. p: { speed, gravity, maxFallSpeed,
// jumpSpeed, coyoteTime, jumpBuffer }. Возвращает { jumped, landed }.
export function stepBody(b, input, p, solids, world, dt) {
  const wasGrounded = b.grounded;
  let jumped = false;
  const jumpPressed = Boolean(input.jumpPressed ?? input.aPressed);

  // Прыжок: нажатие сейчас или запомненное в буфере; разрешён на земле или в окне койота.
  const wantJump = jumpPressed || b.buffer > 0;
  if (wantJump && (b.grounded || b.coyote > 0)) {
    b.vy = -p.jumpSpeed;
    b.buffer = 0;
    b.coyote = 0;
    b.grounded = false;
    jumped = true;
  } else if (jumpPressed) {
    b.buffer = p.jumpBuffer;
  } else {
    b.buffer = Math.max(0, b.buffer - dt);
  }

  // Гравитация: точное интегрирование для постоянного ускорения (трапеция),
  // скорость падения ограничена.
  const vOld = b.vy;
  const vNew = Math.min(vOld + p.gravity * dt, p.maxFallSpeed);
  b.vy = vNew;
  const dy = ((vOld + vNew) / 2) * dt;
  const dx = (input.x || 0) * p.speed * dt;

  moveX(b, dx, solids, world);
  const hit = moveY(b, dy, solids, world);
  if (hit) b.vy = 0;

  b.grounded = b.vy >= 0 && standsOnSomething(b, solids, world);
  if (b.grounded) b.vy = 0;

  b.coyote = b.grounded ? p.coyoteTime : Math.max(0, b.coyote - dt);

  return { jumped, landed: !wasGrounded && b.grounded };
}

// Есть ли опора под точкой (probeX, footY): пол комнаты или верх платформы.
export function hasFloorAt(probeX, footY, solids, world) {
  if (probeX < 0 || probeX > world.width) return false;
  if (footY >= world.height - 1) return true;
  const eps = 2;
  for (const s of solids) {
    if (probeX >= s.x && probeX <= s.x + s.w && Math.abs(s.y - footY) <= eps) return true;
  }
  return false;
}

// Шаг патрулирующего врага на базе stepBody: разворот у края опоры и у стены.
export function stepPatrol(body, dir, params, solids, world, dt) {
  let nextDir = dir >= 0 ? 1 : -1;
  let turned = false;

  if (body.grounded) {
    const probeX = nextDir > 0 ? body.x + body.w + 1 : body.x - 1;
    const footY = body.y + body.h;
    if (!hasFloorAt(probeX, footY, solids, world)) {
      nextDir = -nextDir;
      turned = true;
    }
  }

  const prevX = body.x;
  stepBody(body, { x: nextDir, jumpPressed: false }, params, solids, world, dt);

  if (!turned && dt > 0 && params.speed > 0 && Math.abs(body.x - prevX) < 1e-6) {
    nextDir = -nextDir;
    turned = true;
  }

  return { dir: nextDir, turned };
}
