// Harbor Soccer — the match: phases, clock, score and kickoffs.
// The state machine the loop drives; rendering and input only read it.

import { MATCH_SECONDS, GOAL_CELEBRATION_SECONDS, PLAYER } from './config.js';
import { makeBall } from './physics.js';
import { makeTeams, resetPositions } from './teams.js';
import { pitchCenterX, pitchCenterY } from './pitch.js';

export function createMatch() {
  const teams = makeTeams();
  const state = {
    phase: 'title', // title | play | goal | fulltime
    clock: MATCH_SECONDS,
    score: { home: 0, away: 0 },
    ball: makeBall(),
    players: teams.all,
    homePlayers: teams.home,
    awayPlayers: teams.away,
    controlledId: 'home-9',
    possession: null, // 'home' | 'away' | null
    goalTimer: 0,
    lastGoal: null, // { team, scorer }
    goalFlash: 0,
    crowdExcite: 0,
    events: [], // text log for the announcer / screen reader
    kickoffTeam: 'home',
    startedAt: null,
  };
  return state;
}

/** Back to the title screen with a fresh match. */
export function resetMatch(state) {
  state.phase = 'title';
  state.clock = MATCH_SECONDS;
  state.score = { home: 0, away: 0 };
  state.ball = makeBall();
  resetPositions(state.players);
  state.controlledId = 'home-9';
  state.possession = null;
  state.goalTimer = 0;
  state.lastGoal = null;
  state.goalFlash = 0;
  state.crowdExcite = 0;
  state.events = [];
  state.kickoffTeam = 'home';
}

/** Kickoff: formation spots, ball at the centre, one forward on it. */
export function kickoff(state, teamKey) {
  resetPositions(state.players);
  state.ball = makeBall();
  state.ball.x = pitchCenterX;
  state.ball.y = pitchCenterY;
  const forwards = state.players.filter((p) => p.team === teamKey && p.role === 'forward');
  const taker = forwards[0];
  if (taker) {
    taker.x = pitchCenterX - (teamKey === 'home' ? 26 : -26);
    taker.y = pitchCenterY;
    taker.hasBall = true;
    state.ball.owner = taker;
    state.ball.lastTouch = taker;
    state.possession = teamKey;
    state.controlledId = teamKey === 'home' ? taker.id : 'home-9';
  }
  state.kickoffTeam = teamKey;
}

export function startMatch(state) {
  state.phase = 'play';
  state.startedAt = Date.now();
  kickoff(state, 'home');
  announce(state, 'Kick off! Harbor Gulls get us going.');
}

export function announce(state, text) {
  state.events.push(text);
  if (state.events.length > 40) state.events.shift();
}

export function controlledPlayer(state) {
  return state.players.find((p) => p.id === state.controlledId) ?? state.homePlayers[0];
}

/** A goal was scored: freeze play, celebrate, then kick off again. */
export function onGoal(state, scoringTeam, scorer) {
  state.score[scoringTeam] += 1;
  state.phase = 'goal';
  state.goalTimer = GOAL_CELEBRATION_SECONDS;
  state.goalFlash = 1;
  state.crowdExcite = 1;
  state.lastGoal = { team: scoringTeam, scorer: scorer ? scorer.name : '—' };
  const prevOwner = state.ball.owner;
  if (prevOwner) prevOwner.hasBall = false;
  state.ball.owner = null;
  const scorerName = scorer ? scorer.name : 'a Harbor Gull';
  announce(state, `GOAL! ${scorerName} scores for the ${scoringTeam === 'home' ? 'Harbor Gulls' : 'Cinder Foxes'}!`);
}

export function endMatch(state) {
  state.phase = 'fulltime';
  state.clock = 0;
  const { home, away } = state.score;
  const result = home === away
    ? 'It ends level — honours even at the Harbor Ground.'
    : home > away
      ? 'Full time — the Harbor Gulls take it!'
      : 'Full time — the Cinder Foxes steal it!';
  announce(state, result);
}

/** Tick the clock and the goal celebration; returns 'fulltime' when time is up. */
export function tickClock(state, dt) {
  if (state.phase === 'play') {
    state.clock -= dt;
    if (state.clock <= 0) {
      endMatch(state);
      return 'fulltime';
    }
  } else if (state.phase === 'goal') {
    state.goalTimer -= dt;
    state.goalFlash = Math.max(0, state.goalFlash - dt * 0.6);
    if (state.goalTimer <= 0) {
      if (state.clock <= 0) {
        endMatch(state);
        return 'fulltime';
      }
      kickoff(state, state.lastGoal.team === 'home' ? 'away' : 'home');
      state.phase = 'play';
      announce(state, 'Back underway after the goal.');
    }
  }
  state.crowdExcite = Math.max(0, state.crowdExcite - dt * 0.25);
  return null;
}

/** Stamina: sprinting drains it, everything else lets it recover. */
export function tickStamina(player, dt) {
  if (player.sprinting) {
    player.stamina = Math.max(0, player.stamina - PLAYER.sprintDrainPerSecond * dt);
  } else {
    player.stamina = Math.min(PLAYER.staminaMax, player.stamina + PLAYER.staminaRegenPerSecond * dt);
  }
  if (player.trapCooldown > 0) player.trapCooldown -= dt;
  if (player.kickFlash > 0) player.kickFlash -= dt;
}

export function clockText(state) {
  const total = Math.max(0, Math.ceil(state.clock));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function scoreText(state) {
  return `${state.score.home} — ${state.score.away}`;
}
