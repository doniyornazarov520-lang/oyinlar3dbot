import { readFile, writeFile } from 'node:fs/promises';
export type Lang = 'uz' | 'en' | 'ru';
export interface Profile { lang?: Lang; name?: string; g?: 'm' | 'f'; rules?: boolean; adult?: boolean; strikes?: number; banUntil?: number; reason?: string; admin?: boolean }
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
export const banned = (id: string | number) => (db[id]?.banUntil ?? 0) > Date.now();
export const complete = (p?: Profile) => !!(p?.lang && p.name && p.g && p.rules !== undefined);
