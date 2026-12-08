// The brains of both teams. The same policy steers the player's teammates, the
// whole away team, and the player's own player when a screenshot scene plays
// itself: move into space when attacking, press the carrier when defending, and
// shoot when the goal is near and the angle is open.
import { BALL, FORMATION, PITCH, PLAYER, SHOOT } from './config.js';
import { kickBall } from './physics.js';

/** Which way this team attacks: +1 is right, -1 is left. */
export function attackDirection(teamIndex, half) {
  return teamIndex === 0 ? (half === 1 ? 1 : -1) : (half === 1 ? -1 : 1);
}

/** The spot a player holds when their team has the ball: pushed up the pitch. */
function attackSpot(player, ball, direction) {
  const base = FORMATION[player.slot];
  const homeX = direction === 1
    ? PITCH.x + base.x * PITCH.width
    : PITCH.x + (1 - base.x) * PITCH.width;
  return {
    x: homeX + direction * 0.16 * PITCH.width + (ball.x - PITCH.x - PITCH.width / 2) * 0.12,
    y: PITCH.y + base.y * PITCH.height + (ball.y - (PITCH.y + PITCH.height / 2)) * 0.18,
  };
}

/** The spot a player holds when their team does not have the ball: goal-side. */
function defendSpot(player, ball, direction) {
  const base = FORMATION[player.slot];
  const homeX = direction === 1
    ? PITCH.x + base.x * PITCH.width
    : PITCH.x + (1 - base.x) * PITCH.width;
  const goalX = direction === 1 ? PITCH.x : PITCH.x + PITCH.width;
  return {
    x: goalX + (homeX - goalX) * 0.75 + (ball.x - goalX) * 0.12,
    y: PITCH.y + base.y * PITCH.height + (ball.y - (PITCH.y + PITCH.height / 2)) * 0.22,
  };
}

/** The keeper's spot: on the line, between the ball and the far post — biased
 * toward the centre, so a shot across the goal is covered and only a close
 * one, or a far-corner strike from wide, beats them. */
function keeperSpot(player, ball, direction) {
  const goalX = direction === 1 ? PITCH.x + 18 : PITCH.x + PITCH.width - 18;
  const goalTop = PITCH.y + (PITCH.height - PITCH.goalWidth) / 2;
  const goalBottom = goalTop + PITCH.goalWidth;
  const centre = PITCH.y + PITCH.height / 2;
  const biased = centre + (ball.y - centre) * 0.45;
  const y = Math.min(goalBottom - 14, Math.max(goalTop + 14, biased));
  return { x: goalX, y };
}

/** Steer a player toward a spot: returns the unit move vector. */
export function steerToward(player, spot) {
  const dx = spot.x - player.x;
  const dy = spot.y - player.y;
  const distance = Math.hypot(dx, dy);
  if (distance < 6) return { x: 0, y: 0 };
  return { x: dx / distance, y: dy / distance };
}

/**
 * Decide what one AI player does this step. `state` is the world state, `me` is
 * the player, `hasBall` says their team owns the ball, and `controlled` is the
 * player the human is steering (AI leaves it alone). Returns the move vector,
 * and may pass or shoot the ball.
 */
