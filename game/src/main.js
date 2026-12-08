// Harbor Soccer — boot and the game loop: input into actions, physics, AI,
// the clock, and one draw per frame. The only module that touches the DOM.

import { VIEW, PLAYER, PITCH } from './config.js';
import { attackGoalPoint, clampToPitch, pitchCenterY } from './pitch.js';
import {
  createMatch, startMatch, resetMatch, tickClock,
  tickStamina, controlledPlayer, onGoal, announce,
} from './match.js';
import { stepBall, passBall, shootBall } from './physics.js';
import { stepAI, stepContacts, autoSwitchControl, bestPassTarget } from './ai.js';
import { createInput, moveVector, wantsSprint, pressed, takeClick } from './input.js';
import { draw, burstConfetti } from './render.js';
import { ensureAudio, setCrowdLevel, sounds } from './audio.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const statusLine = document.getElementById('status');
const state = createMatch();
state.canvas = canvas;
const input = createInput(canvas);

// A tiny test hook: the playtest drives the clock through it, nothing else.
window.__harbor = {
  state,
  input,
  setClock(seconds) { state.clock = seconds; },
  scoreGoal(team) {
    const scorer = state.players.find((p) => p.team === team && p.role === 'forward');
    onGoal(state, team, scorer);
  },
};

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  applyShot(state, shot);
  if (shot === 'goal') burstConfetti(PITCH.x + PITCH.width - 40, 340);
}

let lastStatus = '';
function announceStatus() {
  const last = state.events[state.events.length - 1] ?? '';
  const text = `${last} Score ${state.score.home} to ${state.score.away}.`;
  if (text !== lastStatus) {
    lastStatus = text;
    statusLine.textContent = text;
  }
}

function goalScored(result, scorer) {
  const scoringTeam = result.goal;
  onGoal(state, scoringTeam, scorer);
  sounds.goal();
  burstConfetti(scoringTeam === 'home' ? PITCH.x + PITCH.width - 30 : PITCH.x + 30, 340);
}

