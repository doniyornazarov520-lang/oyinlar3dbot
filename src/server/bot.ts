import { createHash } from 'node:crypto';
import { AsyncLocalStorage } from 'node:async_hooks';
import { db, profile, save, banned, complete, type Lang } from './db';
import { ban, findByName, nameError } from './mod';
const TOKEN = process.env.BOT_TOKEN ?? '';
const URL_ = process.env.PUBLIC_URL ?? process.env.RENDER_EXTERNAL_URL ?? '';
const PASS = process.env.ADMIN_PASSWORD ?? '';
export const SECRET = createHash('sha256').update('hook' + TOKEN).digest('hex');
const BUNKER = process.env.BUNKER_BOT_TOKEN ?? '';
/** Bir xil ro'yxatdan o'tish ikkala bot uchun: joriy bot shu yerda saqlanadi. */
const current = new AsyncLocalStorage<{ token: string; page: string }>();
export const bunkerHook = (u: unknown) => current.run({ token: BUNKER, page: 'bunker.html' }, () => webhook(u));
export const api = async (method: string, body: object) => {
  const r = await fetch(`https://api.telegram.org/bot${current.getStore()?.token ?? TOKEN}/${method}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) console.error(method, r.status, await r.text());
};
const say = (chat_id: number | string, text: string, keyboard?: object[][]) => api('sendMessage', { chat_id, text, ...(keyboard && { reply_markup: { inline_keyboard: keyboard } }) });
export const tellAdmins = (text: string) => Object.keys(db).filter((id) => db[id].admin).forEach((id) => void say(id, text));
export let onBan = (_id: string) => {};
export const setOnBan = (f: typeof onBan) => { onBan = f; };

const T = {
  uz: { name: 'O’yindagi ismingizni yuboring (2–16 belgi, bo’sh joysiz).', format: 'Bu ism yaroqsiz. Boshqasini yuboring.', taken: 'Bu ism band. Boshqasini yuboring.', gender: 'Jinsingiz:', m: 'Erkak', f: 'Ayol',
    rules: 'Qoidalar: so’kinish, haqorat va tahdid taqiqlanadi. Buzilsa: 1 kun, keyin 7 kun, keyin umrbod ban.\nRozi bo’lmasangiz, o’ynaysiz, lekin chat va mikrofon yopiq bo’ladi.', yes: 'Roziman', no: 'Rozi emasman', hello: 'Salom', play: 'O’yinni ochish', banned: 'Siz bloklangansiz', forever: 'umrbod' },
  en: { name: 'Send your game name (2–16 characters, no spaces).', format: 'That name is not allowed. Try another.', taken: 'That name is taken. Try another.', gender: 'Your gender:', m: 'Male', f: 'Female',
    rules: 'Rules: no swearing, insults or threats. Penalties: 1 day, then 7 days, then a permanent ban.\nIf you decline you can play, but chat and microphone stay off.', yes: 'I agree', no: 'I do not agree', hello: 'Hello', play: 'Open the game', banned: 'You are banned', forever: 'permanently' },
  ru: { name: 'Отправьте игровое имя (2–16 символов, без пробелов).', format: 'Это имя не подходит. Отправьте другое.', taken: 'Это имя занято. Отправьте другое.', gender: 'Ваш пол:', m: 'Мужчина', f: 'Женщина',
    rules: 'Правила: мат, оскорбления и угрозы запрещены. Наказание: 1 день, затем 7 дней, затем бан навсегда.\nБез согласия играть можно, но чат и микрофон будут отключены.', yes: 'Согласен', no: 'Не согласен', hello: 'Привет', play: 'Открыть игру', banned: 'Вы заблокированы', forever: 'навсегда' },
};
const AGE = {
  uz: { ask: '🔞 BUNKER: Lastlight — 18+ o’yin. Unda omon qolish, kasallik va kimni tashqarida qoldirish kabi og’ir mavzular bor. Yoshingiz 18 da yoki kattami?', y: 'Ha, 18+', n: 'Yo’q', no: '🔞 Kechirasiz, bu o’yin faqat 18 yoshdan kattalar uchun.' },
  en: { ask: '🔞 BUNKER: Lastlight is 18+. It deals with heavy themes such as survival, illness and who gets left outside. Are you 18 or older?', y: 'Yes, 18+', n: 'No', no: '🔞 Sorry, this game is for adults (18+) only.' },
  ru: { ask: '🔞 BUNKER: Lastlight — игра 18+. В ней есть тяжёлые темы: выживание, болезни и кого оставить снаружи. Вам уже есть 18?', y: 'Да, 18+', n: 'Нет', no: '🔞 Извините, игра только для взрослых (18+).' },
};
const until = (ms: number, forever: string) => (ms > 4e12 ? forever : new Date(ms + 5 * 3600_000).toISOString().slice(0, 16).replace('T', ' '));

/** Profilda nima yetishmasa, o'shani so'raydi; hammasi bor bo'lsa o'yin tugmasini beradi. */
function next(id: number) {
  const p = profile(id);
  if (!p.lang) return say(id, 'Tilni tanlang / Choose a language / Выберите язык', [[{ text: 'O’zbek', callback_data: 'uz' }, { text: 'English', callback_data: 'en' }, { text: 'Русский', callback_data: 'ru' }]]);
  const t = T[p.lang];
  if (banned(id)) return say(id, `⛔ ${t.banned}: ${until(p.banUntil!, t.forever)}`);
  // Bunker 18+: yosh bir marta so'raladi, "yo'q" javobi o'zgartirilmaydi.
  if (current.getStore()?.page === 'bunker.html' && p.adult !== true) {
    if (p.adult === false) return say(id, AGE[p.lang].no);
    return say(id, AGE[p.lang].ask, [[{ text: AGE[p.lang].y, callback_data: 'adult' }, { text: AGE[p.lang].n, callback_data: 'minor' }]]);
  }
  if (!p.name) return say(id, t.name);
  if (!p.g) return say(id, t.gender, [[{ text: t.m, callback_data: 'm' }, { text: t.f, callback_data: 'f' }]]);
  if (p.rules === undefined) return say(id, t.rules, [[{ text: t.yes, callback_data: 'yes' }, { text: t.no, callback_data: 'no' }]]);
  return say(id, `${t.hello}, ${p.name}!`, [[{ text: t.play, web_app: { url: `${URL_}/${current.getStore()?.page ?? ''}?l=${p.lang}` } }]]);
}

const tries = new Map<number, number>();
async function admin(id: number, messageId: number, cmd: string, args: string[]) {
  const p = profile(id);
  if (cmd === '/admin') {
    await api('deleteMessage', { chat_id: id, message_id: messageId }); // parol chatda qolmasin
    if ((tries.get(id) ?? 0) >= 5 || !PASS) return;
    if (args.join(' ') !== PASS) { tries.set(id, (tries.get(id) ?? 0) + 1); return say(id, 'Parol xato.'); }
    p.admin = true; save();
    return say(id, 'Admin rejimi:\n/bans\n/ban Ism kunlar sabab (0 = umrbod)\n/unban Ism\n/adult Ism (18+ ruxsat)\n/nick yangi ismingiz\n/broadcast matn\n/stats\n/logout');
  }
  if (!p.admin) return;
  if (cmd === '/logout') { p.admin = false; save(); return say(id, 'Chiqdingiz.'); }
  if (cmd === '/stats') return say(id, `Foydalanuvchilar: ${Object.values(db).filter(complete).length}`);
  if (cmd === '/bans') {
    const list = Object.keys(db).filter(banned).map((x) => `${db[x].name}: ${until(db[x].banUntil!, 'umrbod')} — ${db[x].reason}`);
    return say(id, list.join('\n').slice(0, 4000) || 'Ban yo’q.');
  }
  if (cmd === '/adult') {
    const target = findByName(args[0] ?? '');
    if (!target) return say(id, 'Bunday ism topilmadi.');
    db[target].adult = true; save();
    await say(id, '18+ ruxsat berildi.');
    return current.run({ token: BUNKER, page: 'bunker.html' }, () => next(Number(target)));
  }
  if (cmd === '/nick') {
    // faqat admin uchun: bo'sh joyli nom ham mumkin, masalan DNAZAROV STUDIO
    const name = args.join(' ').slice(0, 20), other = findByName(name);
    if (name.length < 2 || (other && other !== String(id))) return say(id, 'Ism juda qisqa yoki band.');
    p.name = name; save();
    return say(id, `Yangi ismingiz: 👑 ${name}. O'yinni yopib qayta oching.`);
  }
  if (cmd === '/ban' || cmd === '/unban') {
    const target = findByName(args[0] ?? '');
    if (!target) return say(id, 'Bunday ism topilmadi.');
    if (cmd === '/unban') { Object.assign(db[target], { banUntil: 0, strikes: 0 }); save(); return say(id, 'Bandan chiqarildi.'); }
    const d = ban(target, args.slice(2).join(' ') || 'admin qarori', Number(args[1] ?? 1) || 0);
    onBan(target);
    return say(id, `Ban: ${d}`);
  }
  if (cmd === '/broadcast' && args.length) {
    const all = Object.keys(db).filter((x) => db[x].lang);
    for (const x of all) { await say(x, args.join(' ')); await new Promise((r) => setTimeout(r, 60)); }
    return say(id, `Yuborildi: ${all.length}`);
  }
}

