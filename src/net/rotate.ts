import type { Snapshot } from '../game/local';
/** Har bir o'yinchi o'zini 0-o'rindiqda ko'radi: barcha raqamlar unga nisbatan buriladi. */
export function rotate(s: Snapshot, me: number): Snapshot {
  const n = s.view.players.length;
  const r = (i: number) => (i - me + n) % n;
  const keys = <T,>(o: Record<number, T>, f: (x: T) => T = (x) => x) => Object.fromEntries(Object.entries(o).map(([k, x]) => [r(+k), f(x)])) as Record<number, T>;
  const opt = (x: number | null) => (x === null ? null : r(x));
  const v = s.view;
  return { ...s, looks: s.looks && s.view.players.map((_, i) => s.looks![(i + me) % n]), speech: s.speech && { ...s.speech, id: r(s.speech.id), to: s.speech.to == null ? null : r(s.speech.to) }, view: {
    ...v, me: 0, players: v.players.map((p) => ({ ...p, id: r(p.id) })).sort((a, b) => a.id - b.id),
    knownRoles: keys(v.knownRoles), votes: keys(v.votes, opt), voted: v.voted.map(r),
    myNightTarget: opt(v.myNightTarget), lastSave: opt(v.lastSave), checks: v.checks.map((c) => ({ ...c, target: r(c.target) })),
    events: v.events.map((e) => ('from' in e ? { ...e, from: r(e.from), to: opt(e.to) as number } : 'id' in e ? { ...e, id: r(e.id) } : e)),
  } };
}
