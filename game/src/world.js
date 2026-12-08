// The match itself: the state of every player and the ball, the clock, the
// score and the flow from kick-off to full time. One step advances the world by
// 1/60 s; the renderer only paints what this holds.
import {
  BALL,
  CELEBRATION_SECONDS,
  FORMATION,
  MATCH_SECONDS,
  MERCY_GOALS,
  PITCH,
  PLAYER,
  SHOOT,
  STEP,
  TEAMS,
} from './config.js';
import { bestPassTarget, decidePlayer, passTo, shootAtGoal } from './ai.js';
import { bounceBall, clampPlayer, integrate, kickBall, rollBall, trapBall } from './physics.js';

export const EVENT_GOAL = 1;
export const EVENT_FULL_TIME = 2;
export const EVENT_KICK = 4;

/** Build a fresh match: teams at kick-off, ball on the spot, clock full. */
export function createWorld(random) {
  const state = {
    players: [],
    ball: { x: 0, y: 0, vx: 0, vy: 0, z: 0, zv: 0, owner: null, lastTouch: null },
    score: [0, 0],
    clock: MATCH_SECONDS,
    half: 1,
    screen: 'title',
    controlled: null,
    charge: 0,
    celebration: 0,
    scorer: null,
    crowd: 0,
    events: [],
    random,
    lastGoalTeam: null,
    goalFlash: 0,
  };
  resetPositions(state, 0);
  return {
    state,
    reset() {
      resetPositions(state, 0);
      state.score = [0, 0];
      state.clock = MATCH_SECONDS;
      state.half = 1;
      state.screen = 'title';
      state.celebration = 0;
      state.scorer = null;
      state.crowd = 0;
      state.goalFlash = 0;
      state.events = [];
    },
    step,
  };

  /** One fixed step: move everyone, roll the ball, settle goals and the clock. */
  function step(dt, move, sprint, click, shot) {
    const events = stepWorld(state, dt, move, sprint, click, shot);
    return events;
  }
}

/** Put both teams on their kick-off spots; `kickTeam` (0 or 1) takes the ball. */
function resetPositions(state, kickTeam) {
  state.players = [];
  for (let team = 0; team < 2; team += 1) {
    const direction = team === 0 ? 1 : -1;
    for (let slot = 0; slot < FORMATION.length; slot += 1) {
      const spot = FORMATION[slot];
      const x = direction === 1
        ? PITCH.x + spot.x * PITCH.width
        : PITCH.x + (1 - spot.x) * PITCH.width;
      const y = PITCH.y + spot.y * PITCH.height;
      state.players.push({
        team,
        slot,
        role: spot.role,
        x,
        y,
        vx: 0,
        vy: 0,
        stamina: 100,
        number: slot + 1,
        skin: TEAMS[team].skin[slot],
        kickX: x,
        kickY: y,
        // The wing a carrier attacks down: each player goes down the wing on
        // their own side, so shots come across the keeper instead of straight
        // at them. Central players (the keeper, a central midfielder) go
        // straight.
        wing: spot.y < 0.5 ? -110 : spot.y > 0.5 ? 110 : 0,
      });
    }
  }
  const kickers = state.players.filter((p) => p.team === kickTeam && p.slot === 9);
  const kicker = kickers[0];
  // The other team must stay outside the centre circle at kick-off: push any
  // of its players that stand too close to the spot radially out to 140 px.
  const centreX = PITCH.x + PITCH.width / 2;
  const centreY = PITCH.y + PITCH.height / 2;
  for (const player of state.players) {
    if (player.team === kickTeam) continue;
    const dx = player.x - centreX;
    const dy = player.y - centreY;
    const d = Math.hypot(dx, dy);
    if (d < 140 && d > 0.01) {
      player.x = centreX + (dx / d) * 140;
      player.y = centreY + (dy / d) * 140;
    } else if (d <= 0.01) {
      player.x = centreX + (player.team === 0 ? -140 : 140);
      player.y = centreY;
    }
  }
  state.ball.x = PITCH.x + PITCH.width / 2;
  state.ball.y = PITCH.y + PITCH.height / 2;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.z = 0;
  state.ball.zv = 0;
  state.ball.owner = kicker;
  state.ball.lastTouch = kicker;
  // The kick-off taker passes first: a kick-off is a pass back to a
  // midfielder, not a dribble into the press. decidePlayer spends this flag
  // on the taker's first touch; stepWorld clears it if the ball is lost.
  state.kickoffTaker = kicker;
  state.kickoffStep = state.stepCount || 0;
  state.controlled = state.players.find((p) => p.team === 0 && p.slot === 9) || null;
  state.charge = 0;
  state.events = [];
}

/** The ball's owner, or null when it is loose. */
function ballOwner(state) {
  return state.ball.owner;
}

