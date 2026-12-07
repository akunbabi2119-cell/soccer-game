// The players: their spots on the pitch, running with stamina, and the kicks
// (pass and shoot) the human player triggers. Team tactics live in ai.js.
import { BALL, FORMATION, PITCH, PLAYER, TEAM_AWAY, TEAM_HOME } from './config.js';
import { ballSpeed, kickBall } from './ball.js';

let nextId = 1;

export function makePlayer(team, index, homeX, homeY, role) {
  return {
    id: nextId,
    team,
    index,
    number: index + 1,
    role,
    x: homeX,
    y: homeY,
    /** The spot this player drifts back toward when the play is elsewhere. */
    homeX,
    homeY,
    vx: 0,
    vy: 0,
    stamina: 100,
    /** Direction the player last ran in, for drawing the facing tick. */
    facing: team.attacks,
    facingY: 0,
    /** True while this player is sprinting this step. */
    sprinting: false,
  };
}

export function makeTeams() {
  const teams = [];
  for (const team of [TEAM_HOME, TEAM_AWAY]) {
    const players = FORMATION.map((spot, index) => {
      const fromOwnGoal = team === TEAM_HOME ? spot.x : 1 - spot.x;
      const homeX = fromOwnGoal * PITCH.width;
      const homeY = spot.y * PITCH.height;
      return makePlayer(team, index, homeX, homeY, spot.role);
    });
    teams.push({ team, players });
  }
  return teams;
}

/** Move a player by a unit vector for one step, spending or regaining stamina. */
export function movePlayer(player, dx, dy, dt, sprint) {
  const wantsToSprint = sprint && player.stamina > PLAYER.sprintFloor && (dx !== 0 || dy !== 0);
  const speed = wantsToSprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
  player.sprinting = wantsToSprint;
  player.x += dx * speed * dt;
  player.y += dy * speed * dt;
  player.x = Math.min(PITCH.width - PLAYER.radius, Math.max(PLAYER.radius, player.x));
  player.y = Math.min(PITCH.height - PLAYER.radius, Math.max(PLAYER.radius, player.y));
  if (dx !== 0 || dy !== 0) {
    player.facing = dx === 0 ? player.facing : Math.sign(dx);
    player.facingY = dy;
  }
  if (wantsToSprint) player.stamina = Math.max(0, player.stamina - PLAYER.sprintDrain * dt);
  else if (dx === 0 && dy === 0) player.stamina = Math.min(100, player.stamina + PLAYER.idleRegen * dt);
  else player.stamina = Math.min(100, player.stamina + PLAYER.walkRegen * dt);
}

/** Distance between two things with x/y. */
export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** The nearest player of `team` to a point, or null when the team is empty. */
export function nearestPlayer(players, x, y) {
  let best = null;
  let bestDistance = Infinity;
  for (const player of players) {
    const d = Math.hypot(player.x - x, player.y - y);
    if (d < bestDistance) {
      bestDistance = d;
      best = player;
    }
  }
  return best;
}

/** The goal the given team attacks: its centre and the x of its line. */
export function attackGoal(team) {
  const goalX = team.attacks === 1 ? PITCH.width : 0;
  return { x: goalX, y: PITCH.height / 2 };
}

/** The goal the given team defends. */
export function defendGoal(team) {
  const goalX = team.attacks === 1 ? 0 : PITCH.width;
  return { x: goalX, y: PITCH.height / 2 };
}

/**
 * Choose the teammate a pass should go to: the one best aligned with the
 * direction the passer is facing (or moving), preferring a forward pass.
 * Returns null when the passer is alone.
 */
export function choosePassTarget(passer, teammates) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of teammates) {
    if (mate === passer) continue;
    const dx = mate.x - passer.x;
    const dy = mate.y - passer.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 30) continue;
    // Alignment with the passer's facing, plus a bonus for going forward.
    const alignment = (dx * passer.facing + dy * passer.facingY) / dist;
    const forward = (dx * passer.team.attacks) / dist;
    const score = alignment * 2 + forward - dist / 900;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/**
 * Pass to `target`, leading them slightly along their movement so the ball
 * arrives where they are running to.
 */
export function passBall(ball, passer, target) {
  const leadX = target.x + target.vx * 0.25;
  const leadY = target.y + target.vy * 0.25;
  kickBall(ball, leadX, leadY, BALL.passSpeed, 0);
  return target;
}

/** Shoot at the goal the passer's team attacks, aiming a little off-centre. */
export function shootBall(ball, shooter, aimOffset) {
  const goal = attackGoal(shooter.team);
  const aimY = goal.y + aimOffset;
  kickBall(ball, goal.x, aimY, BALL.shootSpeed, 130);
}

/** Let a player trap a loose ball that is close and slow enough. */
export function tryTrap(ball, player) {
  if (ball.owner !== null) return false;
  if (ball.sinceKick < 6) return false;
  if (ballSpeed(ball) > BALL.trapSpeed) return false;
  if (distance(ball, player) > PLAYER.trapRadius) return false;
  ball.owner = player;
  ball.vx = 0;
  ball.vy = 0;
  return true;
}

/** Keep a dribbled ball glued just ahead of its owner's run. */
export function carryBall(ball, owner, dt) {
  const ahead = 16;
  ball.x = owner.x + owner.facing * ahead;
  ball.y = owner.y + owner.facingY * ahead * 0.6;
  ball.vx = 0;
  ball.vy = 0;
  void dt;
}
