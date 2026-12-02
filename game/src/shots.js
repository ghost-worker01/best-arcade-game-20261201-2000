// The screenshot scenes behind ?shot=title|play|busy|over. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered
// by a simple autopilot (chase the lowest matching ember or supernova, shy
// away from a void shard overhead), so the frame is what a short game really
// looks like and the same seed always gives the same frame.

import { FIELD, STEP } from './config.js';
import { EVENT_OVER, KIND_EMBER, KIND_NOVA, KIND_SHARD } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 17;
const BUSY_SECONDS = 12;
const END_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 30;
/** How far ahead, in seconds, the autopilot checks a shard's path. */
const HORIZON_PLAY = 0.55;
const HORIZON_BUSY = 0.45;
const HORIZON_END = 0.16;
/** Extra room, each side, it keeps between the crucible and a shard. */
const MARGIN = 16;

/** Is a shard going to cross the crucible if it moves in `direction`? */
function shardThreat(state, direction, horizon) {
  const player = state.player;
  for (let t = SAMPLE; t <= horizon; t += SAMPLE) {
    const x = Math.min(
      FIELD.width - player.width,
      Math.max(0, player.x + direction * 560 * t),
    );
    for (let index = 0; index < state.embers.length; index += 1) {
      const ember = state.embers[index];
      if (!ember.active || ember.kind !== KIND_SHARD) continue;
      const y = ember.y + ember.speed * t;
      if (
        y + ember.radius > player.y &&
        y < player.y + player.height &&
        ember.x < x + player.width + MARGIN &&
        ember.x + ember.radius > x - MARGIN
      ) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Steer toward the lowest catchable ember (matching colour, or a supernova);
 * step aside when a shard threatens the crucible. With a short horizon the
 * pilot is caught out once the shards speed up, as a hurried player is.
 */
function autopilot(state, horizon) {
  const player = state.player;
  const centre = player.x + player.width / 2;
  let target = null;
  for (let index = 0; index < state.embers.length; index += 1) {
    const ember = state.embers[index];
    if (!ember.active) continue;
    const catchable =
      ember.kind === KIND_NOVA ||
      (ember.kind === KIND_EMBER && ember.color === player.target);
    if (!catchable) continue;
    if (target === null || ember.y > target.y) target = ember;
  }
  let wanted = 0;
  if (target !== null) {
    wanted = target.x > centre + 10 ? 1 : target.x < centre - 10 ? -1 : 0;
  } else if (Math.abs(centre - FIELD.width / 2) > 40) {
    wanted = centre < FIELD.width / 2 ? 1 : -1;
  }
  if (!shardThreat(state, wanted, horizon)) return wanted;
  if (!shardThreat(state, -wanted, horizon)) return -wanted;
  if (!shardThreat(state, 0, horizon)) return 0;
  return wanted;
}

/**
 * Set `world` to the named scene (title, play, busy or over; any other name
 * is title) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'busy' && name !== 'over') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, 0, null, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'busy') {
    world.advanceToWave(4);
    for (let index = 0; index < BUSY_SECONDS / STEP; index += 1) {
      if (world.step(STEP, autopilot(world.state, HORIZON_BUSY), null, false) & EVENT_OVER) break;
    }
    // Fill the sky for the cover frame, then let it settle half a second.
    world.sprinkle(12);
    for (let index = 0; index < 0.5 / STEP; index += 1) {
      world.step(STEP, autopilot(world.state, HORIZON_BUSY), null, false);
    }
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  const limit = name === 'over' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const horizon = name === 'over' ? HORIZON_END : HORIZON_PLAY;
  for (let index = 0; index < limit / STEP; index += 1) {
    if (world.step(STEP, autopilot(world.state, horizon), null, false) & EVENT_OVER) break;
  }
  const over = world.state.lives === 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