function stepWorld(state, dt, move, sprint, click, shot) {
  let out = 0;
  state.events = [];

  if (state.screen === 'celebrate') {
    state.celebration -= dt;
    state.crowd = Math.max(0, state.crowd - dt * 0.4);
    state.goalFlash = Math.max(0, state.goalFlash - dt * 2);
    if (state.celebration <= 0) {
      state.screen = 'play';
      resetPositions(state, 1 - state.lastGoalTeam);
    }
    return out;
  }
  if (state.screen !== 'play') return out;

  // The clock runs only while the ball is in play.
  state.clock -= dt;
  if (state.clock <= 0) {
    state.clock = 0;
    state.screen = 'over';
    return EVENT_FULL_TIME;
  }

  // The kick-off flag expires: after three seconds, or once someone else has
  // the ball, the taker is just another carrier.
  if (state.kickoffTaker && ((state.stepCount || 0) - (state.kickoffStep || 0) > 180
    || (state.ball.owner && state.ball.owner !== state.kickoffTaker))) {
    state.kickoffTaker = null;
  }

  const controlled = state.controlled;
  const owner = ballOwner(state);

  // The human's player: move, sprint, charge a shot, or pass on a click.
  if (controlled) {
    const length = Math.hypot(move.x, move.y);
    const nx = length > 1 ? move.x / length : move.x;
    const ny = length > 1 ? move.y / length : move.y;
    const wantsSprint = sprint && controlled.stamina > PLAYER.sprintFloor && length > 0.1;
    const speed = wantsSprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
    controlled.vx += (nx * speed - controlled.vx) * Math.min(1, (PLAYER.acceleration / speed) * dt);
    controlled.vy += (ny * speed - controlled.vy) * Math.min(1, (PLAYER.acceleration / speed) * dt);
    if (wantsSprint) controlled.stamina = Math.max(0, controlled.stamina - PLAYER.staminaDrain * dt);
    else controlled.stamina = Math.min(100, controlled.stamina + PLAYER.staminaRegen * dt);
    if (owner === controlled) {
      if (shot.charging) {
        state.charge = Math.min(1, state.charge + dt / SHOOT.chargeSeconds);
      } else if (state.charge > 0.12) {
        const direction = attackGoal(state, controlled);
        shootAtGoal(state, controlled, direction.x, direction.y, state.charge);
        state.charge = 0;
        out |= EVENT_KICK;
      } else if (state.charge > 0) {
        state.charge = 0;
      }
      if (click) {
        const mate = mateNearestClick(state, controlled, click);
        if (mate) passTo(state, controlled, mate);
        else {
          shootAtGoal(state, controlled, click.x, click.y, 0.45);
          out |= EVENT_KICK;
        }
      }
    } else if (click) {
      // Off the ball, a click passes nothing: it switches to the nearest player.
      state.controlled = nearestToBall(state, 0);
    }
  }

  // Everyone else plays the AI policy, including the away team's carrier.
  const hasBallHome = owner && owner.team === 0;
  const hasBallAway = owner && owner.team === 1;
  for (const player of state.players) {
    if (player === controlled) continue;
    const hasBall = player.team === 0 ? hasBallHome : hasBallAway;
    const aiMove = decidePlayer(state, player, hasBall, controlled);
    const length = Math.hypot(aiMove.x, aiMove.y);
    const nx = length > 1 ? aiMove.x / length : aiMove.x;
    const ny = length > 1 ? aiMove.y / length : aiMove.y;
    // A diving keeper is slower than a running player: a well-placed shot from
    // distance still beats them, while a weak one is parried or caught. A
    // keeper rushing a carrier bears down at a sprint.
    const ballSpeed = Math.hypot(state.ball.vx, state.ball.vy);
    const diving = player.slot === 0 && ballSpeed > 300;
    const owner = state.ball.owner;
    const goalX = player.team === 0 ? PITCH.x : PITCH.x + PITCH.width;
    const rushing = player.slot === 0 && owner && owner.team !== player.team
      && Math.hypot(goalX - owner.x, (PITCH.y + PITCH.height / 2) - owner.y) < 200;
    // Outfield AI runs at full pace: a presser can stay with a carrier and
    // tackle them, so a dribble to a shot is earned, not a formality.
    // Pressers sprint to cut the carrier off.
    const speed = PLAYER.walkSpeed * (rushing ? 1.15 : diving ? 0.7 : player.pressing ? 1.2 : 1.0);
    player.vx += (nx * speed - player.vx) * Math.min(1, (PLAYER.acceleration / speed) * dt);
    player.vy += (ny * speed - player.vy) * Math.min(1, (PLAYER.acceleration / speed) * dt);
  }

  // Move everyone, then let the ball be trapped, rolled and bounced.
  for (const player of state.players) {
    integrate(player, dt);
    clampPlayer(player);
  }
  state.stepCount = (state.stepCount || 0) + 1;
  if (state.ball.owner) {
    const carrier = state.ball.owner;
    state.ball.x = carrier.x + Math.cos(facingAngle(carrier)) * (PLAYER.radius + BALL.radius - 2);
    state.ball.y = carrier.y + Math.sin(facingAngle(carrier)) * (PLAYER.radius + BALL.radius - 2);
    state.ball.vx = carrier.vx;
    state.ball.vy = carrier.vy;
    // A tackle: an opponent close enough to the ball — or to the carrier
    // themselves — knocks it loose. Without this a carrier could walk the ball
    // into the net past the keeper. The radii are tight on purpose: with
    // eleven a side the pitch is crowded, and a generous tackle turns every
    // dribble into a pinball. The knock is soft, so the ball stays in play
    // instead of flying to the stands.
    for (const foe of state.players) {
      if (foe.team === carrier.team) continue;
      const dBall = Math.hypot(state.ball.x - foe.x, state.ball.y - foe.y);
      const dCarrier = Math.hypot(carrier.x - foe.x, carrier.y - foe.y);
      if (dBall < PLAYER.radius + BALL.radius + 6 || dCarrier < PLAYER.radius * 1.5) {
        state.ball.owner = null;
        state.ball.vx = (state.ball.x - foe.x) * 6;
        state.ball.vy = (state.ball.y - foe.y) * 6;
        state.ball.freeUntil = state.stepCount + 20;
        break;
      }
    }
  } else {
    integrate(state.ball, dt);
    rollBall(state.ball, dt);
    // A keeper parries a fast ball heading at their goal instead of catching
    // it: the ball bounces back into play, where a rebound can be scored.
    const speed = Math.hypot(state.ball.vx, state.ball.vy);
    let parried = false;
    if (speed > 420 && state.ball.z === 0) {
      for (const player of state.players) {
        if (player.slot !== 0) continue;
        const towardGoal = player.team === 0 ? state.ball.vx < -200 : state.ball.vx > 200;
        if (!towardGoal) continue;
        const d = Math.hypot(state.ball.x - player.x, state.ball.y - player.y);
        if (d < PLAYER.radius + BALL.radius + 8) {
          const away = player.team === 0 ? 1 : -1;
          state.ball.vx = -state.ball.vx * 0.45 + away * 80;
          state.ball.vy = state.ball.vy * 0.4 + (state.ball.y >= player.y ? 150 : -150);
          parried = true;
          break;
        }
      }
    }
    if (!parried) {
      const canTrap = (state.stepCount || 0) >= (state.ball.freeUntil || 0);
      if (canTrap) {
        for (const player of state.players) {
          if (trapBall(player, state.ball)) break;
        }
      }
    }
  }
  const goal = bounceBall(state.ball);
  if (goal) {
    const scoringTeam = goal === 'right' ? 0 : 1;
    state.score[scoringTeam] += 1;
    state.lastGoalTeam = scoringTeam;
    state.scorer = state.ball.lastTouch;
    state.screen = 'celebrate';
    state.celebration = CELEBRATION_SECONDS;
    state.crowd = 1;
    state.goalFlash = 1;
    state.ball.vx = 0;
    state.ball.vy = 0;
    out |= EVENT_GOAL;
    if (state.score[scoringTeam] >= MERCY_GOALS) {
      state.clock = Math.min(state.clock, 3);
    }
  }

  // The controlled player follows the ball: switch to the nearest teammate when
  // the other team has it, or when it is loose, so the human always steers
  // someone useful. A switch needs a clear gap, so control never flickers.
  if (state.controlled) {
    const iHaveIt = owner && owner.team === 0;
    if (!iHaveIt) {
      const next = nearestToBall(state, 0);
      if (next && next !== state.controlled) {
        const dNext = Math.hypot(next.x - state.ball.x, next.y - state.ball.y);
        const dCur = Math.hypot(state.controlled.x - state.ball.x, state.controlled.y - state.ball.y);
        if (dNext < dCur - 60) state.controlled = next;
      }
    }
  }
  return out;
}

