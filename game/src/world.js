// The game's rules and state, with no drawing and no browser in it: the
// crucible, the pool of falling embers, void shards and supernovas, spawning,
// catching, combos, waves, score, lives and the wave banner. step() advances
// one fixed step and returns what happened as bit flags, so the caller can
// react (sound, shake, announcements) without the world knowing about them.
// Nothing here allocates after createWorld returns, and every roll comes
// from the seeded generator it was given.

import {
  EMBER, EMBER_COLORS, FIELD, LIVES, MAX_WAVE, NOVA, PARTICLE_POOL,
  PLAYER, POOL_SIZE, POPUP_POOL, SHARD, colorsInWave, waveBonus, waveQuota,
} from './config.js';
import { range } from './random.js';

export const KIND_EMBER = 0;
export const KIND_SHARD = 1;
export const KIND_NOVA = 2;

export const EVENT_CATCH = 1;
export const EVENT_WRONG = 2;
export const EVENT_NOVA = 4;
export const EVENT_HIT = 8;
export const EVENT_OVER = 16;
export const EVENT_WAVE = 32;
export const EVENT_ATTUNE = 64;
export const EVENT_MISS = 128;

const TRAIL_LENGTH = 5;

function overlapsEmber(ember, player) {
  const catchY = FIELD.groundY - 6;
  return (
    ember.y + ember.radius >= catchY - 14 &&
    ember.y - ember.radius <= catchY + 30 &&
    ember.x + ember.radius > player.x + 6 &&
    ember.x - ember.radius < player.x + player.width - 6
  );
}