export async function webhook(u: any) {
  const q = u.callback_query;
  if (q) {
    const id: number = q.from.id, p = profile(id), d: string = q.data;
    await api('answerCallbackQuery', { callback_query_id: q.id });
    if (d === 'uz' || d === 'en' || d === 'ru') p.lang = d as Lang;
    else if (d === 'adult' || d === 'minor') p.adult ??= d === 'adult';
    else if (d === 'm' || d === 'f') p.g = d;
    else if (d === 'yes' || d === 'no') p.rules = d === 'yes';
    save();
    return next(id);
  }
  const m = u.message;
  if (!m?.text || m.chat.type !== 'private') return;
  const id: number = m.from.id, p = profile(id), [cmd, ...args] = m.text.trim().split(/\s+/);
  if (['/admin', '/logout', '/stats', '/bans', '/ban', '/unban', '/broadcast', '/adult', '/nick'].includes(cmd)) return admin(id, m.message_id, cmd, args);
  if (cmd === '/lang') p.lang = undefined;
  else if (cmd === '/rules') p.rules = undefined;
  else if (!cmd.startsWith('/') && p.lang && !p.name && !banned(id)) {
    const name = m.text.trim(), bad = nameError(name, String(id));
    if (bad) return say(id, T[p.lang][bad]);
    p.name = name;
  }
  save();
  return next(id);
}
export async function setupBot() {
  if (BUNKER && URL_) await current.run({ token: BUNKER, page: 'bunker.html' }, () => api('setWebhook', { url: `${URL_}/telegram-bunker`, secret_token: SECRET, allowed_updates: ['message', 'callback_query'] }));
  if (!TOKEN || !URL_) return console.log('Bot o’chiq: BOT_TOKEN va PUBLIC_URL berilmagan.');
  await api('setWebhook', { url: `${URL_}/telegram`, secret_token: SECRET, allowed_updates: ['message', 'callback_query'] });
}
