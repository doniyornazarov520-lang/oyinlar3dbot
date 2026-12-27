import { createHash } from 'node:crypto';
const TOKEN = process.env.BOT_TOKEN ?? '';
const URL_ = process.env.PUBLIC_URL ?? process.env.RENDER_EXTERNAL_URL ?? '';
export const SECRET = createHash('sha256').update('hook' + TOKEN).digest('hex');
const api = async (method: string, body: object) => {
  const r = await fetch(`https://api.telegram.org/bot${TOKEN}/${method}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) console.error(method, r.status, await r.text());
};
const T = {
  uz: { gender: 'Jinsingizni tanlang:', m: 'Erkak', f: 'Ayol', ask: 'O’yin ichida ko’rinadigan ismingizni yuboring.', done: 'Saqlandi. O’yinga kiring:', btn: 'Mafiya o’yinini ochish' },
  en: { gender: 'Choose your gender:', m: 'Male', f: 'Female', ask: 'Send the name other players will see.', done: 'Saved. Enter the game:', btn: 'Open Mafia game' },
  ru: { gender: 'Выберите пол:', m: 'Мужчина', f: 'Женщина', ask: 'Отправьте имя, которое увидят игроки.', done: 'Сохранено. Заходите в игру:', btn: 'Открыть игру «Мафия»' },
};
const state = new Map<number, { lang: keyof typeof T; name?: string }>();

export async function webhook(u: any) {
  const q = u.callback_query;
  if (q && q.data in T) {
    state.set(q.from.id, { lang: q.data });
    await api('answerCallbackQuery', { callback_query_id: q.id });
    return api('sendMessage', { chat_id: q.message.chat.id, text: T[q.data as keyof typeof T].ask });
  }
  const s = q ? state.get(q.from.id as number) : undefined;
  if (s?.name && (q.data === 'm' || q.data === 'f')) {
    state.delete(q.from.id);
    await api('answerCallbackQuery', { callback_query_id: q.id });
    const t = T[s.lang];
    return api('sendMessage', { chat_id: q.message.chat.id, text: t.done, reply_markup: { inline_keyboard: [[
      { text: t.btn, web_app: { url: `${URL_}/?l=${s.lang}&g=${q.data}&n=${encodeURIComponent(s.name)}` } }]] } });
  }
  const m = u.message;
  if (!m?.text || m.chat.type !== 'private') return;
  const cur = state.get(m.from.id);
  if (m.text.startsWith('/start') || !cur) {
    return api('sendMessage', { chat_id: m.chat.id, text: 'Qaysi tilda davom etamiz?\nChoose a language\nВыберите язык', reply_markup: { inline_keyboard: [[
      { text: 'O’zbek', callback_data: 'uz' }, { text: 'English', callback_data: 'en' }, { text: 'Русский', callback_data: 'ru' }]] } });
  }
  cur.name = m.text.trim().slice(0, 16);
  const t = T[cur.lang];
  return api('sendMessage', { chat_id: m.chat.id, text: t.gender, reply_markup: { inline_keyboard: [[
    { text: t.m, callback_data: 'm' }, { text: t.f, callback_data: 'f' }]] } });
}
export async function setupBot() {
  if (!TOKEN || !URL_) return console.log('Bot o’chiq: BOT_TOKEN va PUBLIC_URL berilmagan.');
  await api('setWebhook', { url: `${URL_}/telegram`, secret_token: SECRET, allowed_updates: ['message', 'callback_query'] });
}
