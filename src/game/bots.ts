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

/** Tartib public/voice/{m,f}/<raqam>.mp3 yozuvlariga mos. */
export const LINES = [
  "Menga bu odam juda shubhali ko‘rinyapti.",
  "Nega bunchalik jim o‘tiribsiz? Nimadir yashiryapsizmi?",
  "Gaplaringiz bir-biriga to‘g‘ri kelmayapti.",
  "Men shu odamni kuzatib turibman. O‘zini g‘alati tutyapti.",
  "Ovoz berishda kimni tanlashimni bilib qoldim.",
  "Shoshilmaylik, avval hammani eshitib olaylik.",
  "Kechagi tun menga ko‘p narsani o‘ylatdi.",
  "Kim nima degan bo‘lsa, eslab qolyapman.",
  "Xato qilsak, mafiya yutadi. Yaxshilab o‘ylang.",
  "Men mafiya emasman, bunga aminman.",
  "Meni ayblash oson, lekin dalilingiz qani?",
  "Menda jiddiy asos bor. Unga qarshi ovoz bering!",
];

export function botSpeech(v: PlayerView, _names: string[], rand: Rand): { text: string; clip: number; accuse: number | null } {
  const say = (clip: number, accuse: number | null = null) => ({ text: LINES[clip], clip, accuse });
  const pick = (from: number, count: number) => from + Math.floor(rand() * count);
  const last = [...v.events].reverse().find((e) => e.t === 'accuse' && e.round === v.round && e.to === v.me);
  if (last && rand() < 0.75) return say(pick(9, 2));
  const found = v.checks.find((c) => c.isMafia && v.players[c.target].alive);
  if (found && rand() < 0.6) return say(11, found.target);
  if (rand() < 0.3) return say(pick(5, 4));
  const t = botTarget(v, rand); // tartib muhim: tasodif ketma-ketligi saqlanadi
  return say(pick(0, 5), t);
}
