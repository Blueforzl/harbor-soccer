// Harbor Soccer — pitch geometry and the painted pitch itself.
// Geometry first (pure numbers, used by physics and AI), then the drawing.

import { PITCH, PALETTE } from './config.js';

export const pitchCenterX = PITCH.x + PITCH.width / 2;
export const pitchCenterY = PITCH.y + PITCH.height / 2;

// The goal mouth on a side: the segment of the goal line the ball must cross.
export function goalMouth(side) {
  const x = side === 'left' ? PITCH.x : PITCH.x + PITCH.width;
  return { x, top: pitchCenterY - PITCH.goalHalf, bottom: pitchCenterY + PITCH.goalHalf };
}

// Which goal a team attacks, as a point to aim shots at.
export function attackGoalPoint(teamKey) {
  const mouth = goalMouth(teamKey === 'home' ? 'right' : 'left');
  return { x: mouth.x, y: pitchCenterY };
}

export function clampToPitch(x, y, margin = 0) {
  return {
    x: Math.max(PITCH.x + margin, Math.min(PITCH.x + PITCH.width - margin, x)),
    y: Math.max(PITCH.y + margin, Math.min(PITCH.y + PITCH.height - margin, y)),
  };
}

export function insidePitch(x, y) {
  return x >= PITCH.x && x <= PITCH.x + PITCH.width && y >= PITCH.y && y <= PITCH.y + PITCH.height;
}

// A player home spot, as a fraction of the pitch from their own goal line.
export function formationSpot(teamKey, role) {
  const spots = {
    keeper: { fx: 0.04, fy: 0.5 },
    defender: { fx: 0.24, fy: 0.28 },
    midfield: { fx: 0.45, fy: 0.5 },
    forward: { fx: 0.62, fy: 0.5 },
  };
  const base = spots[role] ?? spots.midfield;
  return { fx: base.fx, fy: base.fy };
}

export function spotToPoint(teamKey, role, index) {
  const spot = formationSpot(teamKey, role);
  let fy = spot.fy;
  if (role === 'defender') fy = index % 2 === 0 ? 0.28 : 0.72;
  const fx = teamKey === 'home' ? spot.fx : 1 - spot.fx;
  return {
    x: PITCH.x + fx * PITCH.width,
    y: PITCH.y + fy * PITCH.height,
  };
}

/** Paint the grass, mowing stripes, lines, boxes and goals. */
export function drawPitch(ctx) {
  const { x, y, width, height } = PITCH;

  // Mowing stripes.
  const stripes = 12;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? PALETTE.grassLight : PALETTE.grassDark;
    ctx.fillRect(x + (i * width) / stripes, y, width / stripes + 1, height);
  }

  // Goals sit behind the goal lines, drawn as a net box.
  drawGoal(ctx, 'left');
  drawGoal(ctx, 'right');

  ctx.strokeStyle = PALETTE.line;
  ctx.fillStyle = PALETTE.line;
  ctx.lineWidth = PITCH.lineWidth;

  // Outer boundary.
  ctx.strokeRect(x, y, width, height);

  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(pitchCenterX, y);
  ctx.lineTo(pitchCenterX, y + height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(pitchCenterX, pitchCenterY, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(pitchCenterX, pitchCenterY, 5, 0, Math.PI * 2);
  ctx.fill();

  // Penalty boxes, six-yard boxes and spots, on both ends.
  for (const side of ['left', 'right']) {
    const gx = side === 'left' ? x : x + width;
    const dir = side === 'left' ? 1 : -1;
    ctx.strokeRect(side === 'left' ? x : x + width - 150, pitchCenterY - 132, 150, 264);
    ctx.strokeRect(side === 'left' ? x : x + width - 62, pitchCenterY - 78, 62, 156);
    ctx.beginPath();
    ctx.arc(gx + dir * 104, pitchCenterY, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty arc.
    ctx.beginPath();
    ctx.arc(gx + dir * 104, pitchCenterY, 58, side === 'left' ? -Math.PI / 3 : Math.PI * 2 / 3, side === 'left' ? Math.PI / 3 : Math.PI * 4 / 3);
    ctx.stroke();
  }

  // Corner arcs.
  for (const [cx, cy, start] of [
    [x, y, 0], [x + width, y, Math.PI / 2],
    [x + width, y + height, Math.PI], [x, y + height, -Math.PI / 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 14, start, start + Math.PI / 2);
    ctx.stroke();
  }
}

function drawGoal(ctx, side) {
  const mouth = goalMouth(side);
  const depth = PITCH.goalDepth;
  const gx0 = side === 'left' ? mouth.x - depth : mouth.x;
  // Net: dark box with a mesh.
  ctx.fillStyle = 'rgba(10, 18, 24, 0.85)';
  ctx.fillRect(gx0, mouth.top, depth, mouth.bottom - mouth.top);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1;
  for (let gy = mouth.top + 10; gy < mouth.bottom; gy += 12) {
    ctx.beginPath();
    ctx.moveTo(gx0, gy);
    ctx.lineTo(gx0 + depth, gy);
    ctx.stroke();
  }
  for (let gx = gx0 + 8; gx < gx0 + depth; gx += 10) {
    ctx.beginPath();
    ctx.moveTo(gx, mouth.top);
    ctx.lineTo(gx, mouth.bottom);
    ctx.stroke();
  }
  // Posts.
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(mouth.x - 3, mouth.top - 4, 6, 10);
  ctx.fillRect(mouth.x - 3, mouth.bottom - 6, 6, 10);
  // Frame.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(gx0, mouth.top);
  ctx.lineTo(gx0 + depth, mouth.top);
  ctx.lineTo(gx0 + depth, mouth.bottom);
  ctx.lineTo(gx0, mouth.bottom);
  ctx.stroke();
}
