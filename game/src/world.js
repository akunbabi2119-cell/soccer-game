// The match itself: its state, the kickoff, one fixed step of play, goals,
// the clock and the full-time whistle. Rendering and input live elsewhere.
import {
  GOAL_CELEBRATION_SECONDS,
  MATCH_SECONDS,
  PITCH,
  PLAYER,
  STEP,
  TEAM_AWAY,
  TEAM_HOME,
} from './config.js';
import { makeRng } from './random.js';
import { ballSpeed, crossedGoalLine, makeBall, stepBall } from './ball.js';
import {
  attackGoal,
  carryBall,
  choosePassTarget,
  defendGoal,
  distance,
  makeTeams,
  movePlayer,
  nearestPlayer,
  passBall,
  shootBall,
  tryTrap,
} from './players.js';
import { carrierThink, keeperThink, opponentThink, teammateThink } from './ai.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_GOAL = 'goal';
export const SCREEN_FULLTIME = 'fulltime';

/** Event bits a step can report, so the loop can play sounds and banners. */
export const EVENT_GOAL_HOME = 1;
export const EVENT_GOAL_AWAY = 2;
export const EVENT_FULLTIME = 4;
export const EVENT_KICK = 8;
export const EVENT_SAVE = 16;

export function createWorld(seed) {
  const world = {
    seed,
    rng: makeRng(seed),
    screen: SCREEN_TITLE,
    teams: makeTeams(),
    ball: makeBall(),
    scoreHome: 0,
    scoreAway: 0,
    /** Seconds left on the match clock. */
    clock: MATCH_SECONDS,
    /** Seconds left of the goal celebration freeze. */
    goalTimer: 0,
    /** 'home' | 'away' | null: who scored most recently. */
    lastScorer: null,
    /** The human team's player currently under keyboard control. */
    active: null,
    /** Who kicks off next: the team that just conceded. */
    kickoffTeam: TEAM_HOME,
    /** How excited the crowd is right now (0..1), for the renderer's cheers. */
    crowdExcitement: 0,
    /** Ticks since the match started, for deterministic autopilot scenes. */
    ticks: 0,
  };
  resetPositions(world, TEAM_HOME);
  world.active = nearestPlayer(homePlayers(world), world.ball.x, world.ball.y);
  return world;
}

export function homePlayers(world) {
  return world.teams[0].players;
}

export function awayPlayers(world) {
  return world.teams[1].players;
}

export function allPlayers(world) {
  return [...homePlayers(world), ...awayPlayers(world)];
}

/** Put every player on their kickoff spot and the ball on the centre spot. */
export function resetPositions(world, kickingTeam) {
  for (const side of world.teams) {
    for (const player of side.players) {
      player.x = player.homeX;
      player.y = player.homeY;
      player.stamina = 100;
      player.vx = 0;
      player.vy = 0;
      player.facing = player.team.attacks;
      player.facingY = 0;
    }
  }
  const kickers = kickingTeam === TEAM_HOME ? homePlayers(world) : awayPlayers(world);
  const taker = kickers[4];
  world.ball.x = PITCH.width / 2;
  world.ball.y = PITCH.height / 2;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.lift = 0;
  world.ball.liftVelocity = 0;
  world.ball.sinceKick = 99;
  // The kickoff taker starts a step behind the ball and owns it.
  taker.x = PITCH.width / 2 - kickingTeam.attacks * 22;
  taker.y = PITCH.height / 2;
  world.ball.owner = taker;
  world.kickoffTeam = kickingTeam;
}

/** Start the match from the title screen. */
export function startMatch(world) {
  resetPositions(world, TEAM_HOME);
  world.scoreHome = 0;
  world.scoreAway = 0;
  world.clock = MATCH_SECONDS;
  world.goalTimer = 0;
  world.lastScorer = null;
  world.screen = SCREEN_PLAY;
}

/** A goal for `scoringTeamKey` ('home' | 'away'): update the score, freeze play. */
export function onGoal(world, scoringTeamKey) {
  if (scoringTeamKey === 'home') world.scoreHome += 1;
  else world.scoreAway += 1;
  world.lastScorer = scoringTeamKey;
  world.screen = SCREEN_GOAL;
  world.goalTimer = GOAL_CELEBRATION_SECONDS;
  world.crowdExcitement = 1;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.owner = null;
}

/** The team that conceded kicks off again; play resumes. */
export function resumeAfterGoal(world) {
  const conceding = world.lastScorer === 'home' ? TEAM_AWAY : TEAM_HOME;
  resetPositions(world, conceding);
  world.screen = SCREEN_PLAY;
  world.active = nearestPlayer(homePlayers(world), world.ball.x, world.ball.y);
}

/**
 * The keeper smothers a slow ball rolling at them, or parries a fast shot:
 * the ball is pushed away from goal and the save is reported.
 */
