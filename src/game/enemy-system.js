import { STATES } from '../core/state-machine.js';
import { overlaps } from '../engine/collision.js';
import { createBody, stepPatrol } from './movement.js';
import { resolveAttackHits } from './combat.js';

export function initEnemySystem({ bus, content }) {
  const playerDef = content.entities.find((e) => e.role === 'player');
  const enemyDefs = new Map((content.enemies ?? []).map((def) => [def.id, def]));

  let solids = content.rooms[0]?.obstacles ?? [];
  let world = content.rooms[0]?.size ?? { width: 1200, height: 800 };
  let enemies = [];
  let nextUid = 1;
  let playerBox = {
    x: playerDef.spawn.x,
    y: playerDef.spawn.y,
    w: playerDef.size.w,
    h: playerDef.size.h,
  };

  function spawnEnemiesForRoom(room) {
    solids = room.obstacles;
    world = room.size;
    enemies = [];

    for (const sp of room.enemies ?? []) {
      const def = enemyDefs.get(sp.type);
      if (!def) continue;
      enemies.push({
        uid: nextUid++,
        type: def.id,
        body: createBody({ x: sp.x, y: sp.y, w: def.size.w, h: def.size.h }),
        dir: sp.dir ?? 1,
        hp: def.health,
        maxHp: def.health,
        damage: def.damage,
        color: def.color,
        invulnTime: def.invulnTime ?? 0.25,
        invulnTimer: 0,
        params: {
          speed: def.speed,
          gravity: playerDef.movement.gravity,
          maxFallSpeed: playerDef.movement.maxFallSpeed,
          jumpSpeed: 0,
          coyoteTime: 0,
          jumpBuffer: 0,
        },
      });
    }

    bus.emit('enemies:spawned', { roomId: room.id, count: enemies.length });
  }

  bus.on('room:changed', ({ room }) => {
    if (room) spawnEnemiesForRoom(room);
  });

  bus.on('player:moved', (p) => {
    playerBox = { x: p.x, y: p.y, w: p.w, h: p.h };
  });

  bus.on('player:attack', ({ box, damage, hitIds }) => {
    const hits = resolveAttackHits(box, hitIds, enemies, damage);
    if (!hits.length) return;

    for (const { enemy, killed } of hits) {
      bus.emit('enemy:damaged', {
        uid: enemy.uid,
        type: enemy.type,
        damage,
        hp: enemy.hp,
        maxHp: enemy.maxHp,
      });
      if (killed) {
        bus.emit('enemy:died', {
          uid: enemy.uid,
          type: enemy.type,
          x: enemy.body.x,
          y: enemy.body.y,
        });
      }
    }

    enemies = enemies.filter((e) => e.hp > 0);
  });

  bus.on('tick', ({ dt, state }) => {
    if (state !== STATES.SURFACE) return;

    for (const enemy of enemies) {
      if (enemy.invulnTimer > 0) {
        enemy.invulnTimer = Math.max(0, enemy.invulnTimer - dt);
      }

      const moved = stepPatrol(enemy.body, enemy.dir, enemy.params, solids, world, dt);
      enemy.dir = moved.dir;

      if (overlaps(enemy.body, playerBox)) {
        bus.emit('enemy:contact', {
          uid: enemy.uid,
          type: enemy.type,
          damage: enemy.damage,
          x: enemy.body.x,
          y: enemy.body.y,
          w: enemy.body.w,
          h: enemy.body.h,
        });
      }
    }
  });

  bus.on('render:world', ({ r, state }) => {
    if (state !== STATES.SURFACE) return;
    for (const enemy of enemies) {
      const flash = enemy.invulnTimer > 0 && Math.floor(enemy.invulnTimer * 24) % 2 === 1;
      r.rect(enemy.body.x, enemy.body.y, enemy.body.w, enemy.body.h, flash ? '#ffffff' : enemy.color);
      if (enemy.hp < enemy.maxHp) {
        const ratio = Math.max(0, enemy.hp / enemy.maxHp);
        r.rect(enemy.body.x, enemy.body.y - 8, enemy.body.w, 4, 'rgba(0,0,0,0.5)');
        r.rect(enemy.body.x, enemy.body.y - 8, enemy.body.w * ratio, 4, '#66bb6a');
      }
    }
  });
}
