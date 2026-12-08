// Harbor Soccer — everything the eye sees: stands, crowd, pitch, players,
// the ball with its shadow, the scoreboard, banners and the title screen.
// One draw(state) call paints a whole frame from the match state.

import { PITCH, VIEW, PALETTE, CROWD_COLORS, TEAMS, PLAYER } from './config.js';
import { drawPitch, pitchCenterX, pitchCenterY } from './pitch.js';
import { clockText, scoreText } from './match.js';

// Seeded crowd: the same dots every load, so screenshots are reproducible.
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const crowd = [];
{
  const rand = mulberry32(20261207);
  const zones = [
    { x0: 20, y0: 20, x1: 1260, y1: 100 }, // north stand
    { x0: 20, y0: 700, x1: 1260, y1: 780 }, // south stand
    { x0: 14, y0: 120, x1: 80, y1: 690 }, // west stand
    { x0: 1200, y0: 120, x1: 1266, y1: 690 }, // east stand
  ];
  for (const z of zones) {
    const count = Math.floor(((z.x1 - z.x0) * (z.y1 - z.y0)) / 260);
    for (let i = 0; i < count; i++) {
      crowd.push({
        x: z.x0 + rand() * (z.x1 - z.x0),
        y: z.y0 + rand() * (z.y1 - z.y0),
        color: CROWD_COLORS[Math.floor(rand() * CROWD_COLORS.length)],
        phase: rand() * Math.PI * 2,
        jump: 0.6 + rand() * 0.9,
      });
    }
  }
}

// Confetti pieces thrown on a goal; they live in render state, not the match.
const confetti = [];
export function burstConfetti(x, y) {
  for (let i = 0; i < 160; i++) {
    confetti.push({
      x, y,
      vx: (Math.random() - 0.5) * 420,
      vy: -Math.random() * 380 - 60,
      color: CROWD_COLORS[i % CROWD_COLORS.length],
      size: 4 + Math.random() * 5,
      life: 1.6 + Math.random() * 0.8,
      spin: (Math.random() - 0.5) * 9,
      rot: Math.random() * Math.PI,
    });
  }
}

export function stepConfetti(dt) {
  for (let i = confetti.length - 1; i >= 0; i--) {
    const c = confetti[i];
    c.life -= dt;
    if (c.life <= 0) {
      confetti.splice(i, 1);
      continue;
    }
    c.vy += 520 * dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.rot += c.spin * dt;
  }
}

