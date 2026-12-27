import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, createGame, reduce, tally, viewFor } from '../src/game/engine';
import { LocalGame } from '../src/game/local';
import type { GameState } from '../src/game/types';

const names = ['a', 'b', 'c', 'd', 'e', 'f'];
const started = (seed = 1) => reduce(createGame(names, 0, DEFAULT_SETTINGS, seed), { type: 'start' });
const toVoting = (s: GameState) => reduce(reduce(s, { type: 'ready' }), { type: 'ready' });

describe('dvigatel', () => {
  it('rollar to\'g\'ri taqsimlanadi', () => {
    for (let seed = 0; seed < 50; seed++) {
      const r = [...started(seed).roles].sort();
      expect(r).toEqual(['civilian', 'civilian', 'civilian', 'commissar', 'doctor', 'mafia']);
    }
  });
  it('bir o\'yinchi faqat bir marta ovoz beradi; o\'ziga ovoz bera olmaydi', () => {
    let s = toVoting(started());
    s = reduce(s, { type: 'vote', from: 0, to: 0 });
    expect(s.votes).toEqual({});
    s = reduce(s, { type: 'vote', from: 0, to: 1 });
    s = reduce(s, { type: 'vote', from: 0, to: 2 });
    expect(s.votes).toEqual({ 0: 1 });
  });
  it('tenglikda hech kim chiqmaydi', () => {
    expect(tally({ 0: 1, 1: 0 })).toBeNull();
    expect(tally({ 0: 1, 2: 1, 1: 0 })).toBe(1);
    expect(tally({ 0: null, 1: null, 2: 1 })).toBeNull();
  });
  it('begona rollar va ovozlar oshkor bo\'lmaydi', () => {
    let s = toVoting(started());
    s = reduce(s, { type: 'vote', from: 1, to: 2 });
    for (let me = 0; me < 6; me++) {
      const v = viewFor(s, me);
      expect(Object.keys(v.knownRoles)).toEqual([String(me)]);
      if (me !== 1) expect(v.votes).toEqual({});
    }
  });
  it('doktor qutqaradi', () => {
    let s = toVoting(started(3));
    s = reduce(s, { type: 'tick', dt: 999 });       // ovozsiz yakun
    s = reduce(s, { type: 'ready' });               // tun
    expect(s.phase).toBe('night');
    const mafia = s.roles.indexOf('mafia'), doc = s.roles.indexOf('doctor'), civ = s.roles.indexOf('civilian');
    s = reduce(s, { type: 'night', from: mafia, to: civ });
    s = reduce(s, { type: 'night', from: doc, to: civ });
    s = reduce(s, { type: 'tick', dt: 999 });
    expect(s.players[civ].alive).toBe(true);
    expect(s.events.at(-1)?.t).toBe('saved');
  });
  it('300 ta to\'liq bot o\'yini doim yakunlanadi', () => {
    const winners = new Set<string>();
    for (let seed = 1; seed <= 300; seed++) {
      const g = new LocalGame(seed);
      g.start({ ...DEFAULT_SETTINGS, mafiaCount: seed % 2 ? 1 : 2 });
      for (let i = 0; i < 4000 && g.snapshot().view.phase !== 'gameover'; i++) g.update(1);
      expect(g.snapshot().view.phase).toBe('gameover');
      winners.add(g.snapshot().view.winner!);
    }
    expect(winners.size).toBe(2);
  });
});
