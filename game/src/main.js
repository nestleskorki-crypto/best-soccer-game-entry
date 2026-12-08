// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The match moves between four screens: title, play,
// goal celebration and full time, with pause on top of play.
//
// ?seed=N fixes the match. ?shot=start|play|goal|end (with &seed=N) stages that
// scene instead of running the loop, paints it, and sets window.__shotReady and
// the status line for a screenshot.
import { MATCH_SECONDS, STEP, VIEW } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { createWorld, EVENT_FULL_TIME, EVENT_GOAL, EVENT_KICK } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, ACTION_SWITCH, createInput } from './input.js';
import { createRenderer, SCREEN_CELEBRATE, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const status = document.getElementById('status');
const audio = createAudio();
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas, createRandom(seed + 7));

function runShot(name) {
  const scene = stageShot(name, world);
  // Paint synchronously, twice, so the frame is on the canvas before any
  // screenshot tool looks at it.
  renderer.draw(world.state, scene.screen, 0);
  renderer.draw(world.state, scene.screen, 0);
  status.textContent = `shot ready: ${name}`;
  window.__shotReady = true;
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let last = performance.now();
  let accumulator = 0;

  function announce(message) {
    status.textContent = message;
  }

  function startMatch() {
    world.reset();
    world.state.screen = 'play';
    screen = SCREEN_PLAY;
    audio.unlock();
    audio.whistle(false);
    announce('Kick-off. Garuda against Komodo, two minutes.');
  }

  function endMatch() {
    screen = SCREEN_OVER;
    audio.whistle(true);
    const [home, away] = world.state.score;
    announce(home > away ? `Full time. Garuda win ${home} to ${away}.` : away > home ? `Full time. Komodo win ${away} to ${home}.` : `Full time. ${home} all, a draw.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_RESTART && (screen === SCREEN_OVER || screen === SCREEN_PLAY || screen === SCREEN_PAUSED)) {
      startMatch();
      return;
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startMatch();
      return;
    }
    if (actions & ACTION_SWITCH && screen === SCREEN_PLAY) {
      const state = world.state;
      const mates = state.players.filter((p) => p.team === 0 && p.slot !== 0);
      const index = mates.indexOf(state.controlled);
      state.controlled = mates[(index + 1) % mates.length];
      return;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      // The title screen idles over a fresh kick-off: players hold their spots.
      return;
    }
    const click = input.takeClick();
    const shot = { charging: input.charging() };
    const events = world.step(STEP, input.direction(), input.sprinting(), click, shot);
    for (const event of world.state.events) {
      if (event.type === 'shot') audio.kick(event.power);
      if (event.type === 'pass') audio.kick(0.15);
    }
    if (events & EVENT_GOAL) {
      audio.cheer();
      audio.whistle(false);
      screen = SCREEN_CELEBRATE;
    }
    if (events & EVENT_FULL_TIME) endMatch();
    if (world.state.screen === 'play' && screen === SCREEN_CELEBRATE) screen = SCREEN_PLAY;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY || screen === SCREEN_CELEBRATE) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY || screen === SCREEN_CELEBRATE)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, 0);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });
  canvas.addEventListener('mousedown', () => audio.unlock());

  announce('Liga Nusantara. Garuda against Komodo. Press Enter or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
