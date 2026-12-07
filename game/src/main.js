// The entry point: wires the canvas, the input and the loop together, and
// drives either a live match or one frozen screenshot scene (?shot=...).
import { CANVAS, PITCH } from './config.js';
import { createWorld, advanceWorld, startMatch, SCREEN_FULLTIME, SCREEN_GOAL, SCREEN_PLAY, SCREEN_TITLE, EVENT_FULLTIME, EVENT_GOAL_AWAY, EVENT_GOAL_HOME, EVENT_KICK, EVENT_SAVE } from './world.js';
import { attachInput, KEYS, makeInput, moveVector, takePressed, wantsSprint } from './input.js';
import { drawWorld, toPitchX, toPitchY } from './render.js';
import { stageShot } from './shots.js';
import { playClick, playGoalCheer, playKick, playWhistle, unlockAudio } from './audio.js';
import { distance, nearestPlayer } from './players.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
canvas.width = CANVAS.width;
canvas.height = CANVAS.height;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') ?? '1') || 1;
const shotName = params.get('shot');
const world = createWorld(seed);
// A handle for automated play-tests (used by the maker's own harness only).
window.__harimau = world;
const input = makeInput();
attachInput(input, canvas);

let lastTime = performance.now() / 1000;
let started = false;

function announce(text) {
  if (status !== null) status.textContent = text;
}

/** The teammate under the mouse cursor, if the click lands on one. */
function teammateAt(click) {
  if (click === null) return null;
  const pitchX = toPitchX(click.x);
  const pitchY = toPitchY(click.y);
  if (pitchX < 0 || pitchX > PITCH.width || pitchY < 0 || pitchY > PITCH.height) return null;
  const home = world.teams[0].players;
  const clicked = nearestPlayer(home, pitchX, pitchY);
  if (clicked !== null && distance(clicked, { x: pitchX, y: pitchY }) < 26) return clicked;
  return null;
}

/**
 * Build this frame's human intent from the keys and the mouse. Pass and shoot
 * fire once per press, from the edge-triggered pressed set, not once per frame
 * the key is held — so a quick tap between frames still counts.
 */
function readHumanIntent() {
  const intent = {
    move: moveVector(input),
    sprint: wantsSprint(input),
    pass: takePressed(input, KEYS.passOrShoot),
    shoot: takePressed(input, KEYS.shoot),
    clickTarget: null,
  };
  if (input.click !== null) {
    intent.clickTarget = teammateAt(input.click);
    // Clicking a teammate passes to them; clicking open grass shoots at goal
    // when the carrier is in range, otherwise it is just a look.
    if (intent.clickTarget !== null) intent.pass = true;
    input.click = null;
  }
  return intent;
}

function handleSounds(events) {
  if (events & EVENT_KICK) playKick();
  if (events & EVENT_SAVE) playClick();
  if (events & EVENT_GOAL_HOME || events & EVENT_GOAL_AWAY) playGoalCheer();
  if (events & EVENT_FULLTIME) playWhistle(3);
}

function frame(nowSeconds) {
  const elapsed = nowSeconds - lastTime;
  lastTime = nowSeconds;
  // Consume the start key first: a press during play is discarded here, so a
  // stale Enter can never restart the match by itself at full time.
  const startPressed = takePressed(input, KEYS.start);
  const intent = readHumanIntent();

  if (world.screen === SCREEN_TITLE && (startPressed || input.mouseDown)) {
    unlockAudio();
    playWhistle(1);
    startMatch(world);
    announce('Kick off! Harimau Merah against Elang Biru.');
  } else if (world.screen === SCREEN_FULLTIME && (startPressed || input.mouseDown)) {
    unlockAudio();
    playClick();
    startMatch(world);
    announce('Kick off! A new match begins.');
  }

  const events = advanceWorld(world, elapsed, intent);
  handleSounds(events);
  if (events & EVENT_GOAL_HOME) announce(`Goal for Harimau Merah! ${world.scoreHome} — ${world.scoreAway}.`);
  if (events & EVENT_GOAL_AWAY) announce(`Goal for Elang Biru. ${world.scoreHome} — ${world.scoreAway}.`);
  if (events & EVENT_FULLTIME) announce(`Full time: Harimau Merah ${world.scoreHome}, Elang Biru ${world.scoreAway}.`);

  drawWorld(ctx, world, nowSeconds);
  requestAnimationFrame((t) => frame(t / 1000));
}

// Screenshot mode: stage one frozen scene and draw it once, so a headless
// browser's screenshot is the same frame every time.
if (shotName !== null) {
  const staged = stageShot(shotName, world);
  void staged;
  drawWorld(ctx, world, 1.5);
  announce(`Screenshot scene: ${shotName}.`);
} else {
  drawWorld(ctx, world, 0);
  requestAnimationFrame((t) => {
    lastTime = t / 1000;
    frame(t / 1000);
  });
}
