// Sof (side-effectsiz) o'yin dvigateli. Kelajakda Node.js serverida o'zgarishsiz ishlaydi.
import type { Action, GameState, Phase, PlayerPublic, PlayerView, Role, Settings } from './types';

export const DEFAULT_SETTINGS: Settings = { discussion: 100, voting: 40, night: 35, mafiaCount: 1, revealRoleOnDeath: true };
export const ROLE_SECONDS = 30;
export const RESULT_SECONDS = 14;
export const NIGHT_MIN_SECONDS = 12;
export const VOTE_GRACE_SECONDS = 4;

/** mulberry32 — takrorlanadigan tasodif (serverda crypto urug'i beriladi). */
export function nextRandom(seed: number): [number, number] {
  const s = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, s];
}

export function createGame(names: string[], humanSeat: number, settings: Settings, seed: number): GameState {
  return {
    phase: 'lobby', round: 0, timeLeft: 0, phaseElapsed: 0,
    players: names.map((name, id): PlayerPublic => ({ id, name, alive: true, isBot: id !== humanSeat })),
    settings, roles: [], votes: {}, night: { kills: {}, save: null, checked: false },
    lastSave: null, checks: [], events: [], winner: null, rng: seed,
  };
}

function dealRoles(count: number, mafiaCount: number, seed: number): [Role[], number] {
  const deck: Role[] = [...Array<Role>(mafiaCount).fill('mafia'), 'commissar', 'doctor'];
  while (deck.length < count) deck.push('civilian');
  let s = seed;
  for (let i = deck.length - 1; i > 0; i--) {
    let r: number; [r, s] = nextRandom(s);
    const j = Math.floor(r * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return [deck, s];
}

const aliveIds = (s: GameState) => s.players.filter((p) => p.alive).map((p) => p.id);

function enter(s: GameState, phase: Phase): GameState {
  const time: Record<Phase, number> = {
    lobby: 0, roles: ROLE_SECONDS, discussion: s.settings.discussion, voting: s.settings.voting,
    voteResult: RESULT_SECONDS, night: s.settings.night, morning: RESULT_SECONDS, gameover: 0,
  };
  const n: GameState = { ...s, phase, timeLeft: time[phase], phaseElapsed: 0 };
  if (phase === 'discussion') n.round = s.round + 1;
  if (phase === 'voting') n.votes = {};
  if (phase === 'night') n.night = { kills: {}, save: null, checked: false };
  return n;
}

export function winnerOf(s: GameState): 'mafia' | 'town' | null {
  const alive = aliveIds(s);
  const mafia = alive.filter((id) => s.roles[id] === 'mafia').length;
  if (mafia === 0) return 'town';
  if (mafia >= alive.length - mafia) return 'mafia';
  return null;
}

/** Eng ko'p ovoz; tenglik yoki "o'tkazib yuborish" yetakchi bo'lsa — hech kim. */
export function tally(votes: Record<number, number | null>): number | null {
  const count = new Map<number | null, number>();
  for (const v of Object.values(votes)) count.set(v, (count.get(v) ?? 0) + 1);
  const max = Math.max(0, ...count.values());
  const top = [...count.entries()].filter(([, c]) => c === max);
  return top.length === 1 ? top[0][0] : null;
}

function kill(s: GameState, id: number, t: 'eliminated' | 'killed'): GameState {
  return {
    ...s,
    players: s.players.map((p) => (p.id === id ? { ...p, alive: false } : p)),
    events: [...s.events, { t, round: s.round, id, role: s.settings.revealRoleOnDeath ? s.roles[id] : null }],
  };
}

function finishVoting(s: GameState): GameState {
  const votes = Object.entries(s.votes).map(([from, to]) => ({ t: 'vote' as const, round: s.round, from: Number(from), to }));
  let n: GameState = { ...s, events: [...s.events, ...votes] };
  const out = tally(s.votes);
  n = out === null ? { ...n, events: [...n.events, { t: 'peaceful', round: n.round }] } : kill(n, out, 'eliminated');
  return enter(n, 'voteResult');
}

function finishNight(s: GameState): GameState {
  // Mafiya tanlovlari: ko'pchilik; teng bo'lsa o'rindiq raqami kichik mafiyaning tanlovi.
  const picks = Object.entries(s.night.kills).sort((a, b) => Number(a[0]) - Number(b[0])).map(([, to]) => to);
  const target = picks.length ? picks.reduce((best, x) => (picks.filter((y) => y === x).length > picks.filter((y) => y === best).length ? x : best), picks[0]) : null;
  let n: GameState = { ...s, lastSave: s.night.save };
  if (target === null) n = { ...n, events: [...n.events, { t: 'peaceful', round: n.round }] };
  else if (target === s.night.save) n = { ...n, events: [...n.events, { t: 'saved', round: n.round }] };
  else n = kill(n, target, 'killed');
  return enter(n, 'morning');
}

function advance(s: GameState): GameState {
  switch (s.phase) {
    case 'roles': return enter(s, 'discussion');
    case 'discussion': return enter(s, 'voting');
    case 'voting': return finishVoting(s);
    case 'night': return finishNight(s);
    case 'voteResult':
    case 'morning': {
      const winner = winnerOf(s);
      if (winner) return enter({ ...s, winner }, 'gameover');
      return enter(s, s.phase === 'voteResult' ? 'night' : 'discussion');
    }
    default: return s;
  }
}

export function canNightAct(s: GameState, from: number, to: number): boolean {
  if (s.phase !== 'night') return false;
  const a = s.players[from], b = s.players[to];
  if (!a?.alive || !b?.alive) return false;
  switch (s.roles[from]) {
    case 'mafia': return s.roles[to] !== 'mafia' && s.night.kills[from] === undefined;
    case 'doctor': return s.night.save === null && to !== s.lastSave;
    case 'commissar': return !s.night.checked && to !== from;
    default: return false;
  }
}

function nightComplete(s: GameState): boolean {
  return aliveIds(s).every((id) => {
    switch (s.roles[id]) {
      case 'mafia': return s.night.kills[id] !== undefined;
      case 'doctor': return s.night.save !== null;
      case 'commissar': return s.night.checked;
      default: return true;
    }
  });
}

export function reduce(s: GameState, a: Action): GameState {
  switch (a.type) {
    case 'start': {
      if (s.phase !== 'lobby') return s;
      const [roles, rng] = dealRoles(s.players.length, s.settings.mafiaCount, s.rng);
      return enter({ ...s, roles, rng }, 'roles');
    }
    case 'ready':
      return ['roles', 'discussion', 'voteResult', 'morning'].includes(s.phase) ? advance(s) : s;
    case 'vote': {
      if (s.phase !== 'voting' || a.from in s.votes) return s; // bir o'yinchi — bir ovoz
      if (!s.players[a.from]?.alive) return s;
      if (a.to !== null && (a.to === a.from || !s.players[a.to]?.alive)) return s;
      return { ...s, votes: { ...s.votes, [a.from]: a.to } };
    }
    case 'night': {
      if (!canNightAct(s, a.from, a.to)) return s;
      const night = { ...s.night, kills: { ...s.night.kills } };
      let checks = s.checks;
      if (s.roles[a.from] === 'mafia') night.kills[a.from] = a.to;
      else if (s.roles[a.from] === 'doctor') night.save = a.to;
      else { night.checked = true; checks = [...checks, { round: s.round, target: a.to, isMafia: s.roles[a.to] === 'mafia' }]; }
      return { ...s, night, checks };
    }
    case 'accuse': {
      if (s.phase !== 'discussion' || a.from === a.to || !s.players[a.from]?.alive || !s.players[a.to]?.alive) return s;
      return { ...s, events: [...s.events, { t: 'accuse', round: s.round, from: a.from, to: a.to }] };
    }
    case 'tick': {
      if (s.phase === 'lobby' || s.phase === 'gameover') return s;
      const n = { ...s, timeLeft: Math.max(0, s.timeLeft - a.dt), phaseElapsed: s.phaseElapsed + a.dt };
      if (n.phase === 'voting' && aliveIds(n).every((id) => id in n.votes)) n.timeLeft = Math.min(n.timeLeft, VOTE_GRACE_SECONDS);
      if (n.phase === 'night' && n.phaseElapsed >= NIGHT_MIN_SECONDS && nightComplete(n)) return advance(n);
      return n.timeLeft <= 0 ? advance(n) : n;
    }
  }
}

export function viewFor(s: GameState, me: number): PlayerView {
  const myRole = s.roles[me] ?? null;
  const known: Record<number, Role> = {};
  if (myRole) known[me] = myRole;
  s.roles.forEach((r, id) => {
    if (s.phase === 'gameover') known[id] = r;
    else if (myRole === 'mafia' && r === 'mafia') known[id] = r;
    else if (!s.players[id].alive && s.settings.revealRoleOnDeath) known[id] = r;
  });
  const myNightTarget = myRole === 'mafia' ? s.night.kills[me] ?? null : myRole === 'doctor' ? s.night.save
    : myRole === 'commissar' && s.night.checked ? s.checks[s.checks.length - 1].target : null;
  return {
    me, myRole, phase: s.phase, round: s.round, timeLeft: s.timeLeft, players: s.players, knownRoles: known,
    // Ovozlar yakunlanmaguncha kim kimga ovoz bergani sir.
    votes: s.phase === 'voting' ? (me in s.votes ? { [me]: s.votes[me] } : {}) : s.votes,
    voted: Object.keys(s.votes).map(Number), myNightTarget,
    lastSave: myRole === 'doctor' ? s.lastSave : null,
    checks: myRole === 'commissar' ? s.checks : [], events: s.events, winner: s.winner,
  };
}