/** Drive the controlled Gull: run, pass on click, charge and release a shot. */
function stepControlled(dt) {
  const player = controlledPlayer(state);
  if (!player || state.phase !== 'play') return;
  const move = moveVector(input);
  const sprinting = wantsSprint(input) && player.stamina > PLAYER.sprintFloor && move.active;
  player.sprinting = sprinting;
  const speedScale = sprinting ? PLAYER.sprintMultiplier : 1;
  const carrierScale = state.ball.owner === player ? PLAYER.dribbleSpeed : 1;

  if (move.active) {
    player.vx += move.x * PLAYER.accel * dt;
    player.vy += move.y * PLAYER.accel * dt;
    player.facing = Math.atan2(move.y, move.x);
  }
  const cap = PLAYER.maxSpeed * speedScale * carrierScale;
  const v = Math.hypot(player.vx, player.vy);
  if (v > cap) {
    player.vx = (player.vx / v) * cap;
    player.vy = (player.vy / v) * cap;
  }
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  const c = clampToPitch(player.x, player.y, PLAYER.radius + 2);
  player.x = c.x;
  player.y = c.y;
  player.vx *= Math.exp(-6 * dt);
  player.vy *= Math.exp(-6 * dt);

  // Click: pass toward the click; Q or X: pass to the best teammate.
  const click = takeClick(input);
  if (state.ball.owner === player) {
    if (click) {
      const mates = state.players.filter((p) => p.team === 'home' && p !== player && p.role !== 'keeper');
      let best = null;
      let bestScore = -Infinity;
      for (const m of mates) {
        const angleTo = Math.atan2(m.y - player.y, m.x - player.x);
        const angleClick = Math.atan2(click.y - player.y, click.x - player.x);
        let diff = Math.abs(angleTo - angleClick);
        if (diff > Math.PI) diff = Math.PI * 2 - diff;
        const score = -diff * 120 - Math.hypot(m.x - player.x, m.y - player.y) * 0.2;
        if (score > bestScore) {
          bestScore = score;
          best = m;
        }
      }
      if (best) {
        passBall(state.ball, player, best);
        player.hasBall = false;
        player.kickFlash = 0.25;
        sounds.pass();
        announce(state, `${player.name} finds ${best.name}.`);
      }
    } else if (pressed(input, 'x', 'X', 'k', 'K')) {
      const mate = bestPassTarget(state, player);
      if (mate) {
        passBall(state.ball, player, mate);
        player.hasBall = false;
        player.kickFlash = 0.25;
        sounds.pass();
        announce(state, `${player.name} finds ${mate.name}.`);
      }
    }
    // Space: hold to charge, release to shoot at the goal.
    if (pressed(input, ' ')) {
      if (!input.shotCharging) {
        input.shotCharging = true;
        input.shotCharge = 0;
      }
      // A quick tap still shoots; holding builds power fast enough that a
      // pressing defender cannot always close you down before you release.
      input.shotCharge = Math.min(1, input.shotCharge + dt * 2.2);
    } else if (input.shotCharging) {
      input.shotCharging = false;
      const goal = attackGoalPoint('home');
      // Aim across the mouth: the mouse height picks the corner.
      const aimSpread = 44;
      const aimY = pitchCenterY + ((input.mouse.y - pitchCenterY) / 400) * aimSpread * 2;
      const clampedAim = Math.max(400 - PITCH.goalHalf + 12, Math.min(400 + PITCH.goalHalf - 12, aimY));
      shootBall(state.ball, player, goal.x, clampedAim, Math.max(0.25, input.shotCharge));
      player.hasBall = false;
      player.kickFlash = 0.25;
      sounds.shoot();
      announce(state, `${player.name} shoots!`);
    }
  } else {
    input.shotCharging = false;
  }

  // Q cycles the controlled Gull; R restarts from full time.
  if (pressed(input, 'q', 'Q')) {
    input.keys.delete('q');
    input.keys.delete('Q');
    autoSwitchControl(state);
    const gulls = state.homePlayers.filter((p) => p.role !== 'keeper');
    const idx = gulls.findIndex((p) => p.id === state.controlledId);
    state.controlledId = gulls[(idx + 1) % gulls.length].id;
  }
}

function step(dt) {
  if (state.phase === 'play') {
    stepControlled(dt);
    stepAI(state, dt, state.controlledId);
    for (const p of state.players) tickStamina(p, dt);
    const result = stepBall(state.ball, dt);
    stepContacts(state, dt);
    if (result && result.goal) {
      goalScored(result, state.ball.lastTouch);
    }
    // The human follows the ball when it changes hands.
    if (!state.ball.owner || state.ball.owner.team !== 'home') {
      autoSwitchControl(state);
    }
    const clockEvent = tickClock(state, dt);
    if (clockEvent === 'fulltime') sounds.whistleEnd();
  } else if (state.phase === 'goal') {
    // The ball stays where it crossed the line, in the net, while we celebrate.
    tickClock(state, dt);
  }
  setCrowdLevel(state.crowdExcite);
}

function onPressStart() {
  ensureAudio();
  if (state.phase === 'title') {
    startMatch(state);
    sounds.whistleStart();
  } else if (state.phase === 'fulltime') {
    resetMatch(state);
    startMatch(state);
    sounds.whistleStart();
  }
}

window.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') onPressStart();
  else if (e.key === 'r' || e.key === 'R') {
    // One press, one action: restarting from full time must not fall through
    // to the mid-match reset in the same keypress.
    if (state.phase === 'fulltime') onPressStart();
    else if (state.phase === 'play') resetMatch(state);
  }
});
canvas.addEventListener('mousedown', () => {
  ensureAudio();
  if (state.phase === 'title' || state.phase === 'fulltime') onPressStart();
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  step(dt);
  draw(state, input, now, dt);
  announceStatus();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
