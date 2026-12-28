import type { Game } from './game';
// Har bir kartaning bunker uchun foydasi (0–10), DECK tartibida.
const SCORE = [
  [9, 9, 8, 6, 1, 8, 5, 7, 7, 2, 7, 4], [6, 8, 8, 7, 5, 4, 1, 8], [9, 3, 5, 3, 4, 10, 4, 3],
  [7, 8, 3, 9, 6, 4, 2, 6], [9, 10, 9, 6, 9, 8, 3, 4], [4, 1, 6, 3, 4, 4, 4, 9], [9, 2, 4, 9, 0, 9, 2, 10],
];
let deck: string[][] = [];
export const setDeck = (d: string[][]) => (deck = d);
const score = (k: number, card: string) => (SCORE[k][deck[k].indexOf(card)] ?? 5) * [1.6, 1, 1.4, 0.6, 1, 0.5, 1][k];

/** Eng foydali yopiq kartani ochadi; zaiflarini oxirigacha yashiradi. */
export function botCard(g: Game, i: number) {
  if (g.round === 1) return 0;
  const p = g.players[i];
  return p.cards.map((c, k) => ({ k, v: p.open[k] ? -99 : score(k, c) + Math.random() * 2 })).sort((a, b) => b.v - a.v)[0].k;
}
/** Boshqalar haqida faqat ochilgan kartalarga qarab fikr yuritadi (yopiqlar o'rtacha hisoblanadi). */
const worth = (g: Game, j: number) => g.players[j].cards.reduce((s, c, k) => s + (g.players[j].open[k] ? score(k, c) : 5.5), 0);
export function botVote(g: Game, i: number) {
  const others = g.players.map((p, j) => (p.alive && j !== i ? j : -1)).filter((j) => j >= 0);
  const against = (j: number) => [...g.votes.values()].filter((x) => x === j).length;
  const danger = against(i) > 0; // o'ziga ovoz tushsa, eng ko'p ovoz yig'ayotganga qo'shiladi
  return others.map((j) => ({ j, v: -worth(g, j) + against(j) * (danger ? 12 : 3) + Math.random() * 3 })).sort((a, b) => b.v - a.v)[0].j;
}
/** Vaziyatga mos gap tanlaydi (LINES raqami). */
export function botLine(g: Game, i: number) {
  const p = g.players[i], known = (k: number, max: number) => g.players.some((x, j) => j !== i && x.alive && x.open[k] && score(k, x.cards[k]) < max);
  const fit: number[] = [1, 9, 6];
  if (p.open[0] && score(0, p.cards[0]) > 10) fit.push(0, 0, 5, 8);
  if (known(2, 6)) fit.push(2, 2, 2);
  if (known(0, 7)) fit.push(3, 3);
  if (g.players.every((x) => !x.alive || !x.open[0] || x.cards[0] !== deck[0][1])) fit.push(4);
  if (p.open[1] && parseInt(p.cards[1]) < 35) fit.push(7, 7);
  return fit[Math.floor(Math.random() * fit.length)];
}
