// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered by
// a simple autopilot that plays the home team, so every frame is what a real
// match looks like and the same seed always gives the same frame.
import { PITCH, STEP } from './config.js';
import { EVENT_FULLTIME, EVENT_GOAL_AWAY, EVENT_GOAL_HOME, SCREEN_FULLTIME, SCREEN_GOAL, SCREEN_PLAY, SCREEN_TITLE, advanceWorld, startMatch } from './world.js';
import { distance, nearestPlayer } from './players.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 24;
const GOAL_SETUP_SECONDS = 14;
const END_LIMIT_SECONDS = 600;

/**
 * The autopilot's intent for one step: chase the ball when the away team has
 * it, dribble up the pitch and shoot when close when the home team has it,
 * pass when an opponent crowds the carrier.
 */
function autopilotIntent(world) {
  const ball = world.ball;
  const home = world.teams[0].players;
  const active = world.active;
  const intent = { move: { x: 0, y: 0 }, sprint: false, pass: false, shoot: false, clickTarget: null };
  if (active === null) return intent;
  if (ball.owner === active) {
    const goalX = PITCH.width;
    const goalY = PITCH.height / 2;
    const goalDistance = Math.hypot(goalX - active.x, goalY - active.y);
    const nearestFoe = nearestPlayer(world.teams[1].players, active.x, active.y);
    if (goalDistance < 240) {
      intent.shoot = true;
      return intent;
    }
    if (nearestFoe !== null && distance(nearestFoe, active) < 48) {
      intent.pass = true;
      return intent;
    }
    const dx = goalX - active.x;
    const dy = goalY - active.y;
    const length = Math.hypot(dx, dy) || 1;
    intent.move = { x: dx / length, y: dy / length };
    intent.sprint = goalDistance > 300;
    return intent;
  }
  // No possession: run the nearest home player at the ball.
  const chaser = nearestPlayer(home, ball.x, ball.y);
  if (chaser !== null) {
    const dx = ball.x - chaser.x;
    const dy = ball.y - chaser.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 8) {
      intent.move = { x: dx / dist, y: dy / dist };
      intent.sprint = dist > 200;
    }
  }
  return intent;
}

/** Step the world for `seconds` of play with the autopilot in charge. */
function playForward(world, seconds) {
  let events = 0;
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    events |= advanceWorld(world, STEP, autopilotIntent(world));
    if (events & EVENT_FULLTIME) break;
  }
  return events;
}

/**
 * Set `world` to the named scene (start, play, goal or end; any other name is
 * start) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  if (name === 'play') {
    startMatch(world);
    playForward(world, PLAY_SECONDS);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'goal') {
    startMatch(world);
    playForward(world, GOAL_SETUP_SECONDS);
    // If the setup already produced a Harimau goal, keep that celebration.
    if (world.screen === SCREEN_GOAL && world.lastScorer === 'home') return { screen: SCREEN_GOAL };
    // Otherwise wait out any celebration, then line up real shots at the
    // corner farthest from the keeper: from close range at full power the
    // keeper cannot cover it, so one of the attempts finds the net.
    for (let i = 0; i < 200 && world.screen !== SCREEN_PLAY; i += 1) {
      advanceWorld(world, STEP, autopilotIntent(world));
    }
    const top = (PITCH.height - PITCH.goalMouth) / 2;
    const bottom = (PITCH.height + PITCH.goalMouth) / 2;
    const keeper = world.teams[1].players[0];
    const farCorner = keeper.y > PITCH.height / 2 ? top + 12 : bottom - 12;
    const nearCorner = keeper.y > PITCH.height / 2 ? bottom - 12 : top + 12;
    const attempts = [
      { x: PITCH.width - 100, y: farCorner },
      { x: PITCH.width - 140, y: farCorner },
      { x: PITCH.width - 100, y: nearCorner },
      { x: PITCH.width - 140, y: nearCorner },
    ];
    for (const attempt of attempts) {
      const ball = world.ball;
      ball.owner = null;
      ball.x = attempt.x;
      ball.y = attempt.y;
      ball.vx = 700;
      ball.vy = 0;
      ball.lift = 0;
      ball.liftVelocity = 120;
      ball.sinceKick = 99;
      let events = 0;
      for (let i = 0; i < 120 && !(events & EVENT_GOAL_HOME); i += 1) {
        events |= advanceWorld(world, STEP, autopilotIntent(world));
      }
      if (events & EVENT_GOAL_HOME) return { screen: SCREEN_GOAL };
      if (world.screen === SCREEN_GOAL && world.lastScorer === 'home') return { screen: SCREEN_GOAL };
      // A saved shot leaves the ball loose; reset for the next attempt.
      world.ball.owner = null;
      for (let i = 0; i < 200 && world.screen !== SCREEN_PLAY; i += 1) {
        advanceWorld(world, STEP, autopilotIntent(world));
      }
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    startMatch(world);
    playForward(world, END_LIMIT_SECONDS);
    return { screen: world.screen === SCREEN_FULLTIME ? SCREEN_FULLTIME : SCREEN_PLAY };
  }
  // start: the title screen over a fresh pitch, a few seconds in.
  playForward(world, START_SECONDS);
  return { screen: SCREEN_TITLE };
}