export function decidePlayer(state, me, hasBall, controlled) {
  const direction = attackDirection(me.team, state.half);
  const ball = state.ball;
  me.pressing = false;
  if (me === controlled) return { x: 0, y: 0 };

  if (me.slot === 0) {
    // The keeper: hold the line, and dive at a fast ball heading for the goal.
    if (ball.owner === me) {
      // A keeper never holds the ball: after a short hold, distribute it. The
      // hold is short because pressers close in fast — a keeper that dawdles
      // gets tackled in their own box.
      me.holdSteps = (me.holdSteps || 0) + 1;
      if (me.holdSteps > 25) {
        me.holdSteps = 0;
        const mate = bestPassTarget(state, me);
        if (mate) {
          passTo(state, me, mate);
        } else {
          // No one open: punt it long up the pitch.
          const direction = attackDirection(me.team, state.half);
          kickBall(me, state.ball, me.x + direction * 500, state.ball.y + (me.y < PITCH.y + PITCH.height / 2 ? -160 : 160), BALL.passSpeed, 0);
          state.ball.owner = null;
        }
      }
      return { x: 0, y: 0 };
    }
    me.holdSteps = 0;
    // A loose ball rolling toward the goal is the keeper's to collect: come
    // out and trap it before it crosses the line. Only for slow balls — a
    // shot is faster than any keeper, and the parry on the line is the save
    // for that. Without this, a through ball that beats its receiver rolls
    // in untouched.
    if (!ball.owner) {
      const goalX = direction === 1 ? PITCH.x : PITCH.x + PITCH.width;
      const goalY = PITCH.y + PITCH.height / 2;
      const dGoal = Math.hypot(goalX - ball.x, goalY - ball.y);
      const speed = Math.hypot(ball.vx, ball.vy);
      const headingIn = direction === 1 ? ball.vx < -50 : ball.vx > 50;
      if (dGoal < 260 && speed < 450 && (headingIn || dGoal < 150)) {
        return steerToward(me, { x: ball.x, y: ball.y });
      }
    }
    // A carrier bearing down on the goal gets rushed: the keeper comes out to
    // cut the angle — standing between the carrier and the goal, off the line
    // — instead of waiting to be walked past. They cover the near post; a
    // placed shot across them still finds the far corner.
    const carrier = ball.owner;
    const goalX = direction === 1 ? PITCH.x : PITCH.x + PITCH.width;
    if (carrier && carrier.team !== me.team) {
      const distToGoal = Math.hypot(goalX - carrier.x, (PITCH.y + PITCH.height / 2) - carrier.y);
      const out = Math.abs(me.x - goalX);
      if (distToGoal < 200 && out < 130) {
        const centreY = PITCH.y + PITCH.height / 2;
        return steerToward(me, {
          x: goalX + (direction === 1 ? 30 : -30),
          y: centreY + (carrier.y - centreY) * 0.4,
        });
      }
    }
    const spot = keeperSpot(me, ball, direction);
    const ballSpeed = Math.hypot(ball.vx, ball.vy);
    const headingAtGoal = direction === 1 ? ball.vx < -260 : ball.vx > 260;
    const nearGoal = direction === 1
      ? ball.x < PITCH.x + 260
      : ball.x > PITCH.x + PITCH.width - 260;
    if (ball.z === 0 && ballSpeed > 300 && headingAtGoal && nearGoal) {
      return { x: 0, y: Math.sign(ball.y - me.y) * 1.4 };
    }
    return steerToward(me, spot);
  }

  // A loose ball is chased: the nearest outfield player of each team runs to
  // it, the rest hold their spots. Without this the ball can sit untouched.
  if (!ball.owner) {
    let closest = null;
    let closestDistance = Infinity;
    for (const mate of state.players) {
      if (mate.team !== me.team || mate.slot === 0) continue;
      const d = Math.hypot(mate.x - ball.x, mate.y - ball.y);
      if (d < closestDistance) {
        closestDistance = d;
        closest = mate;
      }
    }
    if (closest === me) return steerToward(me, { x: ball.x, y: ball.y });
    return steerToward(me, defendSpot(me, ball, direction));
  }

  if (hasBall) {
    if (ball.owner === me) {
      // The kick-off: pass back to a midfielder instead of dribbling into
      // the press. The taker spends this flag on their first touch.
      if (state.kickoffTaker === me) {
        state.kickoffTaker = null;
        const mate = bestBackwardTarget(state, me);
        if (mate) {
          passTo(state, me, mate);
          return { x: 0, y: 0 };
        }
      }
      // Carry the ball: dribble at the goal, pass when pressed, shoot in range.
      const goalX = direction === 1 ? PITCH.x + PITCH.width : PITCH.x;
      const goalY = PITCH.y + PITCH.height / 2;
      const distGoal = Math.hypot(goalX - me.x, goalY - me.y);
      const nearestFoe = nearestOpponent(state, me);
      const pressed = nearestFoe && Math.hypot(nearestFoe.x - me.x, nearestFoe.y - me.y) < 30;
      // Shoot only from a wing, where the ball crosses the keeper, or from
      // very close, where they have no time to reach it: a shot straight down
      // the middle is theirs to parry.
      const onWing = Math.abs(me.y - goalY) > 60;
      const close = distGoal < 180;
      if (distGoal < SHOOT.closeRange && (onWing || close) && Math.abs(me.y - goalY) < 150) {
        shootAtGoal(state, me, goalX, goalY, 0.8);
        return { x: 0, y: 0 };
      }
      if (pressed) {
        if (distGoal > 260) {
          // Sidestep the presser instead of giving the ball away: curve around
          // them toward the side with more room, still heading for the goal.
          // Changing direction costs pace — the vector comes back short, so a
          // presser that stays with the carrier can still make the tackle.
          const goalDir = { x: (goalX - me.x) / distGoal, y: (goalY - me.y) / distGoal };
          const perp = { x: -goalDir.y, y: goalDir.x };
          const towardCentre = Math.sign(PITCH.y + PITCH.height / 2 - me.y) || 1;
          const side = Math.sign(perp.y * towardCentre) || 1;
          const step = steerToward(me, {
            x: me.x + goalDir.x * 120 + perp.x * side * 90,
            y: me.y + goalDir.y * 120 + perp.y * side * 90,
          });
          return { x: step.x * 0.75, y: step.y * 0.75 };
        }
        const mate = bestPassTarget(state, me);
        if (mate) {
          passTo(state, me, mate);
          return { x: 0, y: 0 };
        }
      }
      // Dribble at the goal down the carrier's own wing, so the shot comes
      // across the keeper instead of straight at them.
      return steerToward(me, { x: goalX, y: goalY + (me.wing || 0) });
    }
    // Off the ball: make a run into space ahead of the carrier.
    const spot = attackSpot(me, ball, direction);
    spot.x += direction * 60;
    return steerToward(me, spot);
  }

  // Defending: the two closest outfield players press the carrier together, the
  // rest hold goal-side spots between the ball and their own goal. One presser
  // alone is dribbled past; two force a pass or a tackle. Pressers cut across
  // to where the carrier is going, not where they are.
  const carrier = ball.owner;
  if (carrier && me.slot !== 0) {
    const mates = state.players
      .filter((mate) => mate.team === me.team && mate.slot !== 0)
      .map((mate) => ({ mate, d: Math.hypot(mate.x - carrier.x, mate.y - carrier.y) }))
      .sort((a, b) => a.d - b.d);
    const lead = 0.45;
    const intercept = { x: carrier.x + carrier.vx * lead, y: carrier.y + carrier.vy * lead };
    if (mates.length > 0 && mates[0].mate === me) {
      me.pressing = true;
      return steerToward(me, intercept);
    }
    if (mates.length > 1 && mates[1].mate === me && mates[1].d < 260) {
      me.pressing = true;
      return steerToward(me, intercept);
    }
  }
  return steerToward(me, defendSpot(me, ball, direction));
}