function keeperSave(world, keeper) {
  const ball = world.ball;
  if (ball.owner !== null) return 0;
  if (distance(ball, keeper) > PLAYER.radius + 14) return 0;
  const goal = defendGoal(keeper.team);
  const awayFromGoal = ball.x > goal.x ? 1 : -1;
  const speed = Math.max(300, ballSpeed(ball) * 0.7);
  const up = ball.y < PITCH.height / 2 ? -1 : 1;
  ball.vx = awayFromGoal * speed * 0.8;
  ball.vy = up * speed * 0.45;
  ball.liftVelocity = 60;
  ball.sinceKick = 0;
  return EVENT_SAVE;
}

/**
 * Step the match by `dt` seconds. `human` carries the human player's intent:
 * { move: {x, y}, sprint, pass, shoot, clickTarget } — or null for autopilot.
 * Returns the event bits of this step.
 */
export function stepWorld(world, dt, human) {
  world.ticks += 1;
  if (world.screen === SCREEN_GOAL) {
    world.goalTimer -= dt;
    world.crowdExcitement = Math.max(0, world.crowdExcitement - dt * 0.5);
    if (world.goalTimer <= 0) resumeAfterGoal(world);
    return 0;
  }
  if (world.screen !== SCREEN_PLAY) return 0;

  world.clock -= dt;
  world.crowdExcitement = Math.max(0, world.crowdExcitement - dt * 0.15);
  if (world.clock <= 0) {
    world.clock = 0;
    world.screen = SCREEN_FULLTIME;
    return EVENT_FULLTIME;
  }

  const ball = world.ball;
  const home = homePlayers(world);
  const away = awayPlayers(world);
  let events = 0;

  // --- The human team's active player -------------------------------------
  const active = world.active;
  if (human !== null && active !== null) {
    if (ball.owner === active) {
      movePlayer(active, human.move.x, human.move.y, dt, human.sprint);
      if (human.shoot) {
        shootBall(ball, active, (world.rng() - 0.5) * 90);
        events |= EVENT_KICK;
      } else if (human.pass) {
        const target = human.clickTarget ?? choosePassTarget(active, home);
        if (target !== null) {
          passBall(ball, active, target);
          events |= EVENT_KICK;
        }
      }
    } else if (ball.owner === null || ball.owner.team === TEAM_AWAY) {
      // No possession: chase the ball with the nearest home player instead.
      const chaser = nearestPlayer(home, ball.x, ball.y);
      if (chaser !== null) {
        const dx = ball.x - chaser.x;
        const dy = ball.y - chaser.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 6) movePlayer(chaser, dx / dist, dy / dist, dt, human.sprint && dist > 120);
        world.active = chaser;
      }
    }
  }

  // --- The rest of the home team ------------------------------------------
  for (const player of home) {
    if (player === world.active) continue;
    if (ball.owner === player) continue;
    if (player.role === 'keeper') keeperThink(player, ball, dt);
    else teammateThink(player, ball, home, dt);
  }

  // --- The away team -------------------------------------------------------
  for (const player of away) {
    if (ball.owner === player) {
      carrierThink(player, ball, away, home, dt, world.rng);
      continue;
    }
    if (player.role === 'keeper') keeperThink(player, ball, dt);
    else opponentThink(player, ball, away, dt);
  }

  // --- The ball ------------------------------------------------------------
  if (ball.owner !== null) {
    carryBall(ball, ball.owner, dt);
  } else {
    stepBall(ball, dt);
    // Any player close enough traps a loose ball.
    for (const player of allPlayers(world)) {
      if (tryTrap(ball, player)) {
        if (player.team === TEAM_HOME) world.active = player;
        break;
      }
    }
    // Keepers smother or parry balls that reach them.
    for (const side of world.teams) {
      const keeper = side.players[0];
      events |= keeperSave(world, keeper);
    }
  }

  // --- Goals ----------------------------------------------------------------
  const scored = crossedGoalLine(ball);
  if (scored !== null) {
    onGoal(world, scored);
    events |= scored === 'home' ? EVENT_GOAL_HOME : EVENT_GOAL_AWAY;
  }

  // Switch control to the home player nearest the ball when play moves on.
  if (ball.owner !== null && ball.owner.team === TEAM_HOME) world.active = ball.owner;
  else if (ball.owner === null) {
    const closest = nearestPlayer(home, ball.x, ball.y);
    if (closest !== null && distance(closest, ball) < 200) world.active = closest;
  }
  return events;
}

/** Step the world in fixed steps, so long frames cannot change the outcome. */
export function advanceWorld(world, elapsed, human) {
  let events = 0;
  let remaining = Math.min(elapsed, 0.25);
  while (remaining > 0) {
    const dt = Math.min(STEP, remaining);
    events |= stepWorld(world, dt, human);
    remaining -= dt;
  }
  return events;
}

/** Human-readable result line for the full-time screen. */
export function resultLine(world) {
  if (world.scoreHome > world.scoreAway) return 'Harimau Merah win the match!';
  if (world.scoreAway > world.scoreHome) return 'Elang Biru win the match.';
  return 'It ends all square — a draw.';
}
