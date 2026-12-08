// Harbor Soccer — the ball: flight, bounce, trap, pass and shot.
// Pure functions over the match state; nothing here touches the DOM.

import { BALL, PITCH } from './config.js';
import { goalMouth, pitchCenterX, pitchCenterY } from './pitch.js';

export function makeBall() {
  return {
    x: pitchCenterX,
    y: pitchCenterY,
    z: 0, // height above the grass; a shot arcs through it
    vx: 0,
    vy: 0,
    vz: 0,
    owner: null, // the player dribbling it, or null when loose
    lastTouch: null,
    passTarget: null,
    looseTime: 0,
  };
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

/** A player strikes the ball: speed, direction and lift for the arc. */
export function strikeBall(ball, fromX, fromY, angle, speed, lift) {
  ball.owner = null;
  ball.passTarget = null;
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;
  ball.vz = lift;
  ball.looseTime = 0;
}

/** Pass to a teammate: lead their run so the ball arrives at their feet. */
export function passBall(ball, passer, receiver) {
  const lead = 0.28;
  const tx = receiver.x + receiver.vx * lead;
  const ty = receiver.y + receiver.vy * lead;
  const angle = Math.atan2(ty - passer.y, tx - passer.x);
  ball.passTarget = receiver;
  strikeBall(ball, passer.x, passer.y, angle, BALL.passSpeed, 60);
}

/** Shoot at the goal: aim across the mouth, power from the charge 0..1.
 *  The lift is solved from the flight time, so the ball arcs visibly yet
 *  arrives at the line under the crossbar instead of sailing over it. */
export function shootBall(ball, shooter, goalX, aimY, power) {
  const speed = BALL.minShotSpeed + (BALL.maxShotSpeed - BALL.minShotSpeed) * power;
  const angle = Math.atan2(aimY - shooter.y, goalX - shooter.x);
  const dist = Math.hypot(goalX - shooter.x, aimY - shooter.y);
  const flight = Math.min(dist / speed, 0.55);
  const lift = (14 + 0.5 * BALL.gravity * flight * flight) / flight;
  strikeBall(ball, shooter.x, shooter.y, angle, speed, lift);
  return speed;
}

/** Step a loose ball: friction, height, walls, and the goal line. */
export function stepBall(ball, dt) {
  if (ball.owner) {
    const o = ball.owner;
    ball.x = o.x + Math.cos(o.facing) * (BALL.radius + 12);
    ball.y = o.y + Math.sin(o.facing) * (BALL.radius + 12);
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    return null;
  }

  ball.looseTime += dt;
  const damp = Math.exp(-BALL.friction * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  // Height arcs and falls back to the grass.
  ball.z += ball.vz * dt;
  ball.vz -= BALL.gravity * dt;
  if (ball.z <= 0) {
    ball.z = 0;
    if (ball.vz < -140) ball.vz = -ball.vz * 0.35; // a small bounce
    else ball.vz = 0;
  }

  // The ball crosses the line when its leading edge does: the wall bounce
  // clamps the centre a radius short of the line, so checking the centre
  // would let the boards swallow every shot on goal.
  for (const side of ['left', 'right']) {
    const mouth = goalMouth(side);
    const crossed = side === 'left'
      ? ball.x - BALL.radius < PITCH.x
      : ball.x + BALL.radius > PITCH.x + PITCH.width;
    if (crossed && ball.y > mouth.top && ball.y < mouth.bottom && ball.z < PITCH.crossbarHeight) {
      return { goal: side === 'left' ? 'away' : 'home' };
    }
  }

  // Everywhere else the boards bounce it back into play.
  const left = PITCH.x + BALL.radius;
  const right = PITCH.x + PITCH.width - BALL.radius;
  const top = PITCH.y + BALL.radius;
  const bottom = PITCH.y + PITCH.height - BALL.radius;
  if (ball.x < left) { ball.x = left; ball.vx = Math.abs(ball.vx) * 0.6; }
  if (ball.x > right) { ball.x = right; ball.vx = -Math.abs(ball.vx) * 0.6; }
  if (ball.y < top) { ball.y = top; ball.vy = Math.abs(ball.vy) * 0.6; }
  if (ball.y > bottom) { ball.y = bottom; ball.vy = -Math.abs(ball.vy) * 0.6; }
  return null;
}

/** A player close to a slow-enough loose ball traps it. */
export function tryTrap(ball, player) {
  if (ball.owner || player.trapCooldown > 0) return false;
  const d = Math.hypot(ball.x - player.x, ball.y - player.y);
  if (d > BALL.trapRadius + 8) return false;
  if (ball.z > 26) return false; // still in the air: let it drop
  if (ballSpeed(ball) > 560 && ball.passTarget !== player) return false;
  ball.owner = player;
  ball.lastTouch = player;
  ball.passTarget = null;
  player.hasBall = true;
  player.facing = Math.atan2(ball.y - player.y, ball.x - player.x) || player.facing;
  return true;
}

/** The keeper smothers a shot that comes within reach. */
export function tryKeeperSave(ball, keeper) {
  if (ball.owner) return false;
  if (keeper.role !== 'keeper') return false;
  const d = Math.hypot(ball.x - keeper.x, ball.y - keeper.y);
  if (d > 46 || ball.z > 24) return false;
  if (ballSpeed(ball) < 300) return false;
  // Parry it away from the goal, up the pitch.
  const away = keeper.team === 'home' ? 0 : Math.PI;
  const spread = (Math.random() - 0.5) * 1.1;
  ball.vx = Math.cos(away + spread) * 460;
  ball.vy = Math.sin(away + spread) * 460;
  ball.vz = 240;
  ball.lastTouch = keeper;
  return true;
}
