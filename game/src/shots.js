// Harbor Soccer — deterministic scenes for screenshots (?shot=start|play|goal|end).
// Each scene sets the match state outright, so a screenshot is reproducible.

import { PITCH } from './config.js';
import { pitchCenterX, pitchCenterY } from './pitch.js';
import { kickoff, onGoal, endMatch } from './match.js';

export function applyShot(state, name) {
  if (name === 'start') {
    // Title over the kickoff formation.
    kickoff(state, 'home');
    state.phase = 'title';
    state.clock = 120;
    return;
  }
  if (name === 'play') {
    // Mid-match: Gulls lead 1-0, ball at the feet of the forward, clock running.
    kickoff(state, 'home');
    state.phase = 'play';
    state.score = { home: 1, away: 0 };
    state.clock = 72;
    const pike = state.players.find((p) => p.id === 'home-9');
    const sorrel = state.players.find((p) => p.id === 'home-8');
    const soot = state.players.find((p) => p.id === 'away-10');
    pike.x = PITCH.x + PITCH.width * 0.66;
    pike.y = pitchCenterY - 40;
    pike.facing = 0;
    pike.hasBall = true;
    state.ball.owner = pike;
    state.ball.lastTouch = pike;
    state.possession = 'home';
    state.controlledId = 'home-9';
    sorrel.x = PITCH.x + PITCH.width * 0.5;
    sorrel.y = pitchCenterY + 120;
    soot.x = PITCH.x + PITCH.width * 0.78;
    soot.y = pitchCenterY + 30;
    state.events.push('Pike drives at the Foxes defence — Gulls lead 1-0.');
    return;
  }
  if (name === 'goal') {
    // The moment after a goal: banner up, crowd roaring, ball in the net.
    kickoff(state, 'home');
    state.phase = 'goal';
    state.score = { home: 2, away: 1 };
    state.clock = 48;
    state.goalTimer = 2.2;
    state.crowdExcite = 1;
    state.lastGoal = { team: 'home', scorer: 'Pike' };
    const pike = state.players.find((p) => p.id === 'home-9');
    pike.x = PITCH.x + PITCH.width - 190;
    pike.y = pitchCenterY - 30;
    pike.facing = 0;
    state.ball.owner = null;
    state.ball.x = PITCH.x + PITCH.width + 12;
    state.ball.y = pitchCenterY + 8;
    state.ball.z = 0;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.events.push('GOAL! Pike scores for the Harbor Gulls!');
    return;
  }
  if (name === 'end') {
    // Full time: Gulls win 3-2, both sides back in formation.
    kickoff(state, 'home');
    state.score = { home: 3, away: 2 };
    endMatch(state);
    state.events.push('Full time — the Harbor Gulls take it!');
    return;
  }
}
