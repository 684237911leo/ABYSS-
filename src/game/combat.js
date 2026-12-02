// Чистая боевая механика (без DOM и Canvas). Тестируется напрямую в Node.
import { overlaps } from '../engine/collision.js';

export function getAttackBox(body, facing, attackParams) {
  const w = attackParams.range;
  const h = attackParams.height ?? body.h;
  const x = facing >= 0 ? body.x + body.w : body.x - w;
  const y = body.y + (body.h - h) / 2;
  return { x, y, w, h };
}

export function createCombatState(maxHealth) {
  return {
    hp: maxHealth,
    maxHp: maxHealth,
    invulnTimer: 0,
    attackTimer: 0,
    cooldownTimer: 0,
    hitIds: new Set(),
  };
}

export function stepCombatTimers(state, dt) {
  state.invulnTimer = Math.max(0, state.invulnTimer - dt);
  state.cooldownTimer = Math.max(0, state.cooldownTimer - dt);
  if (state.attackTimer > 0) {
    state.attackTimer = Math.max(0, state.attackTimer - dt);
    if (state.attackTimer === 0) {
      state.hitIds.clear();
    }
  }
}

export function tryStartAttack(state, attackParams) {
  if (state.cooldownTimer > 0 || state.attackTimer > 0) {
    return false;
  }
  state.attackTimer = attackParams.duration;
  state.cooldownTimer = attackParams.cooldown;
  state.hitIds.clear();
  return true;
}

export function applyDamageToEnemy(enemy, damage, invulnTime = 0) {
  if (enemy.hp <= 0 || enemy.invulnTimer > 0) {
    return { damaged: false, killed: false };
  }
  enemy.hp = Math.max(0, enemy.hp - damage);
  if (enemy.hp === 0) {
    return { damaged: true, killed: true };
  }
  enemy.invulnTimer = invulnTime;
  return { damaged: true, killed: false };
}

export function resolveAttackHits(attackBox, hitIds, enemies, damage) {
  const results = [];
  for (const enemy of enemies) {
    if (enemy.hp <= 0 || hitIds.has(enemy.uid)) continue;
    if (!overlaps(attackBox, enemy.body)) continue;
    hitIds.add(enemy.uid);
    const res = applyDamageToEnemy(enemy, damage, enemy.invulnTime);
    if (res.damaged) {
      results.push({ enemy, damage, killed: res.killed });
    }
  }
  return results;
}

export function applyDamageToPlayer(playerCombat, damage, invulnTime, knockback, sourceDir) {
  if (playerCombat.hp <= 0 || playerCombat.invulnTimer > 0) {
    return { damaged: false, died: false, knockbackVx: 0, knockbackVy: 0 };
  }
  playerCombat.hp = Math.max(0, playerCombat.hp - damage);
  playerCombat.invulnTimer = invulnTime;
  const dir = sourceDir >= 0 ? 1 : -1;
  return {
    damaged: true,
    died: playerCombat.hp === 0,
    knockbackVx: dir * knockback.x,
    knockbackVy: -Math.abs(knockback.y),
  };
}
