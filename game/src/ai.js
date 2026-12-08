// Harbor Soccer — the brains: positioning, pressing, and the ball carrier's choices.
// Every player the human does not control is driven here, one decision per tick.

import { AI, PLAYER, PITCH } from './config.js';
import { attackGoalPoint, clampToPitch, pitchCenterX, pitchCenterY } from './pitch.js';
import { distance, nearestPlayer, opponentsOf, teammatesOf } from './teams.js';
import { passBall, shootBall, tryTrap, tryKeeperSave, ballSpeed } from './physics.js';
import { announce } from './match.js';

function moveToward(player, tx, ty, dt, speedScale = 1) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) return;
  const want = Math.min(1, d / 60);
  const speed = PLAYER.maxSpeed * speedScale * want;
  const ax = (dx / d) * PLAYER.accel;
  const ay = (dy / d) * PLAYER.accel;
  player.vx += ax * dt;
  player.vy += ay * dt;
  const v = Math.hypot(player.vx, player.vy);
  if (v > speed) {
    player.vx = (player.vx / v) * speed;
    player.vy = (player.vy / v) * speed;
  }
  player.facing = Math.atan2(player.vy, player.vx);
}

function applyMotion(player, dt) {
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  const c = clampToPitch(player.x, player.y, PLAYER.radius + 2);
  player.x = c.x;
  player.y = c.y;
  // Friction when nobody is driving.
  player.vx *= Math.exp(-6 * dt);
  player.vy *= Math.exp(-6 * dt);
}

/** Where a player stands when their team has the ball: home spot shifted toward it. */
function supportSpot(player, ball) {
  const shift = AI.supportShift;
  const tx = player.homeX + (ball.x - player.homeX) * shift;
  const ty = player.homeY + (ball.y - player.homeY) * shift;
  return { x: tx, y: ty };
}

/** Where a player stands when defending: home spot, goal-side of the ball. */
function defendSpot(player, ball, ownGoalX) {
  const tx = player.homeX + (ball.x - player.homeX) * 0.25;
  const ty = player.homeY + (ball.y - player.homeY) * 0.25;
  // Stay between the ball and our own goal.
  const gx = ownGoalX + (tx - ownGoalX) * 0.55;
  return { x: gx, y: ty };
}

function ownGoalX(player) {
  return player.team === 'home' ? PITCH.x : PITCH.x + PITCH.width;
}

/** The keeper shadows the ball along the line and rushes a close attack. */
function keeperBrain(player, state, dt) {
  const ball = state.ball;
  const goalX = ownGoalX(player);
  const lineX = goalX + (player.team === 'home' ? 26 : -26);
  const ballDist = Math.hypot(ball.x - goalX, ball.y - pitchCenterY);
  if (ball.owner && ball.owner.team !== player.team && ballDist < AI.keeperRushLine && ball.z < 10) {
    // Rush the shooter and cut the angle.
    moveToward(player, ball.x, ball.y, dt, 0.95);
  } else {
    // Shuffle along the line, tracking the ball's height on the pitch.
    const ty = pitchCenterY + (ball.y - pitchCenterY) * 0.45;
    const clampedY = Math.max(pitchCenterY - 70, Math.min(pitchCenterY + 70, ty));
    moveToward(player, lineX, clampedY, dt, 0.9);
  }
  applyMotion(player, dt);
}

/** An outfield player without the ball: support, press, or hold shape. */
function offBallBrain(player, state, dt) {
  const ball = state.ball;
  const carrier = ball.owner;
  const myTeamHasIt = carrier && carrier.team === player.team;

  if (myTeamHasIt) {
    const spot = supportSpot(player, ball);
    // The nearest teammate to the ball offers a short option.
    moveToward(player, spot.x, spot.y, dt, 0.8);
  } else if (carrier) {
    const d = distance(player, carrier);
    const pressers = state.players.filter((p) => p.team === player.team && p.role !== 'keeper');
    const nearest = nearestPlayer(pressers, carrier.x, carrier.y);
    if (nearest === player && d < AI.pressRadius * 1.6) {
      // Press: chase the carrier and try to win it back.
      moveToward(player, carrier.x, carrier.y, dt, 1.02);
    } else {
      const spot = defendSpot(player, ball, ownGoalX(player));
      moveToward(player, spot.x, spot.y, dt, 0.75);
    }
  } else {
    // Loose ball: the nearest player on each side chases it.
    const mine = state.players.filter((p) => p.team === player.team && p.role !== 'keeper');
    const nearest = nearestPlayer(mine, ball.x, ball.y);
    if (nearest === player) {
      moveToward(player, ball.x, ball.y, dt, 1.0);
    } else {
      const spot = supportSpot(player, ball);
      moveToward(player, spot.x, spot.y, dt, 0.7);
    }
  }
  applyMotion(player, dt);
}

