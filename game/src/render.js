// Everything the eye sees: the stands and their crowd, the marked pitch, the
// goals, the players and the ball, the scoreboard and clock, and the title,
// goal and full-time screens. It paints only what the world holds, and it never
// changes the world.
import { BALL, COLOURS, PITCH, PLAYER, TEAMS, VIEW } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_CELEBRATE = 'celebrate';
export const SCREEN_OVER = 'over';
export const SCREEN_PAUSED = 'paused';

/** The crowd: one dot per seat in the stands, each with its own bounce phase. */
function buildCrowd(random) {
  const seats = [];
  const rows = 5;
  for (let row = 0; row < rows; row += 1) {
    for (let x = 12; x < VIEW.width - 12; x += 14) {
      if (x > PITCH.x - 26 && x < PITCH.x + PITCH.width + 26 && row < 2) continue;
      seats.push({ x, y: 636 + row * 11, phase: random() * Math.PI * 2, colour: pickCrowdColour(random) });
    }
  }
  for (let row = 0; row < 8; row += 1) {
    for (let y = 108; y < 600; y += 13) {
      seats.push({ x: 22 + row * 8, y, phase: random() * Math.PI * 2, colour: pickCrowdColour(random) });
      seats.push({ x: VIEW.width - 22 - row * 8, y, phase: random() * Math.PI * 2, colour: pickCrowdColour(random) });
    }
  }
  return seats;
}

function pickCrowdColour(random) {
  const r = random();
  if (r < 0.4) return COLOURS.crowdA;
  if (r < 0.6) return COLOURS.crowdB;
  if (r < 0.8) return COLOURS.crowdC;
  return COLOURS.crowdD;
}