export function createWorld(random) {
  const player = {
    x: 0, y: FIELD.groundY - PLAYER.height, width: PLAYER.width, height: PLAYER.height,
    target: 0, attuneCooldown: 0, invulnerable: 0,
  };
  const embers = [];
  for (let index = 0; index < POOL_SIZE; index += 1) {
    const trail = [];
    for (let t = 0; t < TRAIL_LENGTH; t += 1) trail.push({ x: 0, y: 0 });
    embers.push({
      active: false, kind: KIND_EMBER, color: 0, x: 0, y: 0, radius: EMBER.radius,
      speed: 0, spin: 0, angle: 0, trail, trailAge: 0,
    });
  }
  const particles = [];
  for (let index = 0; index < PARTICLE_POOL; index += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 2, color: '#ffffff' });
  }
  const popups = [];
  for (let index = 0; index < POPUP_POOL; index += 1) {
    popups.push({ active: false, x: 0, y: 0, text: '', life: 0, color: '#ffffff', size: 22 });
  }
  const state = {
    player, embers, particles, popups,
    score: 0, lives: LIVES, wave: 1, combo: 0, bestCombo: 0,
    catches: 0, quota: waveQuota(1), elapsed: 0, spawnTimer: 0.6,
    shake: 0, flash: 0, banner: '', bannerLife: 0, muted: false,
  };

  function reset() {
    player.x = (FIELD.width - player.width) / 2;
    player.target = 0;
    player.attuneCooldown = 0;
    player.invulnerable = 0;
    for (const ember of embers) ember.active = false;
    for (const particle of particles) particle.active = false;
    for (const popup of popups) popup.active = false;
    state.score = 0;
    state.lives = LIVES;
    state.wave = 1;
    state.combo = 0;
    state.bestCombo = 0;
    state.catches = 0;
    state.quota = waveQuota(1);
    state.elapsed = 0;
    state.spawnTimer = 0.6;
    state.shake = 0;
    state.flash = 0;
    state.banner = 'WAVE 1 — CATCH THE RUBY EMBERS';
    state.bannerLife = 2.2;
  }

  function freeEmber() {
    for (let index = 0; index < embers.length; index += 1) {
      if (!embers[index].active) return embers[index];
    }
    return null;
  }

  function burst(x, y, color, count, speed, size) {
    let made = 0;
    for (let index = 0; index < particles.length && made < count; index += 1) {
      const particle = particles[index];
      if (particle.active) continue;
      const angle = random() * Math.PI * 2;
      const velocity = range(random, speed * 0.4, speed);
      particle.active = true;
      particle.x = x;
      particle.y = y;
      particle.vx = Math.cos(angle) * velocity;
      particle.vy = Math.sin(angle) * velocity - speed * 0.35;
      particle.maxLife = range(random, 0.35, 0.8);
      particle.life = particle.maxLife;
      particle.size = range(random, size * 0.6, size * 1.4);
      particle.color = color;
      made += 1;
    }
  }

  function popup(x, y, text, color, size) {
    for (let index = 0; index < popups.length; index += 1) {
      const item = popups[index];
      if (item.active) continue;
      item.active = true;
      item.x = x;
      item.y = y;
      item.text = text;
      item.color = color;
      item.size = size || 22;
      item.life = 1.0;
      return;
    }
  }

  function spawnInterval() {
    return Math.max(
      EMBER.minInterval,
      EMBER.interval * EMBER.intervalScale ** (state.wave - 1),
    );
  }

  function spawn() {
    const ember = freeEmber();
    if (ember === null) return;
    const wave = state.wave;
    const roll = random();
    const shardChance = Math.min(SHARD.maxChance, SHARD.baseChance + SHARD.chancePerWave * (wave - 1));
    ember.active = true;
    ember.angle = 0;
    ember.spin = range(random, -2.2, 2.2);
    ember.trailAge = 0;
    for (const point of ember.trail) {
      point.x = 0;
      point.y = -999;
    }
    if (roll < shardChance) {
      ember.kind = KIND_SHARD;
      ember.color = -1;
      ember.radius = SHARD.radius;
      ember.speed = EMBER.baseSpeed + EMBER.speedPerWave * (wave - 1) + SHARD.speedBonus + random() * EMBER.speedJitter;
    } else if (roll < shardChance + NOVA.chance) {
      ember.kind = KIND_NOVA;
      ember.color = -1;
      ember.radius = NOVA.radius;
      ember.speed = EMBER.baseSpeed + EMBER.speedPerWave * (wave - 1) + NOVA.speedBonus + random() * EMBER.speedJitter;
    } else {
      ember.kind = KIND_EMBER;
      ember.color = Math.floor(random() * colorsInWave(wave));
      ember.radius = EMBER.radius;
      ember.speed = EMBER.baseSpeed + EMBER.speedPerWave * (wave - 1) + random() * EMBER.speedJitter;
    }
    ember.x = range(random, ember.radius + 8, FIELD.width - ember.radius - 8);
    ember.y = -ember.radius - 4;
  }

  /** Cycle the crucible's target colour. Returns true when it changed. */
  function attune() {
    if (player.attuneCooldown > 0) return false;
    player.attuneCooldown = PLAYER.attuneCooldown;
    player.target = (player.target + 1) % colorsInWave(state.wave);
    burst(
      player.x + player.width / 2, player.y + 8,
      EMBER_COLORS[player.target].main, 12, 160, 3,
    );
    return true;
  }

  /** Jump straight to a wave (screenshot staging only): sets wave, quota and pace. */
  function advanceToWave(wave) {
    state.wave = Math.min(MAX_WAVE, wave);
    state.catches = 0;
    state.quota = waveQuota(state.wave);
    state.spawnTimer = 0.1;
    state.banner = `WAVE ${state.wave} — ${colorsInWave(state.wave)} COLOURS FALLING`;
    state.bannerLife = 2.2;
  }

  /**
   * Scatter `count` fresh embers across the sky at random heights
   * (screenshot staging only): a busy frame needs a full sky, and the
   * ordinary spawn timer can only fill it one ember at a time.
   */
  function sprinkle(count) {
    for (let n = 0; n < count; n += 1) {
      const already = new Set(embers.filter((ember) => ember.active));
      spawn();
      const fresh = embers.find((ember) => ember.active && !already.has(ember));
      if (fresh === undefined) break;
      fresh.y = range(random, 40, FIELD.groundY * 0.62);
    }
  }

  function clearWave() {
    const bonus = waveBonus(state.wave);
    state.score += bonus;
    popup(FIELD.width / 2, 300, `WAVE ${state.wave} CLEAR  +${bonus}`, '#ffd75e', 30);
    burst(FIELD.width / 2, 320, '#ffd75e', 40, 260, 4);
    state.wave = Math.min(MAX_WAVE, state.wave + 1);
    state.catches = 0;
    state.quota = waveQuota(state.wave);
    const colours = colorsInWave(state.wave);
    state.banner = `WAVE ${state.wave} — ${colours} COLOURS IN PLAY`;
    state.bannerLife = 2.4;
    if (player.target >= colours) player.target = 0;
  }

  function resolveCatch(ember) {
    const colour = EMBER_COLORS[ember.color];
    const centreX = player.x + player.width / 2;
    if (ember.kind === KIND_NOVA) {
      const points = NOVA.basePoints + Math.min(state.combo, EMBER.comboCap) * EMBER.comboStep;
      state.score += points;
      state.combo += 1;
      state.bestCombo = Math.max(state.bestCombo, state.combo);
      state.catches += 1;
      popup(ember.x, ember.y - 10, `SUPERNOVA +${points}`, '#fff3b0', 26);
      burst(ember.x, ember.y, '#ffd75e', 26, 300, 4);
      burst(ember.x, ember.y, '#ffffff', 14, 200, 3);
      return EVENT_NOVA;
    }
    if (ember.color === player.target) {
      const points = EMBER.basePoints + Math.min(state.combo, EMBER.comboCap) * EMBER.comboStep;
      state.score += points;
      state.combo += 1;
      state.bestCombo = Math.max(state.bestCombo, state.combo);
      state.catches += 1;
      popup(ember.x, ember.y - 10, `+${points}`, colour.glow, 22);
      burst(ember.x, ember.y, colour.main, 14, 220, 3.5);
      if (state.combo > 0 && state.combo % 10 === 0) {
        popup(centreX, player.y - 40, `COMBO x${state.combo}!`, '#ffffff', 26);
      }
      return EVENT_CATCH;
    }
    state.combo = 0;
    state.score = Math.max(0, state.score - EMBER.wrongPenalty);
    popup(ember.x, ember.y - 10, `-${EMBER.wrongPenalty} WRONG`, '#ff8fa3', 20);
    burst(ember.x, ember.y, colour.main, 8, 140, 3);
    return EVENT_WRONG;
  }

  function resolveShard(ember) {
    state.lives -= 1;
    state.combo = 0;
    state.shake = 1;
    state.flash = 0.45;
    player.invulnerable = PLAYER.invulnerable;
    popup(ember.x, ember.y - 10, 'VOID SHARD!', '#ff4d6d', 24);
    burst(ember.x, ember.y, '#ff4d6d', 24, 280, 4);
    burst(ember.x, ember.y, '#3a2a5e', 12, 160, 5);
    return state.lives <= 0 ? EVENT_HIT | EVENT_OVER : EVENT_HIT;
  }

  /**
   * One fixed step. `direction` is -1, 0 or 1 (left, still, right).
   * `moveTo` is an absolute crucible x from the mouse, or null for keyboard.
   * With `harmless` set (the title screen's backdrop) things fall but nothing
   * touches the player and nothing scores.
   */
  function step(dt, direction, moveTo, harmless) {
    let events = 0;
    state.elapsed += dt;
    if (state.bannerLife > 0) state.bannerLife = Math.max(0, state.bannerLife - dt);
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 2.2);
    if (state.flash > 0) state.flash = Math.max(0, state.flash - dt * 1.8);
    if (player.attuneCooldown > 0) player.attuneCooldown = Math.max(0, player.attuneCooldown - dt);
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);

    if (moveTo !== null && moveTo !== undefined) {
      const delta = moveTo - player.x;
      const maxStep = PLAYER.speed * 1.6 * dt;
      player.x += Math.max(-maxStep, Math.min(maxStep, delta));
    } else {
      player.x = Math.min(
        FIELD.width - player.width,
        Math.max(0, player.x + direction * PLAYER.speed * dt),
      );
    }

    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawn();
      state.spawnTimer += spawnInterval();
    }

    for (let index = 0; index < embers.length; index += 1) {
      const ember = embers[index];
      if (!ember.active) continue;
      ember.y += ember.speed * dt;
      ember.angle += ember.spin * dt;
      ember.trailAge += dt;
      if (ember.trailAge >= 0.03) {
        ember.trailAge = 0;
        for (let t = TRAIL_LENGTH - 1; t > 0; t -= 1) {
          ember.trail[t].x = ember.trail[t - 1].x;
          ember.trail[t].y = ember.trail[t - 1].y;
        }
        ember.trail[0].x = ember.x;
        ember.trail[0].y = ember.y;
      }
      if (ember.y - ember.radius > FIELD.groundY + 24) {
        ember.active = false;
        if (!harmless && ember.kind === KIND_EMBER && ember.color === player.target) {
          if (state.combo > 0) popup(player.x + player.width / 2, player.y - 30, 'DROPPED!', '#a99ecf', 18);
          state.combo = 0;
          events |= EVENT_MISS;
        }
        continue;
      }
      if (harmless || !overlapsEmber(ember, player)) continue;
      ember.active = false;
      if (ember.kind === KIND_SHARD) {
        if (player.invulnerable === 0) events |= resolveShard(ember);
      } else {
        events |= resolveCatch(ember);
      }
      if (events & EVENT_OVER) break;
    }

    for (let index = 0; index < particles.length; index += 1) {
      const particle = particles[index];
      if (!particle.active) continue;
      particle.life -= dt;
      if (particle.life <= 0) {
        particle.active = false;
        continue;
      }
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 320 * dt;
    }

    for (let index = 0; index < popups.length; index += 1) {
      const item = popups[index];
      if (!item.active) continue;
      item.life -= dt;
      item.y -= 42 * dt;
      if (item.life <= 0) item.active = false;
    }

    if (!harmless && state.catches >= state.quota && !(events & EVENT_OVER)) {
      clearWave();
      events |= EVENT_WAVE;
    }
    return events;
  }

  reset();
  return { state, reset, step, attune, advanceToWave, sprinkle };
}
