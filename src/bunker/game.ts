import { botCard, botVote, setDeck } from './bots';
export const SIZE = 8;
export const CATS = ['Kasb', 'Yosh va jins', 'Salomatlik', 'Hobbi', 'Yuk', 'Qo‘rquv', 'Sir'] as const;
export const DECK = [
  ['Jarroh', 'Agronom', 'Elektrik', 'Oshpaz', 'Blogger', 'Harbiy muhandis', 'Psixolog', 'Santexnik', 'Kimyogar', 'Aktyor', 'Veterinar', 'Haydovchi'],
  ['19, ayol', '23, erkak', '31, ayol', '38, erkak', '45, ayol', '52, erkak', '67, erkak', '27, ayol'],
  ['Mutlaqo sog‘lom', 'Qandli diabet', 'Uyqusizlik', 'Astma', 'Ko‘rish zaif', 'Kuchli immunitet', 'Changga allergiya', 'Oyog‘i jarohatlangan'],
  ['Ovchilik', 'Radio yig‘ish', 'Shaxmat', 'Bog‘dorchilik', 'Tikuvchilik', 'Alpinizm', 'Gitara', 'Qo‘ziqorin terish'],
  ['Dori qutisi', 'Urug‘lar xaltasi', 'Quyosh paneli', 'Miltiq (3 o‘q)', 'Suv filtri', 'Asboblar qutisi', 'Mushuk', 'Kitoblar sandig‘i'],
  ['Qorong‘ilik', 'Yopiq joy', 'Hasharotlar', 'Qon', 'Yolg‘izlik', 'Suv', 'Olov', 'Yo‘q'],
  ['Bunker chizmasini biladi', 'Sobiq mahbus', 'Uchta tilda gapiradi', 'Yashirin konserva bor', 'Diplomi soxta', 'Tug‘ruq qabul qila oladi', 'Uyqusida yuradi', 'Generator tuzata oladi'],
];
setDeck(DECK);
export const DISASTERS = [
  'Yadro urushi: tashqarida radiatsiya. 2 yil yer ostida yashaysiz.',
  'Noma’lum virus: havo zaharli. 14 oy chiqib bo‘lmaydi.',
  'Yangi muzlik davri: tashqarida −60°. 3 yil kutish kerak.',
  'Asteroid zarbasi: quyosh ko‘rinmaydi. 18 oy qorong‘ilik.',
];
export interface Player { name: string; bot: boolean; g: 'm' | 'f'; alive: boolean; cards: string[]; open: boolean[] }
export interface Game { players: Player[]; disaster: string; places: number; round: number; phase: 'reveal' | 'talk' | 'vote' | 'end'; left: number; done: Set<number>; votes: Map<number, number>; note: string }

const rnd = (n: number) => Math.floor(Math.random() * n);
export function newGame(names: { name: string; bot: boolean; g: 'm' | 'f' }[]): Game {
  const decks = DECK.map((d) => [...d].sort(() => Math.random() - 0.5));
  return { disaster: DISASTERS[rnd(DISASTERS.length)], places: Math.floor(names.length / 2), round: 1, phase: 'reveal', left: 40, done: new Set(), votes: new Map(), note: '',
    players: names.map((n, i) => ({ ...n, alive: true, // yosh kartasidagi jins o'yinchining jinsiga mos
    cards: decks.map((d, k) => { if (k !== 1) return d[i % d.length]; const own = DECK[1].filter((c) => c.endsWith(n.g === 'f' ? 'ayol' : 'erkak')); return own[rnd(own.length)]; }), open: CATS.map(() => false) })) };
}
/** Birinchi raundda faqat kasb ochiladi. */
export function reveal(g: Game, i: number, card: number) {
  const p = g.players[i];
  if (g.phase !== 'reveal' || !p.alive || g.done.has(i) || p.open[card] !== false || (g.round === 1 && card !== 0)) return;
  p.open[card] = true; g.done.add(i);
}
export function vote(g: Game, i: number, to: number) {
  if (g.phase === 'vote' && g.players[i].alive && g.players[to]?.alive && to !== i) { g.votes.set(i, to); g.done.add(i); }
}
function next(g: Game) {
  const alive = g.players.map((p, i) => (p.alive ? i : -1)).filter((i) => i >= 0);
  g.done = new Set();
  if (g.phase === 'reveal') {
    // ulgurmaganlar uchun karta o'zi ochiladi
    for (const i of alive) { const p = g.players[i], c = p.open.indexOf(false); if (c >= 0 && p.open.filter(Boolean).length < g.round) p.open[p.bot ? botCard(g, i) : c] = true; }
    g.phase = 'talk'; g.left = 90;
  } else if (g.phase === 'talk') { g.phase = 'vote'; g.left = 30; g.votes = new Map(); }
  else {
    const n = new Map<number, number>();
    g.votes.forEach((to) => n.set(to, (n.get(to) ?? 0) + 1));
    const max = Math.max(0, ...n.values());
    const top = max ? alive.filter((i) => n.get(i) === max) : alive;
    const out = g.players[top[rnd(top.length)]];
    out.alive = false; out.open = out.open.map(() => true);
    g.note = `${out.name} bunkerdan chiqarildi.`;
    if (alive.length - 1 <= g.places) g.phase = 'end';
    else { g.round++; g.phase = 'reveal'; g.left = 40; }
  }
}
export function tick(g: Game) {
  if (g.phase === 'end') return;
  g.players.forEach((p, i) => {
    if (!p.bot || !p.alive || g.done.has(i) || Math.random() > 0.15) return;
    if (g.phase === 'reveal') reveal(g, i, botCard(g, i));
    if (g.phase === 'vote') vote(g, i, botVote(g, i));
  });
  const humansDone = g.players.every((p, i) => !p.alive || p.bot || g.done.has(i));
  const allDone = g.players.every((p, i) => !p.alive || g.done.has(i));
  if (--g.left <= 0 || (g.phase !== 'talk' && allDone) || (g.phase === 'talk' && g.done.size && humansDone)) next(g);
}
/** Har kim faqat o'z kartalarini va boshqalarning ochilganlarini oladi. */
export const view = (g: Game, me: number) => ({ me, disaster: g.disaster, places: g.places, round: g.round, phase: g.phase, left: g.left, note: g.note, done: g.done.has(me), vote: g.votes.get(me) ?? null,
  players: g.players.map((p, i) => ({ name: p.name, g: p.g, alive: p.alive, mine: i === me ? p.open : undefined, cards: p.cards.map((c, k) => (i === me || p.open[k] || g.phase === 'end' ? c : null)) })) });