function drawStands(ctx, state, now) {
  ctx.fillStyle = PALETTE.standRoof;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = PALETTE.stand;
  ctx.fillRect(10, 10, VIEW.width - 20, 100);
  ctx.fillRect(10, 690, VIEW.width - 20, 100);
  ctx.fillRect(4, 110, 82, 580);
  ctx.fillRect(1194, 110, 82, 580);
  const excite = state.crowdExcite;
  for (const fan of crowd) {
    const bounce = excite > 0 ? Math.abs(Math.sin(now / 130 + fan.phase)) * 9 * excite * fan.jump : 0;
    ctx.fillStyle = fan.color;
    ctx.beginPath();
    ctx.arc(fan.x, fan.y - bounce, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Advertising boards along the touchlines.
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const ads = ['HARBOR FISH CO.', 'GULLS ALE', 'CINDER & CO.', 'PIER 9 SPORTS', 'FOXES FERRY'];
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#f4f1e6' : '#ffd166';
    ctx.fillRect(180 + i * 190, 104, 170, 16);
    ctx.fillStyle = '#18242e';
    ctx.fillText(ads[i], 180 + i * 190 + 85, 112);
  }
}

function drawPlayer(ctx, player, controlled, now) {
  const team = player.team === 'home' ? TEAMS.home : TEAMS.away;
  const isKeeper = player.role === 'keeper';
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + PLAYER.radius * 0.8, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled-player ring.
  if (controlled) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER.radius + 6 + Math.sin(now / 180) * 1.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(player.x, player.y - PLAYER.radius - 14);
    ctx.lineTo(player.x - 6, player.y - PLAYER.radius - 24);
    ctx.lineTo(player.x + 6, player.y - PLAYER.radius - 24);
    ctx.closePath();
    ctx.fill();
  }
  // Body: kit circle with trim ring, shorts arc, facing tick.
  ctx.fillStyle = team.kit;
  ctx.beginPath();
  ctx.arc(player.x, player.y, PLAYER.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.kitTrim;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(player.x, player.y, PLAYER.radius - 1.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = team.shorts;
  ctx.beginPath();
  ctx.arc(player.x, player.y + 6, 8, 0, Math.PI);
  ctx.fill();
  // Facing tick.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(player.x, player.y);
  ctx.lineTo(player.x + Math.cos(player.facing) * (PLAYER.radius + 4), player.y + Math.sin(player.facing) * (PLAYER.radius + 4));
  ctx.stroke();
  // Keeper gloves: a pale dot pair.
  if (isKeeper) {
    ctx.fillStyle = '#ffe66d';
    ctx.beginPath();
    ctx.arc(player.x - 6, player.y - 8, 3, 0, Math.PI * 2);
    ctx.arc(player.x + 6, player.y - 8, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), player.x, player.y + 0.5);
  // Kick flash.
  if (player.kickFlash > 0) {
    ctx.strokeStyle = `rgba(255,255,255,${player.kickFlash * 3})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER.radius + 10, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Tired legs: a small puff when stamina is low and sprinting.
  if (player.stamina < 25) {
    ctx.fillStyle = 'rgba(255,209,102,0.9)';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText('…', player.x, player.y - PLAYER.radius - 8);
  }
}

function drawBall(ctx, ball) {
  // Shadow shrinks and fades as the ball rises.
  const h = ball.z;
  const shadowScale = Math.max(0.35, 1 - h / 260);
  ctx.fillStyle = `rgba(0,0,0,${0.3 * shadowScale})`;
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 8, 10 * shadowScale, 4 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  const bx = ball.x;
  const by = ball.y - h * 0.55;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(bx, by, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1c2733';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(bx, by, 9, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#1c2733';
  ctx.beginPath();
  ctx.arc(bx, by, 2.6, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.4;
    ctx.beginPath();
    ctx.arc(bx + Math.cos(a) * 6.4, by + Math.sin(a) * 6.4, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawScoreboard(ctx, state) {
  const cx = VIEW.width / 2;
  const w = 420;
  const h = 64;
  const x = cx - w / 2;
  const y = 12;
  ctx.fillStyle = PALETTE.board;
  ctx.strokeStyle = PALETTE.boardEdge;
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('GULLS', x + 78, y + 22);
  ctx.fillText('FOXES', x + w - 78, y + 22);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(scoreText(state), cx, y + 22);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText(clockText(state), cx, y + 50);
  ctx.fillStyle = '#0e7c7b';
  ctx.fillRect(x + 14, y + 12, 22, 22);
  ctx.fillStyle = '#e8590c';
  ctx.fillRect(x + w - 36, y + 12, 22, 22);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('HARBOR GROUND', x + 78, y + 50);
  ctx.fillText('2:00 MATCH', x + w - 78, y + 50);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawMeters(ctx, state, input) {
  const p = state.players.find((pl) => pl.id === state.controlledId);
  if (!p) return;
  const x = 24;
  const y = VIEW.height - 52;
  // Stamina bar under the controlled player.
  ctx.fillStyle = 'rgba(16,24,32,0.8)';
  roundRect(ctx, x, y, 220, 26, 7);
  ctx.fill();
  const frac = p.stamina / 100;
  ctx.fillStyle = frac > 0.5 ? '#06d6a0' : frac > 0.25 ? '#ffd166' : '#ef476f';
  roundRect(ctx, x + 4, y + 4, 212 * frac, 18, 5);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`STAMINA  ${p.name.toUpperCase()} #${p.number}`, x + 8, y + 13);
  // Shot power while charging.
  if (input && input.shotCharging) {
    const px = VIEW.width - 244;
    ctx.fillStyle = 'rgba(16,24,32,0.85)';
    roundRect(ctx, px, y, 220, 26, 7);
    ctx.fill();
    ctx.fillStyle = '#ef476f';
    roundRect(ctx, px + 4, y + 4, 212 * Math.max(0.06, input.shotCharge), 18, 5);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText('SHOT POWER — RELEASE TO SHOOT', px + 8, y + 13);
  }
  // Controls hint.
  ctx.fillStyle = 'rgba(244,241,230,0.85)';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('WASD move · Click pass · Hold SPACE shoot · SHIFT sprint · Q switch · R restart', VIEW.width - 24, VIEW.height - 16);
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(10,18,24,0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('HARBOR SOCCER', VIEW.width / 2, 300);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('Harbor Gulls  vs  Cinder Foxes', VIEW.width / 2, 350);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('A two-minute match at the Harbor Ground. Build the move, pick the pass,', VIEW.width / 2, 400);
  ctx.fillText('then charge a shot and make the crowd roar.', VIEW.width / 2, 428);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('Press ENTER or click to kick off', VIEW.width / 2, 500);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('WASD / arrows move · Click to pass · Hold SPACE to shoot · SHIFT to sprint · Q switch player', VIEW.width / 2, 544);
}

function drawGoalBanner(ctx, state) {
  const t = 1 - state.goalTimer / 2.8;
  const pop = t < 0.12 ? t / 0.12 : 1;
  ctx.save();
  ctx.translate(VIEW.width / 2, 250);
  ctx.scale(pop, pop);
  ctx.fillStyle = 'rgba(16,24,32,0.88)';
  roundRect(ctx, -260, -52, 520, 104, 16);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('GOAL!', 0, 2);
  if (state.lastGoal) {
    ctx.fillStyle = PALETTE.ink;
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(`${state.lastGoal.scorer}  ·  ${scoreText(state)}`, 0, 38);
  }
  ctx.restore();
}

function drawFullTime(ctx, state) {
  ctx.fillStyle = 'rgba(10,18,24,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText('FULL TIME', VIEW.width / 2, 300);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(`Gulls ${state.score.home} — ${state.score.away} Foxes`, VIEW.width / 2, 372);
  const line = state.score.home === state.score.away
    ? 'Honours even at the Harbor Ground.'
    : state.score.home > state.score.away
      ? 'The Harbor Gulls take the points.'
      : 'The Cinder Foxes steal it at the death.';
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(line, VIEW.width / 2, 420);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('Press R or click to play again', VIEW.width / 2, 500);
}

export function draw(state, input, now, dt) {
  const canvas = state.canvas;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawStands(ctx, state, now);
  drawPitch(ctx);
  // Players, far side first so the ball sits on top.
  const sorted = [...state.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, p, p.id === state.controlledId && state.phase !== 'title', now);
  drawBall(ctx, state.ball);
  // Confetti over the pitch.
  stepConfetti(dt);
  for (const c of confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.globalAlpha = Math.min(1, c.life);
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.size / 2, -c.size / 2, c.size, c.size * 0.6);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  drawScoreboard(ctx, state);
  drawMeters(ctx, state, input);
  if (state.phase === 'title') drawTitle(ctx, state);
  if (state.phase === 'goal') drawGoalBanner(ctx, state);
  if (state.phase === 'fulltime') drawFullTime(ctx, state);
  // Latest event line, for the screen-reader status and the eye: one row above
  // the stamina bar and the controls hint, so nothing overlaps it.
  const last = state.events[state.events.length - 1];
  if (last && state.phase === 'play') {
    ctx.fillStyle = 'rgba(16,24,32,0.75)';
    roundRect(ctx, VIEW.width / 2 - 260, VIEW.height - 74, 520, 26, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(last, VIEW.width / 2, VIEW.height - 61);
  }
}