export function createRenderer(canvas, random) {
  const ctx = canvas.getContext('2d');
  const crowd = buildCrowd(random);
  let time = 0;

  function draw(state, screen, best) {
    time += 1 / 60;
    ctx.save();
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    drawBackground();
    drawPitch();
    drawGoals();
    drawPlayers(state, screen);
    drawBall(state);
    drawScoreboard(state);
    drawHelp(state, screen);
    if (screen === SCREEN_TITLE) drawTitle(state);
    if (screen === SCREEN_CELEBRATE) drawGoalBanner(state);
    if (screen === SCREEN_OVER) drawFullTime(state);
    if (screen === SCREEN_PAUSED) drawPaused();
    ctx.restore();
  }

  function drawBackground() {
    ctx.fillStyle = COLOURS.stand;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = COLOURS.standRoof;
    ctx.fillRect(0, 0, VIEW.width, 84);
    // The crowd, bouncing harder the more excited it is.
    for (const seat of crowd) {
      const bounce = Math.abs(Math.sin(time * 6 + seat.phase)) * (2 + 7 * crowdExcitement);
      ctx.fillStyle = seat.colour;
      ctx.beginPath();
      ctx.arc(seat.x, seat.y - bounce, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  let crowdExcitement = 0;

  function drawPitch() {
    // Mowing stripes.
    const stripes = 10;
    for (let i = 0; i < stripes; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? COLOURS.grassA : COLOURS.grassB;
      ctx.fillRect(PITCH.x + (i * PITCH.width) / stripes, PITCH.y, PITCH.width / stripes + 1, PITCH.height);
    }
    ctx.strokeStyle = COLOURS.line;
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(PITCH.x + PITCH.width / 2, PITCH.y);
    ctx.lineTo(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = COLOURS.line;
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes, six-yard boxes, spots and corner arcs, both ends.
    for (const side of [0, 1]) {
      const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(Math.min(x0, x0 + dir * 150), PITCH.y + 92, 150, PITCH.height - 184);
      ctx.strokeRect(Math.min(x0, x0 + dir * 62), PITCH.y + 172, 62, PITCH.height - 344);
      ctx.beginPath();
      ctx.arc(x0 + dir * 104, PITCH.y + PITCH.height / 2, 4, 0, Math.PI * 2);
      ctx.fill();
      // The D: an arc around the penalty spot, outside the box edge.
      const arcHalf = Math.acos(46 / 60);
      ctx.beginPath();
      ctx.arc(
        x0 + dir * 104,
        PITCH.y + PITCH.height / 2,
        60,
        side === 0 ? -arcHalf : Math.PI - arcHalf,
        side === 0 ? arcHalf : Math.PI + arcHalf,
      );
      ctx.stroke();
    }
    // Corner arcs.
    for (const [cx, cy, start] of [
      [PITCH.x, PITCH.y, 0],
      [PITCH.x + PITCH.width, PITCH.y, Math.PI / 2],
      [PITCH.x + PITCH.width, PITCH.y + PITCH.height, Math.PI],
      [PITCH.x, PITCH.y + PITCH.height, Math.PI * 1.5],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 16, start, start + Math.PI / 2);
      ctx.stroke();
    }
  }

  function drawGoals() {
    const goalTop = PITCH.y + (PITCH.height - PITCH.goalWidth) / 2;
    for (const side of [0, 1]) {
      const x = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
      const dir = side === 0 ? -1 : 1;
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(Math.min(x, x + dir * PITCH.goalDepth), goalTop, PITCH.goalDepth, PITCH.goalWidth);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.strokeRect(Math.min(x, x + dir * PITCH.goalDepth), goalTop, PITCH.goalDepth, PITCH.goalWidth);
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      for (let i = 1; i < 4; i += 1) {
        ctx.beginPath();
        ctx.moveTo(Math.min(x, x + dir * PITCH.goalDepth) + (i * PITCH.goalDepth) / 4, goalTop);
        ctx.lineTo(Math.min(x, x + dir * PITCH.goalDepth) + (i * PITCH.goalDepth) / 4, goalTop + PITCH.goalWidth);
        ctx.stroke();
      }
      for (let i = 1; i < 6; i += 1) {
        ctx.beginPath();
        ctx.moveTo(Math.min(x, x + dir * PITCH.goalDepth), goalTop + (i * PITCH.goalWidth) / 6);
        ctx.lineTo(Math.min(x, x + dir * PITCH.goalDepth) + PITCH.goalDepth, goalTop + (i * PITCH.goalWidth) / 6);
        ctx.stroke();
      }
    }
  }

  function drawPlayers(state, screen) {
    crowdExcitement = state.crowd;
    const sorted = [...state.players].sort((a, b) => a.y - b.y);
    for (const player of sorted) {
      drawPlayer(state, player, screen);
    }
  }

  function drawPlayer(state, player, screen) {
    const team = TEAMS[player.team];
    const isKeeper = player.slot === 0;
    const shirt = isKeeper ? (player.team === 0 ? '#2fae5f' : '#ff7a1a') : team.shirt;
    const controlled = state.controlled === player && screen === SCREEN_PLAY;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(player.x, player.y + PLAYER.radius * 0.8, PLAYER.radius * 0.9, PLAYER.radius * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();
    // Control ring and arrow.
    if (controlled) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(player.x, player.y, PLAYER.radius + 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = COLOURS.accent;
      ctx.beginPath();
      ctx.moveTo(player.x, player.y - PLAYER.radius - 18);
      ctx.lineTo(player.x - 7, player.y - PLAYER.radius - 8);
      ctx.lineTo(player.x + 7, player.y - PLAYER.radius - 8);
      ctx.closePath();
      ctx.fill();
    }
    // Body: shirt with number, head, shorts.
    ctx.fillStyle = team.shorts;
    ctx.beginPath();
    ctx.arc(player.x, player.y + 6, PLAYER.radius * 0.72, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = shirt;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = player.skin;
    ctx.beginPath();
    ctx.arc(player.x, player.y - 4, PLAYER.radius * 0.52, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(player.number), player.x, player.y + 2);
    // Stamina bar over the controlled player.
    if (controlled) {
      const w = 44;
      const x = player.x - w / 2;
      const y = player.y - PLAYER.radius - 30;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(x - 1, y - 1, w + 2, 7);
      ctx.fillStyle = player.stamina > 30 ? '#7ed957' : '#ff5a4e';
      ctx.fillRect(x, y, w * (player.stamina / 100), 5);
      // Shot power bar while charging.
      if (state.charge > 0) {
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(x - 1, y - 10, w + 2, 7);
        ctx.fillStyle = COLOURS.accent;
        ctx.fillRect(x, y - 9, w * state.charge, 5);
      }
    }
  }

  function drawBall(state) {
    const ball = state.ball;
    // Ground shadow, shrinking as the ball rises.
    const shadowScale = Math.max(0.35, 1 - ball.z / 120);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + BALL.radius * 0.7, BALL.radius * shadowScale, BALL.radius * 0.4 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    const lift = ball.z;
    const scale = 1 + ball.z / 160;
    const bx = ball.x;
    const by = ball.y - lift;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#22252c';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(bx, by, BALL.radius * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Pentagon spots, so the ball reads at speed.
    ctx.fillStyle = '#22252c';
    ctx.beginPath();
    ctx.arc(bx, by, BALL.radius * 0.32 * scale, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2 + time * 2;
      ctx.beginPath();
      ctx.arc(bx + Math.cos(a) * BALL.radius * 0.68 * scale, by + Math.sin(a) * BALL.radius * 0.68 * scale, BALL.radius * 0.16 * scale, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawScoreboard(state) {
    const cx = VIEW.width / 2;
    const minutes = Math.floor(state.clock / 60);
    const seconds = Math.floor(state.clock % 60);
    const clock = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    ctx.fillStyle = COLOURS.hud;
    roundRect(cx - 260, 14, 520, 56, 10);
    ctx.fill();
    ctx.fillStyle = COLOURS.hudText;
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${TEAMS[0].short}  ${state.score[0]}  :  ${state.score[1]}  ${TEAMS[1].short}`, cx, 34);
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillStyle = COLOURS.accent;
    ctx.fillText(clock, cx, 58);
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(244,247,242,0.75)';
    ctx.textAlign = 'left';
    ctx.fillText('LIGA NUSANTARA', 24, 34);
    ctx.textAlign = 'right';
    ctx.fillText(state.screen === SCREEN_PLAY ? '● LIVE' : state.screen === SCREEN_OVER ? 'FULL TIME' : 'Garuda vs Komodo', VIEW.width - 24, 34);
  }

  function drawHelp(state, screen) {
    ctx.fillStyle = 'rgba(244,247,242,0.8)';
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const text = screen === SCREEN_PLAY
      ? 'WASD / arrows move  •  Space tap = pass, hold = shoot  •  Shift sprint  •  Click = pass to that spot  •  Tab switch player  •  P pause'
      : 'WASD / arrows move  •  Space tap = pass, hold = shoot  •  Shift sprint  •  Click = pass to that spot';
    ctx.fillText(text, VIEW.width / 2, 688);
  }

  function drawTitle(state) {
    ctx.fillStyle = 'rgba(10,14,20,0.62)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText('LIGA NUSANTARA', VIEW.width / 2, 240);
    ctx.fillStyle = COLOURS.accent;
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText('GARUDA  vs  KOMODO', VIEW.width / 2, 296);
    ctx.fillStyle = 'rgba(244,247,242,0.9)';
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('Two minutes. Eleven a side. First to four ends it early.', VIEW.width / 2, 340);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('Press Enter or click to kick off', VIEW.width / 2, 420);
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(244,247,242,0.75)';
    ctx.fillText('Move with WASD or arrows  •  Space passes, hold Space to charge a shot  •  Shift sprints  •  Click passes toward the click', VIEW.width / 2, 462);
  }

  function drawGoalBanner(state) {
    const scorer = state.scorer;
    const team = scorer ? TEAMS[scorer.team] : TEAMS[0];
    ctx.fillStyle = 'rgba(10,14,20,0.35)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = COLOURS.accent;
    ctx.font = 'bold 84px system-ui, sans-serif';
    ctx.fillText('GOOOL!', VIEW.width / 2, 330);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.fillText(`${team.name}  ${state.score[0]} — ${state.score[1]}`, VIEW.width / 2, 384);
    if (scorer) {
      ctx.font = '18px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(244,247,242,0.9)';
      ctx.fillText(`No. ${scorer.number} finds the corner — the crowd is on its feet`, VIEW.width / 2, 420);
    }
  }

  function drawFullTime(state) {
    ctx.fillStyle = 'rgba(10,14,20,0.68)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.fillText('FULL TIME', VIEW.width / 2, 250);
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillStyle = COLOURS.accent;
    ctx.fillText(`${TEAMS[0].name}  ${state.score[0]} — ${state.score[1]}  ${TEAMS[1].name}`, VIEW.width / 2, 322);
    const result = state.score[0] > state.score[1]
      ? 'Garuda take the derby!'
      : state.score[1] > state.score[0]
        ? 'Komodo take the derby!'
        : 'Honours even — a derby draw.';
    ctx.fillStyle = 'rgba(244,247,242,0.95)';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText(result, VIEW.width / 2, 372);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('Press R to play again', VIEW.width / 2, 440);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(10,14,20,0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('Press P to resume', VIEW.width / 2, VIEW.height / 2 + 40);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  return { draw };
}
