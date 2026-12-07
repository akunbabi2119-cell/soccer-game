// The ball: rolling friction, bounces off the goal posts, and the kick that
// sends it toward a pass target or at goal. No player logic lives here.
import { BALL, PITCH } from './config.js';

export function makeBall() {
  return {
    x: PITCH.width / 2,
    y: PITCH.height / 2,
    vx: 0,
    vy: 0,
    /** How high the ball looks while a shot is in the air (0 = on the grass). */
    lift: 0,
    liftVelocity: 0,
    /** The player currently dribbling it, or null when it is loose. */
    owner: null,
    /** Frames since the last kick, so a fresh pass cannot be trapped instantly. */
    sinceKick: 99,
  };
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

/** Launch the ball from its spot toward (`tx`, `ty`) at `speed` px/s. */
export function kickBall(ball, tx, ty, speed, lift = 0) {
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const length = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / length) * speed;
  ball.vy = (dy / length) * speed;
  ball.liftVelocity = lift;
  ball.owner = null;
  ball.sinceKick = 0;
}

/** Roll the ball one fixed step; bounce off the two goal posts. */
export function stepBall(ball, dt) {
  ball.sinceKick += 1;
  const keep = Math.pow(BALL.rollKeep, dt);
  ball.vx *= keep;
  ball.vy *= keep;
  if (Math.abs(ball.vx) < 2) ball.vx = 0;
  if (Math.abs(ball.vy) < 2) ball.vy = 0;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  // A shot in the air rises and falls back to the grass.
  if (ball.lift > 0 || ball.liftVelocity !== 0) {
    ball.lift += ball.liftVelocity * dt;
    ball.liftVelocity -= 260 * dt;
    if (ball.lift <= 0) {
      ball.lift = 0;
      ball.liftVelocity = 0;
    }
  }

  // Bounce off the top and bottom edges of the pitch (the touchlines).
  if (ball.y < BALL.radius) {
    ball.y = BALL.radius;
    ball.vy = Math.abs(ball.vy);
  }
  if (ball.y > PITCH.height - BALL.radius) {
    ball.y = PITCH.height - BALL.radius;
    ball.vy = -Math.abs(ball.vy);
  }

  // Bounce off the goal posts: the four corners of the two goal mouths.
  const top = (PITCH.height - PITCH.goalMouth) / 2;
  const bottom = (PITCH.height + PITCH.goalMouth) / 2;
  for (const goalX of [0, PITCH.width]) {
    for (const postY of [top, bottom]) {
      const dx = ball.x - goalX;
      const dy = ball.y - postY;
      const distance = Math.hypot(dx, dy);
      if (distance < BALL.radius + 3 && distance > 0) {
        const nx = dx / distance;
        const ny = dy / distance;
        const along = ball.vx * nx + ball.vy * ny;
        if (along < 0) {
          ball.vx -= 2 * along * nx;
          ball.vy -= 2 * along * ny;
          ball.vx *= BALL.postKeep;
          ball.vy *= BALL.postKeep;
          ball.x = goalX + nx * (BALL.radius + 3);
          ball.y = postY + ny * (BALL.radius + 3);
        }
      }
    }
  }
}

/** True when the ball has crossed a goal line inside the mouth. Returns the
 *  team that scored: the right-hand line is the goal Harimau Merah attack,
 *  so a ball crossing it is Harimau's goal, and the left-hand line is Elang
 *  Biru's. */
export function crossedGoalLine(ball) {
  const top = (PITCH.height - PITCH.goalMouth) / 2;
  const bottom = (PITCH.height + PITCH.goalMouth) / 2;
  if (ball.y < top || ball.y > bottom) return null;
  if (ball.x < -BALL.radius) return 'away';
  if (ball.x > PITCH.width + BALL.radius) return 'home';
  return null;
}
