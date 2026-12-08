// Harbor Soccer — the two teams and their players.
// A player is plain data; movement and decisions live in ai.js and physics.js.

import { PLAYER, TEAMS } from './config.js';
import { spotToPoint } from './pitch.js';

export function makePlayer(team, def, index) {
  const spot = spotToPoint(team.key, def.role, index);
  return {
    id: `${team.key}-${def.number}`,
    team: team.key,
    number: def.number,
    role: def.role,
    name: def.name,
    x: spot.x,
    y: spot.y,
    homeX: spot.x,
    homeY: spot.y,
    vx: 0,
    vy: 0,
    facing: team.key === 'home' ? 0 : Math.PI,
    stamina: PLAYER.staminaMax,
    sprinting: false,
    trapCooldown: 0,
    tackleTime: 0,
    hasBall: false,
    kickFlash: 0,
  };
}

export function makeTeams() {
  const home = TEAMS.home.players.map((def, i) => makePlayer(TEAMS.home, def, i));
  const away = TEAMS.away.players.map((def, i) => makePlayer(TEAMS.away, def, i));
  return { home, away, all: [...home, ...away] };
}

export function teamOf(player) {
  return player.team === 'home' ? TEAMS.home : TEAMS.away;
}

export function teammatesOf(all, player) {
  return all.filter((p) => p.team === player.team && p !== player);
}

export function opponentsOf(all, player) {
  return all.filter((p) => p.team !== player.team);
}

export function nearestPlayer(players, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    const d = (p.x - x) ** 2 + (p.y - y) ** 2;
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Reset every player to their formation spot, facing up the pitch. */
export function resetPositions(players) {
  for (const p of players) {
    p.x = p.homeX;
    p.y = p.homeY;
    p.vx = 0;
    p.vy = 0;
    p.facing = p.team === 'home' ? 0 : Math.PI;
    p.hasBall = false;
    p.trapCooldown = 0;
    p.tackleTime = 0;
    p.kickFlash = 0;
  }
}
