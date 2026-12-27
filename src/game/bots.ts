// Botlar faqat PlayerView (ya'ni oddiy o'yinchi ko'radigan ma'lumot) bilan o'ynaydi.
import type { PlayerView } from './types';

type Rand = () => number;

function pickWeighted(ids: number[], weight: (id: number) => number, rand: Rand): number {
  const w = ids.map((id) => Math.max(0.05, weight(id)) ** 2);
  let r = rand() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < ids.length; i++) if ((r -= w[i]) <= 0) return ids[i];
  return ids[ids.length - 1];
}

/** Ochiq voqealardan shubha darajasi. */
export function suspicion(v: PlayerView, id: number): number {
  let s = 1;
  for (const e of v.events) {
    if (e.t === 'accuse') {
      if (e.to === id) s += e.from === v.me ? 0.7 : 0.35;
    } else if (e.t === 'vote' && e.from === id && e.to !== null) {
      // tinch odamga qarshi ovoz bergan — shubhaliroq; mafiyaga qarshi — ishonchliroq
      const role = v.events.find((x) => (x.t === 'eliminated' || x.t === 'killed') && x.id === e.to);
      if (role && 'role' in role && role.role) s += role.role === 'mafia' ? -0.6 : 0.4;
    } else if (e.t === 'vote' && e.to === id) s += 0.15;
  }
  return Math.max(0.1, s);
}

const others = (v: PlayerView) => v.players.filter((p) => p.alive && p.id !== v.me).map((p) => p.id);

export function botTarget(v: PlayerView, rand: Rand): number {
  let ids = others(v);
  if (v.myRole === 'mafia') ids = ids.filter((id) => v.knownRoles[id] !== 'mafia');
  if (v.myRole === 'commissar') {
    const found = v.checks.find((c) => c.isMafia && ids.includes(c.target));
    if (found) return found.target;
    const clean = new Set(v.checks.filter((c) => !c.isMafia).map((c) => c.target));
    if (ids.some((id) => !clean.has(id))) ids = ids.filter((id) => !clean.has(id));
  }
  return pickWeighted(ids, (id) => suspicion(v, id), rand);
}

export function botNightTarget(v: PlayerView, rand: Rand): number | null {
  const alive = others(v);
  if (v.myRole === 'mafia') {
    const ids = alive.filter((id) => v.knownRoles[id] !== 'mafia');
    // kam shubhali (ishonchli) o'yinchi mafiya uchun xavfliroq
    return ids.length ? pickWeighted(ids, (id) => 2.5 - suspicion(v, id), rand) : null;
  }
  if (v.myRole === 'doctor') {
    const ids = [...alive, v.me].filter((id) => id !== v.lastSave);
    return ids.length ? ids[Math.floor(rand() * ids.length)] : null;
  }
  if (v.myRole === 'commissar') {
    const unchecked = alive.filter((id) => !v.checks.some((c) => c.target === id));
    const ids = unchecked.length ? unchecked : alive;
    return ids.length ? pickWeighted(ids, (id) => suspicion(v, id), rand) : null;
  }
  return null;
}

const ACCUSE = [
  '{n}, sen juda jimsan. Bu menga yoqmayapti.',
  "Menimcha {n} nimanidir yashiryapti.",
  "{n}, ko'zlaringni olib qochyapsan. Tushuntirib ber.",
  "Mening ovozim {n} tomonga og'yapti.",
  "{n}ning gaplari bir-biriga to'g'ri kelmayapti.",
];
const NEUTRAL = [
  'Shoshilmaylik. Avval hammani eshitaylik.',
  "Tunda nima bo'lganini yaxshilab o'ylab ko'ringlar.",
  "Kim kimni himoya qilayotganiga e'tibor bering.",
  "Men tinch aholiman. Isbotim — xotirjamligim.",
];
const DEFEND = [
  "Men emasman! {n}, vaqtni behuda ketkazyapsan.",
  "{n}, menga tosh otish oson. Dalilingiz qani?",
  "Agar meni chiqarsangiz, mafiya faqat xursand bo'ladi.",
];

export function botSpeech(v: PlayerView, names: string[], rand: Rand): { text: string; accuse: number | null } {
  const fill = (list: string[], n: number) => list[Math.floor(rand() * list.length)].replace('{n}', names[n]);
  const last = [...v.events].reverse().find((e) => e.t === 'accuse' && e.round === v.round && e.to === v.me);
  if (last && last.t === 'accuse' && rand() < 0.75) return { text: fill(DEFEND, last.from), accuse: null };
  const found = v.checks.find((c) => c.isMafia && v.players[c.target].alive);
  if (found && rand() < 0.6) return { text: `Menda jiddiy asos bor: ${names[found.target]}ga qarshi ovoz bering.`, accuse: found.target };
  if (rand() < 0.3) return { text: fill(NEUTRAL, v.me), accuse: null };
  const t = botTarget(v, rand);
  return { text: fill(ACCUSE, t), accuse: t };
}
