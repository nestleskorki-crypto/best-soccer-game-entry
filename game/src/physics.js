// How the ball rolls, bounces and rises, and how players carry it. Nothing here
// knows about teams or tactics: it only moves circles on a pitch and says when
// the ball crosses a goal line.
import { BALL, PITCH, PLAYER } from './config.js';

/** Move a point by a velocity for `dt` seconds. */
export function integrate(body, dt) {
  body.x += body.vx * dt;
  body.y += body.vy * dt;
}

/** Slow the ball down as it rolls, and let a rising shot come back to earth. */
export function rollBall(ball, dt) {
  const drag = Math.exp(-BALL.friction * dt);
  ball.vx *= drag;
  ball.vy *= drag;
  if (Math.abs(ball.vx) < 4) ball.vx = 0;
  if (Math.abs(ball.vy) < 4) ball.vy = 0;
  if (ball.z > 0) {
    ball.zv -= 260 * dt;
    ball.z += ball.zv * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.zv = 0;
    }
  }
}

/**
 * Bounce the ball off the pitch walls. A ball on the ground that enters a goal
 * mouth keeps going into the net instead of bouncing. Returns 'left' or 'right'
 * when the ball has fully crossed that goal line, else null.
 */
export function bounceBall(ball) {
  const left = PITCH.x;
  const right = PITCH.x + PITCH.width;
  const top = PITCH.y;
  const bottom = PITCH.y + PITCH.height;
  const goalTop = PITCH.y + (PITCH.height - PITCH.goalWidth) / 2;
  const goalBottom = goalTop + PITCH.goalWidth;
  const inMouth = ball.y > goalTop && ball.y < goalBottom;

  if (ball.x - BALL.radius < left - PITCH.goalDepth) return 'left';
  if (ball.x + BALL.radius > right + PITCH.goalDepth) return 'right';
  if (ball.x - BALL.radius < left && !inMouth) {
    ball.x = left + BALL.radius;
    ball.vx = Math.abs(ball.vx) * BALL.wallBounce;
  }
  if (ball.x + BALL.radius > right && !inMouth) {
    ball.x = right - BALL.radius;
    ball.vx = -Math.abs(ball.vx) * BALL.wallBounce;
  }
  if (ball.y - BALL.radius < top) {
    ball.y = top + BALL.radius;
    ball.vy = Math.abs(ball.vy) * BALL.wallBounce;
  }
  if (ball.y + BALL.radius > bottom) {
    ball.y = bottom - BALL.radius;
    ball.vy = -Math.abs(ball.vy) * BALL.wallBounce;
  }
  return null;
}

/** Keep a player inside the pitch (keepers may step into their goal mouth). */
export function clampPlayer(player) {
  const left = PITCH.x - PITCH.goalDepth;
  const right = PITCH.x + PITCH.width + PITCH.goalDepth;
  player.x = Math.min(right - PLAYER.radius, Math.max(left + PLAYER.radius, player.x));
  player.y = Math.min(PITCH.y + PITCH.height - PLAYER.radius, Math.max(PITCH.y + PLAYER.radius, player.y));
}

/**
 * A player dribbles the ball when it is close and slow enough to trap: the ball
 * sticks just ahead of the player and takes the player's velocity. Returns true
 * when the ball was trapped.
 */
export function trapBall(player, ball) {
  const dx = ball.x - player.x;
  const dy = ball.y - player.y;
  const distance = Math.hypot(dx, dy);
  const speed = Math.hypot(ball.vx, ball.vy);
  if (ball.z > 0 || distance > PLAYER.trapRadius || speed > 640) return false;
  const angle = Math.atan2(dy, dx);
  let nx = player.x + Math.cos(angle) * (PLAYER.radius + BALL.radius - 2);
  let ny = player.y + Math.sin(angle) * (PLAYER.radius + BALL.radius - 2);
  // Never trap the ball over the goal line: a trap inside the net would score
  // by itself. Keep the ball on the field side of the line instead.
  nx = Math.min(PITCH.x + PITCH.width - BALL.radius, Math.max(PITCH.x + BALL.radius, nx));
  ball.x = nx;
  ball.y = ny;
  ball.vx = player.vx * 0.9;
  ball.vy = player.vy * 0.9;
  ball.owner = player;
  return true;
}

/** Kick the ball from `player` toward (`tx`, `ty`) at `speed`, with a rise. */
export function kickBall(player, ball, tx, ty, speed, rise) {
  const angle = Math.atan2(ty - player.y, tx - player.x);
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;
  ball.z = 0;
  ball.zv = rise > 0 ? 150 + rise * 160 : 0;
  ball.owner = null;
  ball.lastTouch = player;
}
