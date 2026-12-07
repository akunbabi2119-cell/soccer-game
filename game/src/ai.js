// The computer-controlled players: teammates finding space, opponents pressing
// the ball carrier, the keeper guarding the line, and the away team's attacks.
// The human player's team (Harimau Merah) is steered by input.js instead.
import { PITCH, PLAYER } from './config.js';
import { attackGoal, defendGoal, distance, movePlayer, nearestPlayer, passBall, shootBall } from './players.js';

/** Clamp a value into [min, max]. */
function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/**
 * Where a player without the ball should stand: their home spot, shifted a
 * third of the way toward the ball, so the team shape follows the play.
 */
export function supportSpot(player, ball) {
  const shift = 0.35;
  return {
    x: player.homeX + (ball.x - player.homeX) * shift,
    y: player.homeY + (ball.y - player.homeY) * shift,
  };
}

/** Run toward a target point, sprinting only when it is far away. */
function chase(player, tx, ty, dt) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) return;
  const sprint = dist > 220 && player.stamina > PLAYER.sprintFloor + 20;
  movePlayer(player, dx / dist, dy / dist, dt, sprint);
}

/**
 * The goalkeeper: hold the line a few steps out of goal, shuffle to stay
 * between the ball and the centre of the goal, and rush out at a close shot.
 */
export function keeperThink(keeper, ball, dt) {
  const goal = defendGoal(keeper.team);
  const ballComing = (goal.x === 0 && ball.vx < -160) || (goal.x === PITCH.width && ball.vx > 160);
  const ballClose = distance(ball, keeper) < 200;
  if (ballComing && ballClose) {
    chase(keeper, ball.x, ball.y, dt);
    return;
  }
  const standOff = 34;
  const guardX = goal.x === 0 ? goal.x + standOff : goal.x - standOff;
  const guardY = clamp(ball.y, (PITCH.height - 150) / 2, (PITCH.height + 150) / 2);
  chase(keeper, guardX, guardY, dt);
}

/**
 * An outfield teammate without the ball: drift to their support spot, unless
 * they are the closest to a loose ball, in which case they go and win it.
 */
export function teammateThink(player, ball, teamPlayers, dt) {
  if (ball.owner === null) {
    const closest = nearestPlayer(teamPlayers, ball.x, ball.y);
    if (closest === player && distance(ball, player) < 320) {
      chase(player, ball.x, ball.y, dt);
      return;
    }
  }
  const spot = supportSpot(player, ball);
  chase(player, spot.x, spot.y, dt);
}

/**
 * An opponent without the ball: the nearest presses the carrier, the next
 * nearest cuts the lane to goal, the rest hold their shape.
 */
export function opponentThink(player, ball, teamPlayers, dt) {
  const carrier = ball.owner;
  const sorted = [...teamPlayers].sort((a, b) => distance(a, ball) - distance(b, ball));
  const rank = sorted.indexOf(player);
  if (carrier !== null && rank === 0) {
    chase(player, carrier.x, carrier.y, dt);
    return;
  }
  if (carrier !== null && rank === 1) {
    const goal = defendGoal(player.team);
    const between = {
      x: (carrier.x + goal.x) / 2,
      y: (carrier.y + goal.y) / 2,
    };
    chase(player, between.x, between.y, dt);
    return;
  }
  if (ball.owner === null && rank === 0) {
    chase(player, ball.x, ball.y, dt);
    return;
  }
  const spot = supportSpot(player, ball);
  chase(player, spot.x, spot.y, dt);
}

/**
 * The away team's ball carrier, driven by a simple brain: dribble up the
 * pitch, shoot when the goal is close and the lane is open, pass sideways
 * when two opponents crowd them.
 */
export function carrierThink(carrier, ball, ownPlayers, opponents, dt, rng) {
  const goal = attackGoal(carrier.team);
  const goalDistance = Math.hypot(goal.x - carrier.x, goal.y - carrier.y);
  const nearestFoe = nearestPlayer(opponents, carrier.x, carrier.y);
  const pressed = nearestFoe !== null && distance(nearestFoe, carrier) < 46;
  if (goalDistance < 250 && (!pressed || rng() < 0.5)) {
    const aim = (rng() - 0.5) * 90;
    shootBall(ball, carrier, aim);
    return 'shoot';
  }
  if (pressed) {
    const mates = ownPlayers.filter((p) => p !== carrier);
    const free = mates
      .map((mate) => ({ mate, foe: distance(nearestPlayer(opponents, mate.x, mate.y), mate) }))
      .sort((a, b) => b.foe - a.foe)[0];
    if (free && free.foe > 60) {
      passBall(ball, carrier, free.mate);
      return 'pass';
    }
  }
  // Dribble toward goal, steering around the nearest opponent.
  let dx = goal.x - carrier.x;
  let dy = goal.y - carrier.y;
  const length = Math.hypot(dx, dy) || 1;
  dx /= length;
  dy /= length;
  if (nearestFoe !== null && distance(nearestFoe, carrier) < 70) {
    const awayX = carrier.x - nearestFoe.x;
    const awayY = carrier.y - nearestFoe.y;
    const awayLength = Math.hypot(awayX, awayY) || 1;
    dx = (dx + (awayX / awayLength) * 0.8) / 1.4;
    dy = (dy + (awayY / awayLength) * 0.8) / 1.4;
    const steerLength = Math.hypot(dx, dy) || 1;
    dx /= steerLength;
    dy /= steerLength;
  }
  movePlayer(carrier, dx, dy, dt, false);
  return 'dribble';
}
