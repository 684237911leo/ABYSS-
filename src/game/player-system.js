import { buildSprite, makeSpriteCanvas, drawSprite } from './character-model.js';
import { STATES } from '../core/state-machine.js';
import { createBody, stepBody } from './movement.js';
import {
  applyDamageToPlayer,
  createCombatState,
  getAttackBox,
  stepCombatTimers,
  tryStartAttack,
} from './combat.js';

const KNOCKBACK_DECAY = 1400;

export function initPlayerSystem({ bus, content }) {
  const def = content.entities.find((e) => e.role === 'player');
  const initialRoom = content.rooms[0];
  const body = createBody({ x: def.spawn.x, y: def.spawn.y, w: def.size.w, h: def.size.h });
  const params = { speed: def.speed, ...def.movement };
  const combat = createCombatState(def.health);
  const sprite = buildSprite(content.character.body, content.character.gear, def.loadout, content.character.palette);
  let spriteCanvas = null; // создаётся при первой отрисовке (нужен DOM)

  let solids = initialRoom.obstacles;
  let world = initialRoom.size;
  let facing = 1;
  let knockbackVx = 0;

  const emitCameraTarget = () => bus.emit('camera:target', { x: body.x + body.w / 2, y: body.y + body.h / 2, world });
  const snapshot = () => ({
    x: body.x,
    y: body.y,
    w: body.w,
    h: body.h,
    vy: body.vy,
    grounded: body.grounded,
    facing,
    hp: combat.hp,
    maxHp: combat.maxHp,
    invulnTimer: combat.invulnTimer,
  });
  const emitHealth = () => bus.emit('player:health', { hp: combat.hp, maxHp: combat.maxHp });

  // Новый забег: здоровье и боевые таймеры в исходном состоянии.
  bus.on('run:restarted', () => {
    combat.hp = combat.maxHp;
    combat.invulnTimer = 0;
    combat.attackTimer = 0;
    combat.cooldownTimer = 0;
    combat.hitIds.clear();
    knockbackVx = 0;
    emitHealth();
    bus.emit('player:moved', snapshot());
  });

  bus.on('room:changed', ({ room }) => {
    solids = room.obstacles;
    world = room.size;
    emitCameraTarget();
  });

  bus.on('player:spawn', ({ x, y, room }) => {
    if (room) {
      solids = room.obstacles;
      world = room.size;
    }
    body.x = x;
    body.y = y;
    body.vy = 0;
    body.grounded = false;
    body.coyote = 0;
    body.buffer = 0;
    knockbackVx = 0;
    emitCameraTarget();
    bus.emit('player:moved', snapshot());
  });

  bus.on('enemy:contact', ({ damage, x, w }) => {
    if (combat.hp <= 0) return;
    const playerCenter = body.x + body.w / 2;
    const enemyCenter = x + w / 2;
    const dir = playerCenter >= enemyCenter ? 1 : -1;
    const res = applyDamageToPlayer(combat, damage, def.invulnTime, def.knockback, dir);
    if (!res.damaged) return;

    knockbackVx = res.knockbackVx;
    body.vy = res.knockbackVy;
    body.grounded = false;

    emitHealth();
    bus.emit('player:damaged', {
      damage,
      hp: combat.hp,
      maxHp: combat.maxHp,
      invulnTimer: combat.invulnTimer,
    });

    if (res.died) {
      bus.emit('player:died', { hp: 0, maxHp: combat.maxHp });
    }
  });

  bus.emit('player:moved', snapshot());
  emitHealth();
  emitCameraTarget();

  bus.on('tick', ({ dt, state, input }) => {
    if (state !== STATES.SURFACE) return;

    stepCombatTimers(combat, dt);

    if (input.x > 0) facing = 1;
    else if (input.x < 0) facing = -1;

    if (input.attackPressed) {
      if (tryStartAttack(combat, def.attack)) {
        bus.emit('player:attack:started', {
          box: getAttackBox(body, facing, def.attack),
          damage: def.attack.damage,
        });
      }
    }

    const { x, y } = body;
    const effectiveVx = input.x * params.speed + knockbackVx;
    const effectiveInput = {
      ...input,
      x: params.speed > 0 ? effectiveVx / params.speed : 0,
    };

    const ev = stepBody(body, effectiveInput, params, solids, world, dt);

    if (knockbackVx > 0) knockbackVx = Math.max(0, knockbackVx - KNOCKBACK_DECAY * dt);
    else if (knockbackVx < 0) knockbackVx = Math.min(0, knockbackVx + KNOCKBACK_DECAY * dt);

    if (ev.jumped) bus.emit('player:jumped', snapshot());
    if (ev.landed) bus.emit('player:landed', snapshot());
    if (body.x !== x || body.y !== y) {
      bus.emit('player:moved', snapshot());
      emitCameraTarget();
    }

    if (combat.attackTimer > 0) {
      bus.emit('player:attack', {
        box: getAttackBox(body, facing, def.attack),
        damage: def.attack.damage,
        hitIds: combat.hitIds,
      });
    }
  });

  bus.on('render:world', ({ r, state }) => {
    if (state !== STATES.SURFACE) return;
    const blinkHide = combat.invulnTimer > 0 && Math.floor(combat.invulnTimer * 20) % 2 === 1;
    if (!blinkHide) {
      spriteCanvas ??= makeSpriteCanvas(sprite);
      drawSprite(r, body, facing, sprite, spriteCanvas);
    }
    if (combat.attackTimer > 0) {
      const box = getAttackBox(body, facing, def.attack);
      r.rect(box.x, box.y, box.w, box.h, 'rgba(255, 241, 118, 0.45)');
      r.strokeRect(box.x, box.y, box.w, box.h, '#fff176', 2);
    }
  });
}