/** The nearest opponent to `player`, or null when no one is near. */
function nearestOpponent(state, player) {
  let best = null;
  let bestDistance = Infinity;
  for (const other of state.players) {
    if (other.team === player.team) continue;
    const d = Math.hypot(other.x - player.x, other.y - player.y);
    if (d < bestDistance) {
      bestDistance = d;
      best = other;
    }
  }
  return best;
}

/** The teammate best placed to receive a pass back: behind, open and near. */
function bestBackwardTarget(state, passer) {
  const direction = attackDirection(passer.team, state.half);
  let best = null;
  let bestScore = -Infinity;
  for (const mate of state.players) {
    if (mate.team !== passer.team || mate === passer || mate.slot === 0) continue;
    const dx = mate.x - passer.x;
    const dy = mate.y - passer.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 40 || distance > 450) continue;
    const backward = -dx * direction;
    if (backward < 0) continue;
    const foeNear = nearestOpponent(state, mate);
    const foeDistance = foeNear ? Math.hypot(foeNear.x - mate.x, foeNear.y - mate.y) : 999;
    const score = backward * 1.0 + foeDistance * 0.8 - distance * 0.3;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/** The teammate best placed to receive a pass: ahead, open and in range. */
export function bestPassTarget(state, passer) {
  const direction = attackDirection(passer.team, state.half);
  let best = null;
  let bestScore = -Infinity;
  for (const mate of state.players) {
    if (mate.team !== passer.team || mate === passer) continue;
    const dx = mate.x - passer.x;
    const dy = mate.y - passer.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 40 || distance > 520) continue;
    const forward = dx * direction;
    const foeNear = nearestOpponent(state, mate);
    const foeDistance = foeNear ? Math.hypot(foeNear.x - mate.x, foeNear.y - mate.y) : 999;
    const score = forward * 1.2 + foeDistance * 0.8 - distance * 0.4;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/** Pass the ball to a teammate, leading them slightly in their direction. */
export function passTo(state, passer, mate) {
  const lead = 0.35;
  const tx = mate.x + mate.vx * lead;
  const ty = mate.y + mate.vy * lead;
  kickBall(passer, state.ball, tx, ty, BALL.passSpeed, 0);
  state.ball.owner = null;
  state.events.push({ type: 'pass', team: passer.team });
}

/** Shoot at the far corner of the goal, rising with the charge. A shot across
 * the keeper beats them; one at the near corner is theirs to parry. */
export function shootAtGoal(state, shooter, goalX, goalY, charge) {
  const corner = goalY + (shooter.y < goalY ? 1 : -1) * (PITCH.goalWidth / 2 - 22);
  const speed = BALL.shotSpeed * (0.55 + 0.45 * charge);
  kickBall(shooter, state.ball, goalX, corner, speed, charge);
  state.events.push({ type: 'shot', team: shooter.team, power: charge });
}

/**
 * The screenshot autopilot: steers the controlled player with the same policy
 * as the AI, so a staged scene plays a real match instead of posing one.
 */
export function autopilotMove(state, player) {
  const hasBall = state.ball.owner && state.ball.owner.team === player.team;
  const saved = state.controlled;
  state.controlled = null;
  const move = decidePlayer(state, player, hasBall, null);
  state.controlled = saved;
  return move;
}
