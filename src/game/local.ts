// Mahalliy simulyatsiya: serverning o'rnini bosadi. Kelajakda shu interfeysni WebSocket klienti bajaradi.
import { botNightTarget, botSpeech, botTarget } from './bots';
import { DEFAULT_SETTINGS, createGame, nextRandom, reduce, viewFor } from './engine';
import type { Action, GameState, PlayerView, Settings } from './types';

export interface Speech { id: number; text: string }
export interface Snapshot { looks?: string[]; view: PlayerView; speech: Speech | null; paused: boolean; settings: Settings }

export interface GameTransport {
  snapshot(): Snapshot;
  subscribe(fn: (s: Snapshot) => void): () => void;
  start(settings: Settings): void;
  ready(): void;
  vote(to: number | null): void;
  nightAction(to: number): void;
  accuse(to: number): void;
  setPaused(p: boolean): void;
  reset(): void;
}

export const NAMES = ['Siz', 'Viktor', 'Malika', 'Rustam', 'Nilufar', 'Don Karim'];

export class LocalGame implements GameTransport {
  private state: GameState;
  private listeners = new Set<(s: Snapshot) => void>();
  private settings: Settings = { ...DEFAULT_SETTINGS };
  private queue: { at: number; run: () => void }[] = [];
  private speech: (Speech & { until: number }) | null = null;
  private paused = false;
  private seed: number;
  private clock = 0;
  private last: Snapshot;

  constructor(seed = crypto.getRandomValues(new Uint32Array(1))[0]) {
    this.seed = seed;
    this.state = createGame(NAMES, 0, this.settings, seed);
    this.last = this.make();
  }

  names: string[] = NAMES;
  humans = new Set<number>([0]);
  viewOf = (seat: number) => ({ view: viewFor(this.state, seat), speech: this.speech && { id: this.speech.id, text: this.speech.text }, paused: false, settings: this.settings });
  play(a: Action) { this.act(a); }
  setHuman(seat: number, on: boolean) {
    if (on) this.humans.add(seat); else this.humans.delete(seat);
    this.state = { ...this.state, players: this.state.players.map((p) => ({ ...p, isBot: !this.humans.has(p.id) })) };
    this.emit();
  }

  private rand = () => { const [r, s] = nextRandom(this.seed); this.seed = s; return r; };
  private make(): Snapshot {
    return { view: viewFor(this.state, 0), speech: this.speech && { id: this.speech.id, text: this.speech.text }, paused: this.paused, settings: this.settings };
  }
  private emit() { this.last = this.make(); this.listeners.forEach((f) => f(this.last)); }
  snapshot = () => this.last;
  subscribe = (fn: (s: Snapshot) => void) => { this.listeners.add(fn); return () => void this.listeners.delete(fn); };

  private dispatch(a: Action) {
    const before = this.state.phase, round = this.state.round;
    this.state = reduce(this.state, a);
    if (this.state.phase !== before || this.state.round !== round) this.onPhase();
  }

  private at(delay: number, run: () => void) { this.queue.push({ at: this.clock + delay, run }); }

  private onPhase() {
    this.queue = [];
    this.speech = null;
    const s = this.state;
    const bots = s.players.filter((p) => p.isBot && p.alive).map((p) => p.id);
    const names = s.players.map((p) => p.name);
    if (s.phase === 'discussion') {
      // Botlar navbatma-navbat, shoshilmasdan gapiradi.
      let t = 3, i = Math.floor(this.rand() * bots.length);
      while (t < s.settings.discussion - 6 && bots.length) {
        const id = bots[i++ % bots.length];
        this.at(t, () => {
          const line = botSpeech(viewFor(this.state, id), names, this.rand);
          this.speech = { id, text: line.text, until: this.clock + 3 + line.text.length * 0.045 };
          if (line.accuse !== null) this.dispatch({ type: 'accuse', from: id, to: line.accuse });
        });
        t += 7 + this.rand() * 5;
      }
    } else if (s.phase === 'voting') {
      for (const id of bots) this.at(4 + this.rand() * Math.max(3, s.settings.voting * 0.55), () => this.dispatch({ type: 'vote', from: id, to: botTarget(viewFor(this.state, id), this.rand) }));
    } else if (s.phase === 'night') {
      for (const id of bots) this.at(4 + this.rand() * 9, () => {
        const to = botNightTarget(viewFor(this.state, id), this.rand);
        if (to !== null) this.dispatch({ type: 'night', from: id, to });
      });
    }
  }

  /** Brauzerda har kadrda chaqiriladi. */
  update(dt: number) {
    if (this.paused || this.state.phase === 'lobby' || this.state.phase === 'gameover') return;
    const sec = Math.ceil(this.state.timeLeft), before = this.state, sp = this.speech;
    this.clock += dt;
    if (this.speech && this.clock > this.speech.until) this.speech = null;
    this.dispatch({ type: 'tick', dt });
    const due = this.queue.filter((q) => q.at <= this.clock);
    this.queue = this.queue.filter((q) => q.at > this.clock);
    due.forEach((q) => q.run());
    if (due.length || sp !== this.speech || this.state.phase !== before.phase || Math.ceil(this.state.timeLeft) !== sec) this.emit();
  }

  private act(a: Action) { this.dispatch(a); this.emit(); }
  start(settings: Settings) {
    this.settings = settings;
    this.state = createGame(this.names, 0, settings, this.seed);
    this.state.players = this.state.players.map((p) => ({ ...p, isBot: !this.humans.has(p.id) }));
    this.clock = 0; this.paused = false;
    this.act({ type: 'start' });
  }
  ready() { this.act({ type: 'ready' }); }
  vote(to: number | null) { this.act({ type: 'vote', from: 0, to }); }
  nightAction(to: number) { this.act({ type: 'night', from: 0, to }); }
  accuse(to: number) { this.act({ type: 'accuse', from: 0, to }); }
  setPaused(p: boolean) { this.paused = p; this.emit(); }
  reset() { this.rand(); this.state = createGame(NAMES, 0, this.settings, this.seed); this.queue = []; this.speech = null; this.paused = false; this.emit(); }
}
