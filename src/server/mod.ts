import { db, profile, save, type Game } from './db';
// Faqat so'z boshidan va aniq shakllar tekshiriladi: oddiy so'zlar ban bo'lib ketmasligi kerak.
const BAD = [
  /^(jalab|qanjiq|qo?toq|dalbayob|gandon)/, /^sik(ay|aman|ib|ish|tir|ti$)/, /^am(ingni|ingga)/,
  /^(хуй|хуя|хуе[^ж]|хуё|пизд|бляд|блят|бля$|ебат|ебан|ёбан|заеб|наеб|долбо[её]б|мудак|пидор|пидар|гандон|сука$|суки$|сучар)/,
  /^(suka|blyat|blya|pizd|xuy|huy)$/,
  /^(fuck|motherfuck|shit(ty|head)?$|bitch|asshole|cunt|nigger|faggot|dickhead)/,
];
export const isBad = (text: string) => text.toLowerCase().replace(/[’‘ʻʼ'`*._-]/g, '').split(/[^\p{L}]+/u).some((w) => BAD.some((r) => r.test(w)));

const DAY = 86_400_000, FOREVER = 4_102_444_800_000;
export function ban(id: string, reason: string, game: Game, days?: number) {
  const p = profile(id);
  const strikes = (p.ban?.[game]?.strikes ?? 0) + 1;
  const d = days ?? [1, 7, 0][Math.min(strikes, 3) - 1];
  (p.ban ??= {})[game] = { strikes, until: d ? Date.now() + d * DAY : FOREVER, reason: reason.slice(0, 200) };
  save();
  return d ? `${d} kun` : 'umrbod';
}
export const key = (name: string) => name.toLowerCase().replace(/[’‘ʻʼ'`_-]/g, '');
export const findByName = (name: string) => Object.keys(db).find((id) => db[id].name && key(db[id].name!) === key(name));
const RESERVED = ['viktor', 'malika', 'rustam', 'nilufar', 'donkarim', 'aziz', 'sevara', 'bekzod', 'kamola', 'mehmon', 'admin'];
export function nameError(name: string, id: string): 'format' | 'taken' | null {
  if (!/^[\p{L}\p{N}_’ʻ'-]{2,16}$/u.test(name) || isBad(name)) return 'format';
  if (key(name).includes('dnazarov')) return 'taken'; // muallif nomi
  const other = findByName(name);
  return RESERVED.includes(key(name)) || (other && other !== id) ? 'taken' : null;
}