/** Which goal the controlled player attacks, from the current half. */
function attackGoal(state, player) {
  const direction = player.team === 0 ? (state.half === 1 ? 1 : -1) : (state.half === 1 ? -1 : 1);
  return {
    x: direction === 1 ? PITCH.x + PITCH.width : PITCH.x,
    y: PITCH.y + PITCH.height / 2,
  };
}

/** The direction a player faces: their motion, or toward the ball when still. */
function facingAngle(player) {
  if (Math.hypot(player.vx, player.vy) > 20) return Math.atan2(player.vy, player.vx);
  return player.team === 0 ? 0 : Math.PI;
}

/** The teammate nearest the ball on `team`, for auto-switching control. */
function nearestToBall(state, team) {
  let best = null;
  let bestDistance = Infinity;
  for (const player of state.players) {
    if (player.team !== team || player.slot === 0) continue;
    const d = Math.hypot(player.x - state.ball.x, player.y - state.ball.y);
    if (d < bestDistance) {
      bestDistance = d;
      best = player;
    }
  }
  return best;
}

/** The teammate nearest a mouse click, for click-to-pass. */
function mateNearestClick(state, passer, click) {
  let best = null;
  let bestDistance = Infinity;
  for (const mate of state.players) {
    if (mate.team !== passer.team || mate === passer) continue;
    const d = Math.hypot(mate.x - click.x, mate.y - click.y);
    if (d < bestDistance) {
      bestDistance = d;
      best = mate;
    }
  }
  return bestDistance < 260 ? best : null;
}
