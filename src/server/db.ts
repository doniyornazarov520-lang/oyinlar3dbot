import { readFile, writeFile } from 'node:fs/promises';
export type Lang = 'uz' | 'en' | 'ru';
export type Game = 'mafia' | 'bunker';
export interface Ban { strikes: number; until: number; reason: string }
export interface Profile { ban?: Partial<Record<Game, Ban>>; lang?: Lang; name?: string; g?: 'm' | 'f'; rules?: boolean; user?: string; full?: string; bots?: { mafia?: boolean; bunker?: boolean }; adult?: boolean; admin?: boolean }
const { UPSTASH_REDIS_REST_URL: URL_, UPSTASH_REDIS_REST_TOKEN: KEY } = process.env;
export const db: Record<string, Profile> = {};

async function redis(cmd: string[]) {
  const r = await fetch(URL_!, { method: 'POST', headers: { authorization: `Bearer ${KEY}` }, body: JSON.stringify(cmd) });
  if (!r.ok) throw new Error('Baza: ' + r.status);
  return (await r.json() as { result: string | null }).result;
}
/** O'qib bo'lmasa server ishga tushmaydi — bo'sh baza eskisini o'chirib yubormasligi uchun. */
export async function load() {
  const raw = URL_ ? await redis(['GET', 'mafia']) : await readFile('data.json', 'utf8').catch(() => null);
  Object.assign(db, JSON.parse(raw ?? '{}'));
  // eski umumiy banlar Mafiyaga o'tkaziladi
  for (const p of Object.values(db) as any[]) if (p.banUntil) { p.ban = { mafia: { strikes: p.strikes ?? 1, until: p.banUntil, reason: p.reason ?? '' } }; delete p.banUntil; delete p.strikes; delete p.reason; }
  if (!URL_) console.warn('DIQQAT: tashqi baza yo‘q, ma’lumotlar qayta joylashda o‘chadi.');
}
let timer: NodeJS.Timeout | undefined;
export function save() {
  timer ??= setTimeout(() => {
    timer = undefined;
    const data = JSON.stringify(db);
    (URL_ ? redis(['SET', 'mafia', data]) : writeFile('data.json', data)).catch((e) => { console.error(e); save(); });
  }, 1000);
}
export const profile = (id: string | number) => (db[id] ??= {});
export const banned = (id: string | number, game: Game) => (db[id]?.ban?.[game]?.until ?? 0) > Date.now();
export const complete = (p?: Profile) => !!(p?.lang && p.name && p.g && p.rules !== undefined);
