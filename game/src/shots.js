// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, with the
// autopilot steering the player's own player too, so the frame is what a short
// match really looks like and the same seed always gives the same frame.
import { MATCH_SECONDS, STEP } from './config.js';
import { autopilotMove } from './ai.js';
import { EVENT_FULL_TIME, EVENT_GOAL } from './world.js';
import { SCREEN_CELEBRATE, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 34;
const MATCH_LIMIT_SECONDS = MATCH_SECONDS + 30;

/** One autopilot step: steer the controlled player, let the world do the rest. */
function autopilotStep(world, dt) {
  const state = world.state;
  const move = state.controlled ? autopilotMove(state, state.controlled) : { x: 0, y: 0 };
  return world.step(dt, move, false, null, { charging: false });
}

/** Play the world forward for `seconds` of match time (celebrations included). */
function simulate(world, seconds) {
  for (let t = 0; t < seconds; t += STEP) {
    const events = autopilotStep(world, STEP);
    if (events & EVENT_FULL_TIME) break;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * - start: the title screen over a fresh kick-off.
 * - play: mid-match, about half a minute in.
 * - goal: frozen in the goal celebration after a real goal.
 * - end: the full-time screen after a whole match.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'goal' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      world.step(STEP, { x: 0, y: 0 }, false, null, { charging: false });
    }
    world.state.screen = 'title';
    return { screen: SCREEN_TITLE };
  }
  world.state.screen = 'play';
  if (name === 'play') {
    simulate(world, PLAY_SECONDS);
    if (world.state.screen === 'celebrate') {
      // A goal came during the action: let the celebration finish, then keep
      // playing a little so the frame shows open play, not the banner.
      simulate(world, 4);
    }
    return { screen: world.state.screen === 'celebrate' ? SCREEN_CELEBRATE : SCREEN_PLAY };
  }
  if (name === 'goal') {
    // Play until a goal is scored, then freeze inside the celebration.
    for (let t = 0; t < MATCH_LIMIT_SECONDS; t += STEP) {
      const events = autopilotStep(world, STEP);
      if (events & EVENT_GOAL) break;
      if (events & EVENT_FULL_TIME) break;
    }
    if (world.state.screen === 'celebrate') {
      return { screen: SCREEN_CELEBRATE };
    }
    // No goal came: stage one by hand — a shot from the edge of the box that
    // the keeper cannot reach, played forward until it crosses the line.
    world.reset();
    world.state.screen = 'play';
    const shooter = world.state.players.find((p) => p.team === 0 && p.slot === 4);
    const keeper = world.state.players.find((p) => p.team === 1 && p.slot === 0);
    keeper.y = world.state.ball.y + 220;
    shooter.x = 880;
    shooter.y = 360;
    world.state.ball.owner = shooter;
    world.state.ball.x = shooter.x + 20;
    world.state.ball.y = shooter.y;
    const goalX = 1190;
    const goalY = 346;
    world.state.ball.vx = 780;
    world.state.ball.vy = ((goalY - shooter.y) / (goalX - shooter.x)) * 780;
    world.state.ball.z = 0;
    world.state.ball.zv = 0;
    world.state.ball.owner = null;
    for (let t = 0; t < 3; t += STEP) {
      const events = world.step(STEP, { x: 0, y: 0 }, false, null, { charging: false });
      if (events & EVENT_GOAL) break;
    }
    return { screen: SCREEN_CELEBRATE };
  }
  // end: play the whole match out.
  world.state.screen = 'play';
  simulate(world, MATCH_LIMIT_SECONDS);
  if (world.state.screen !== 'over') {
    world.state.clock = 0;
    world.state.screen = 'over';
  }
  return { screen: SCREEN_OVER };
}
