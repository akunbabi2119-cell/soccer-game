// Everything drawn on the canvas: the pitch and its markings, the crowd, the
// players and the ball, the scoreboard and clock, and the title, goal and
// full-time screens. Nothing here changes the match state.
import { CANVAS, CROWD_COLOURS, MATCH_SECONDS, PITCH } from './config.js';
import { SCREEN_FULLTIME, SCREEN_GOAL, SCREEN_TITLE, resultLine } from './world.js';
import { attackGoal, defendGoal } from './players.js';
import { makeRng } from './random.js';

export const SCREEN_TITLE_ID = SCREEN_TITLE;
export const SCREEN_PLAY_ID = 'play';
export const SCREEN_OVER_ID = SCREEN_FULLTIME;

/** Pitch coordinates of a canvas point (the pitch sits inside the crowd). */
export function toPitchX(canvasX) {
  return canvasX - PITCH.crowd;
}

export function toPitchY(canvasY) {
  return canvasY - PITCH.hudHeight;
}

/** Format seconds left as M:SS. */
export function clockText(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function drawPitch(ctx, time) {
  const ox = PITCH.crowd;
  const oy = PITCH.hudHeight;
  // Mowing stripes.
  const stripeCount = 12;
  for (let i = 0; i < stripeCount; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#3f9e4d' : '#379144';
    ctx.fillRect(ox + (i * PITCH.width) / stripeCount, oy, PITCH.width / stripeCount, PITCH.height);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.strokeRect(ox, oy, PITCH.width, PITCH.height);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(ox + PITCH.width / 2, oy);
  ctx.lineTo(ox + PITCH.width / 2, oy + PITCH.height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(ox + PITCH.width / 2, oy + PITCH.height / 2, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ox + PITCH.width / 2, oy + PITCH.height / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const x = side === 0 ? ox : ox + PITCH.width;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(x + (dir === 1 ? 0 : -150), oy + 110, 150, PITCH.height - 220);
    ctx.strokeRect(x + (dir === 1 ? 0 : -62), oy + 200, 62, PITCH.height - 400);
    // Penalty spot.
    ctx.beginPath();
    ctx.arc(x + dir * 108, oy + PITCH.height / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    const cornerY = side === 0 ? oy : oy + PITCH.height;
    ctx.beginPath();
    ctx.arc(x, cornerY, 14, side === 0 ? 0 : Math.PI, side === 0 ? Math.PI / 2 : Math.PI * 1.5);
    ctx.stroke();
  }
  void time;
}

function drawGoals(ctx) {
  const ox = PITCH.crowd;
  const oy = PITCH.hudHeight;
  const top = oy + (PITCH.height - PITCH.goalMouth) / 2;
  for (const side of [0, 1]) {
    const outerX = side === 0 ? ox - PITCH.goalDepth : ox + PITCH.width;
    const innerX = side === 0 ? ox : ox + PITCH.width;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(Math.min(outerX, innerX), top, PITCH.goalDepth, PITCH.goalMouth);
    // Net mesh.
    ctx.strokeStyle = 'rgba(40,60,40,0.55)';
    ctx.lineWidth = 1;
    for (let y = top + 10; y < top + PITCH.goalMouth; y += 12) {
      ctx.beginPath();
      ctx.moveTo(Math.min(outerX, innerX), y);
      ctx.lineTo(Math.max(outerX, innerX), y);
      ctx.stroke();
    }
    for (let x = Math.min(outerX, innerX) + 6; x < Math.max(outerX, innerX); x += 8) {
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x, top + PITCH.goalMouth);
      ctx.stroke();
    }
    // Posts.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(innerX - 3, top - 4, 6, 8);
    ctx.fillRect(innerX - 3, top + PITCH.goalMouth - 4, 6, 8);
  }
}

function drawCrowd(ctx, world, time) {
  const rng = makeRng(20261207);
  const excitement = world.crowdExcitement;
  const jump = (x, y, phase) => {
    const bounce = excitement > 0.25 ? Math.abs(Math.sin(time * 9 + phase)) * 10 * excitement : 0;
    return y - bounce;
  };
  ctx.fillStyle = '#24401f';
  ctx.fillRect(0, 0, CANVAS.width, PITCH.hudHeight);
  ctx.fillRect(0, PITCH.hudHeight + PITCH.height, CANVAS.width, PITCH.crowd);
  const dot = (x, y, colour, phase) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(x, jump(x, y, phase), 4, 0, Math.PI * 2);
    ctx.fill();
  };
  let i = 0;
  for (let x = 14; x < CANVAS.width - 8; x += 16) {
    dot(x, PITCH.crowd / 2 + 6, CROWD_COLOURS[Math.floor(rng() * CROWD_COLOURS.length)], i);
    dot(x, PITCH.hudHeight + PITCH.height + PITCH.crowd / 2 + 2, CROWD_COLOURS[Math.floor(rng() * CROWD_COLOURS.length)], i + 3);
    i += 1;
  }
  for (let y = PITCH.hudHeight + 14; y < PITCH.hudHeight + PITCH.height - 8; y += 16) {
    dot(13, y, CROWD_COLOURS[Math.floor(rng() * CROWD_COLOURS.length)], i);
    dot(CANVAS.width - 13, y, CROWD_COLOURS[Math.floor(rng() * CROWD_COLOURS.length)], i + 5);
    i += 1;
  }
}

function drawPlayer(ctx, player, isActive, time) {
  const ox = PITCH.crowd;
  const oy = PITCH.hudHeight;
  const x = ox + player.x;
  const y = oy + player.y;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(x, y + 11, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Active-player ring, pulsing gently.
  if (isActive) {
    ctx.strokeStyle = `rgba(255,255,255,${0.65 + 0.35 * Math.sin(time * 5)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, 19, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Shirt.
  ctx.fillStyle = player.team.kit;
  ctx.beginPath();
  ctx.arc(x, y, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = player.team.kitTrim;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Shorts hint: a darker lower half.
  ctx.fillStyle = player.team.shorts;
  ctx.beginPath();
  ctx.arc(x, y, 13, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.fill();
  // Facing tick.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + player.facing * 10, y + player.facingY * 8);
  ctx.stroke();
  // Shirt number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), x, y + 0.5);
  // Sprint puff when running hard.
  if (player.sprinting) {
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.arc(x - player.facing * 14, y + 6, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBall(ctx, ball) {
  const ox = PITCH.crowd;
  const oy = PITCH.hudHeight;
  const x = ox + ball.x;
  const y = oy + ball.y - ball.lift;
  const radius = 8 + ball.lift * 0.03;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(ox + ball.x, oy + ball.y + 8, 9, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Pentagon dots so the ball still reads at speed.
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(x, y, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x - 4.5, y - 3, 1.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + 4.5, y + 3, 1.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawScoreboard(ctx, world) {
  const cx = CANVAS.width / 2;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  const boardW = 560;
  const boardH = 48;
  const boardX = cx - boardW / 2;
  const boardY = 8;
  ctx.beginPath();
  ctx.roundRect(boardX, boardY, boardW, boardH, 10);
  ctx.fill();
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillStyle = '#ff6b5e';
  ctx.textAlign = 'right';
  ctx.fillText('HARIMAU MERAH', boardX + 205, boardY + boardH / 2);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`${world.scoreHome} - ${world.scoreAway}`, cx, boardY + boardH / 2 + 1);
  ctx.fillStyle = '#7fb7ff';
  ctx.textAlign = 'left';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText('ELANG BIRU', boardX + boardW - 205, boardY + boardH / 2);
  // The clock, on the right of the board.
  ctx.fillStyle = '#ffe9a8';
  ctx.textAlign = 'right';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(clockText(world.clock), CANVAS.width - 24, boardY + boardH / 2);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#cfe3c8';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(`Match ${MATCH_SECONDS / 60} min`, 24, boardY + boardH / 2);
}

function drawStamina(ctx, world) {
  const active = world.active;
  if (active === null || world.screen !== 'play') return;
  const x = 24;
  const y = CANVAS.height - 22;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.roundRect(x - 8, y - 16, 250, 30, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`STAMINA  #${active.number}`, x, y);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(x + 96, y - 6, 130, 12);
  ctx.fillStyle = active.stamina > 30 ? '#7ed957' : '#ff9f43';
  ctx.fillRect(x + 96, y - 6, 130 * (active.stamina / 100), 12);
  ctx.fillStyle = '#cfe3c8';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('WASD move · Space pass / shoot · Shift sprint · Click a teammate to pass', x + 250, y);
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(10,30,12,0.72)';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText('HARIMAU vs ELANG', CANVAS.width / 2, 190);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('A five-a-side football match — three minutes, winner takes the day', CANVAS.width / 2, 245);
  ctx.fillStyle = '#e8f2e4';
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('WASD / arrow keys — move    ·    Space — pass, or shoot near goal', CANVAS.width / 2, 320);
  ctx.fillText('Shift — sprint (uses stamina)    ·    Click a teammate — pass to them', CANVAS.width / 2, 350);
  ctx.fillText('First to the most goals when the whistle blows wins.', CANVAS.width / 2, 380);
  ctx.fillStyle = '#7ed957';
  ctx.beginPath();
  ctx.roundRect(CANVAS.width / 2 - 150, 420, 300, 56, 12);
  ctx.fill();
  ctx.fillStyle = '#0c2b10';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('KICK OFF  —  press Enter', CANVAS.width / 2, 449);
  void world;
}

function drawGoalBanner(ctx, world) {
  ctx.fillStyle = 'rgba(10,30,12,0.45)';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const scorer = world.lastScorer === 'home' ? 'HARIMAU MERAH' : 'ELANG BIRU';
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 72px system-ui, sans-serif';
  ctx.fillText('GOAL!', CANVAS.width / 2, 280);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.fillText(`${scorer} score — ${world.scoreHome} : ${world.scoreAway}`, CANVAS.width / 2, 350);
  ctx.fillStyle = '#e8f2e4';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText('The crowd goes wild — kickoff again in a moment', CANVAS.width / 2, 392);
}

function drawFullTime(ctx, world) {
  ctx.fillStyle = 'rgba(10,30,12,0.78)';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText('FULL TIME', CANVAS.width / 2, 210);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(`Harimau Merah ${world.scoreHome} — ${world.scoreAway} Elang Biru`, CANVAS.width / 2, 285);
  ctx.fillStyle = '#e8f2e4';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(resultLine(world), CANVAS.width / 2, 335);
  ctx.fillStyle = '#7ed957';
  ctx.beginPath();
  ctx.roundRect(CANVAS.width / 2 - 150, 380, 300, 56, 12);
  ctx.fill();
  ctx.fillStyle = '#0c2b10';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('PLAY AGAIN — press Enter', CANVAS.width / 2, 409);
}

/** Draw one frame of the match. `time` is seconds since the page loaded. */
export function drawWorld(ctx, world, time) {
  ctx.clearRect(0, 0, CANVAS.width, CANVAS.height);
  ctx.fillStyle = '#24401f';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  drawCrowd(ctx, world, time);
  drawPitch(ctx, time);
  drawGoals(ctx);
  for (const side of world.teams) {
    for (const player of side.players) {
      drawPlayer(ctx, player, player === world.active && world.screen === 'play', time);
    }
  }
  drawBall(ctx, world.ball);
  drawScoreboard(ctx, world);
  if (world.screen === 'play') drawStamina(ctx, world);
  if (world.screen === SCREEN_TITLE) drawTitle(ctx, world);
  else if (world.screen === SCREEN_GOAL) drawGoalBanner(ctx, world);
  else if (world.screen === SCREEN_FULLTIME) drawFullTime(ctx, world);
  void attackGoal;
  void defendGoal;
}