/** The opponent carrier dribbles, passes under pressure, and shoots in range. */
function carrierBrain(player, state, dt) {
  const ball = state.ball;
  const goal = attackGoalPoint(player.team);
  const goalDist = Math.hypot(goal.x - player.x, goal.y - player.y);
  const pressers = opponentsOf(state.players, player)
    .filter((p) => distance(p, player) < AI.passWhenPressedRadius);

  // Shoot when close enough and roughly in front of goal.
  if (goalDist < AI.shootRange && Math.abs(player.y - pitchCenterY) < 190) {
    const aimY = pitchCenterY + (Math.random() - 0.5) * 70;
    const power = Math.min(1, 0.45 + (1 - goalDist / AI.shootRange) * 0.55);
    shootBall(ball, player, goal.x, aimY, power);
    player.hasBall = false;
    player.kickFlash = 0.25;
    announce(state, `${player.name} shoots!`);
    return;
  }

  // Pass when pressed, or sometimes to keep the move flowing.
  const mate = bestPassTarget(state, player);
  if ((pressers.length > 0 && mate) || (mate && Math.random() < dt * 0.25)) {
    passBall(ball, player, mate);
    player.hasBall = false;
    player.kickFlash = 0.25;
    return;
  }

  // Dribble: toward goal, steering around the nearest defender.
  const near = nearestPlayer(opponentsOf(state.players, player), player.x, player.y);
  let angle = Math.atan2(goal.y - player.y, goal.x - player.x);
  if (near && distance(near, player) < 70) {
    const away = Math.atan2(player.y - near.y, player.x - near.x);
    angle = angle * 0.6 + away * 0.4;
  }
  player.vx += Math.cos(angle) * PLAYER.accel * dt;
  player.vy += Math.sin(angle) * PLAYER.accel * dt;
  const v = Math.hypot(player.vx, player.vy);
  const cap = PLAYER.maxSpeed * PLAYER.dribbleSpeed;
  if (v > cap) {
    player.vx = (player.vx / v) * cap;
    player.vy = (player.vy / v) * cap;
  }
  player.facing = Math.atan2(player.vy, player.vx);
  applyMotion(player, dt);
}

/** Pick a teammate up the pitch with a lane to receive. */
export function bestPassTarget(state, passer) {
  const mates = teammatesOf(state.players, passer).filter((p) => p.role !== 'keeper');
  if (mates.length === 0) return null;
  const goal = attackGoalPoint(passer.team);
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    const forward = passer.team === 'home' ? m.x - passer.x : passer.x - m.x;
    const d = distance(m, passer);
    if (d < 30) continue;
    // Prefer forward, open, reasonably close teammates.
    const nearestFoe = nearestPlayer(opponentsOf(state.players, m), m.x, m.y);
    const openness = nearestFoe ? distance(nearestFoe, m) : 200;
    const score = forward * 0.9 + Math.min(openness, 160) - d * 0.35;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

/** One AI tick for every player the human does not control. */
export function stepAI(state, dt, controlledId) {
  for (const player of state.players) {
    if (player.id === controlledId && player.team === 'home') continue;
    if (player.role === 'keeper') {
      keeperBrain(player, state, dt);
    } else if (state.ball.owner === player) {
      carrierBrain(player, state, dt);
    } else {
      offBallBrain(player, state, dt);
    }
  }
}

/** Tackles and traps for every player, after movement. */
export function stepContacts(state, dt) {
  const ball = state.ball;
  for (const player of state.players) {
    // Trap a loose ball.
    if (!ball.owner) {
      if (tryTrap(ball, player)) {
        state.possession = player.team;
        if (player.team === 'home') state.controlledId = player.id;
      }
      if (tryKeeperSave(ball, player)) {
        state.possession = null;
      }
    }
  }
  // Pressing a carrier wins the ball after sustained contact.
  const carrier = ball.owner;
  if (carrier) {
    for (const foe of opponentsOf(state.players, carrier)) {
      if (distance(foe, carrier) < PLAYER.tackleRadius + 6) {
        foe.tackleTime += dt;
        if (foe.tackleTime >= PLAYER.tackleSeconds) {
          foe.tackleTime = 0;
          carrier.hasBall = false;
          ball.owner = foe;
          ball.lastTouch = foe;
          foe.hasBall = true;
          state.possession = foe.team;
          if (foe.team === 'home') state.controlledId = foe.id;
          announce(state, `${foe.name} wins it back!`);
        }
      } else {
        foe.tackleTime = Math.max(0, foe.tackleTime - dt * 2);
      }
    }
  }
}

/** Keep the human on the Gull nearest the ball when the ball changes hands. */
export function autoSwitchControl(state) {
  const ball = state.ball;
  const gulls = state.homePlayers.filter((p) => p.role !== 'keeper');
  if (ball.owner && ball.owner.team === 'home') {
    state.controlledId = ball.owner.id;
    return;
  }
  const anchor = ball.owner ?? ball;
  const nearest = nearestPlayer(gulls, anchor.x, anchor.y);
  if (nearest) state.controlledId = nearest.id;
}
