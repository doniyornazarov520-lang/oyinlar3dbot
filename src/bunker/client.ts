import { makeScene } from './scene';
import { CATS } from './game';

const tg = (window as any).Telegram?.WebApp;
tg?.ready(); tg?.expand();
if (tg?.isVersionAtLeast?.('8.0')) tg.requestFullscreen?.();
const scene = makeScene(document.querySelector('canvas')!);
const ui = document.querySelector<HTMLDivElement>('#ui')!;
const chat = document.querySelector<HTMLDivElement>('#chat')!;
const input = chat.querySelector('input')!;
let state: any = null, rooms: any[] = [], error = '', seated = -1, hidden = false;
const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws-bunker`);
const send = (m: object) => ws.readyState === 1 && ws.send(JSON.stringify(m));
ws.onopen = () => { send({ t: 'hello', init: tg?.initData ?? '' }); render(); };
ws.onclose = () => { error = 'Aloqa uzildi. Ilovani qayta oching.'; render(); };
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.t === 'rooms') rooms = m.rooms;
  else if (m.t === 'chat') { const p = document.createElement('p'); p.textContent = m.text; chat.querySelector('div')!.append(p); p.scrollIntoView(); return; }
  else if (m.t === 'err') error = m.text;
  else { state = m.t === 'left' ? null : m; error = ''; }
  render();
};
input.onkeydown = (e) => { if (e.key === 'Enter' && input.value.trim()) { send({ t: 'chat', text: input.value }); input.value = ''; } };

/** Ismlar boshqalardan keladi: textContent ishlatiladi, HTML emas. */
function el(tag: string, text = '', onclick?: () => void, cls = '') {
  const e = document.createElement(tag); e.textContent = text; e.className = cls; if (onclick) e.onclick = onclick; return e;
}
const box = (cls: string, ...kids: HTMLElement[]) => { const e = el('div', '', undefined, cls); e.append(...kids); return e; };

function render() {
  const g = state?.g;
  chat.hidden = !state;
  ui.replaceChildren();
  if (error) ui.append(el('p', error, undefined, 'err'));
  if (!state) {
    const code = el('input') as HTMLInputElement; code.placeholder = 'Xona kodi'; code.maxLength = 5;
    ui.append(box('menu', el('h1', 'BUNKER: LASTLIGHT'), el('small', 'by DNAZAROV STUDIO'),
      el('button', 'Ochiq bunker ochish', () => send({ t: 'create', open: true })), el('button', 'Yopiq bunker ochish', () => send({ t: 'create', open: false })),
      code, el('button', 'Kod bilan kirish', () => send({ t: 'join', code: code.value })), el('button', 'Ochiq xonalarni ko‘rish', () => send({ t: 'list' })),
      ...rooms.map((r) => el('button', `${r.host} · ${r.n}/8`, () => send({ t: 'join', code: r.code })))));
    return;
  }
  if (!g) {
    ui.append(box('menu', el('h2', `Xona kodi: ${state.code}`), ...state.names.map((n: string) => el('p', n)), el('small', 'Bo‘sh o‘rinlarga botlar o‘tiradi (jami 8)'),
      state.host ? el('button', 'Boshlash', () => send({ t: 'start' })) : el('p', 'Egasi boshlashini kuting'), el('button', 'Chiqish', () => send({ t: 'leave' }))));
    return;
  }
  if (seated !== g.me) { seated = g.me; scene.seat(g.me); }
  scene.alive(g.players.map((p: any) => p.alive));
  const me = g.players[g.me];
  const title: any = { reveal: g.round === 1 ? 'Kasbingizni oching' : 'Bitta karta oching', talk: 'Bahs: kim bunkerga kerak?', vote: 'Kim tashqarida qoladi?', end: 'Bunker eshigi yopildi' };
  ui.append(box('top', el('b', `${g.round}-raund · ${title[g.phase]} · ${g.phase === 'end' ? '' : g.left + 's'}`), el('small', `${g.disaster} Joy: ${g.places} ta. ${g.note}`)));
  ui.append(box('list', el('button', hidden ? 'Ro‘yxat' : 'Yashirish', () => { hidden = !hidden; render(); }),
    ...(hidden ? [] : g.players.map((p: any, i: number) => box(p.alive ? 'row' : 'row out',
      el('b', `${p.name}${i === g.me ? ' (siz)' : ''}`), el('small', p.cards.filter((c: string | null, k: number) => c && (i !== g.me || p.mine[k])).join(' · ') || '—'),
      ...(g.phase === 'vote' && me.alive && p.alive && i !== g.me ? [el('button', g.vote === i ? '✔' : 'Chiqarish', () => send({ t: 'vote', to: i }))] : []))))));
  ui.append(box('cards', ...me.cards.map((c: string, k: number) => {
    const can = g.phase === 'reveal' && me.alive && !g.done && !me.mine[k] && (g.round > 1 || k === 0);
    const b = el('button', '', can ? () => send({ t: 'reveal', card: k }) : undefined, `card${me.mine[k] ? ' shown' : ''}${can ? ' can' : ''}`);
    b.append(el('small', CATS[k]), el('b', c)); return b;
  }), ...(g.phase === 'talk' && me.alive && !g.done ? [el('button', 'Ovozga o‘tish', () => send({ t: 'ready' }))] : []),
    ...(g.phase === 'end' ? [el('button', 'Menyuga', () => send({ t: 'leave' }))] : [])));
}
