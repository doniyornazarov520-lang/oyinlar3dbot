import { makeScene } from './scene';
import { intro } from '../intro';
import { CATS } from './game';
import { LINES } from './lines';
import { T } from './i18n';
import { voice } from './voice';

const tg = (window as any).Telegram?.WebApp;
tg?.ready(); tg?.expand();
if (tg?.isVersionAtLeast?.('8.0')) tg.requestFullscreen?.();
const scene = makeScene(document.querySelector('canvas')!);
intro(scene.ready);
const ui = document.querySelector<HTMLDivElement>('#ui')!;
const chat = document.querySelector<HTMLDivElement>('#chat')!;
const input = chat.querySelector('input')!;
// Telefonda chat tugma bilan ochiladi; yonboshlaganda ekran shu holatda qulflanadi.
const phone = matchMedia('(pointer: coarse), (max-height: 500px)');
const chatButton = document.querySelector<HTMLButtonElement>('#chatbtn')!;
let chatOpen = false;
chatButton.onclick = () => { chatOpen = !chatOpen; render(); };
const l = new URLSearchParams(location.search).get('l');
document.querySelector('#rotate p')!.textContent = l === 'en' ? 'Turn your phone sideways' : l === 'ru' ? 'Поверните телефон горизонтально' : 'Telefonni yonboshga buring';
if (tg?.isVersionAtLeast?.('8.0') && phone.matches) {
  const orient = () => (matchMedia('(orientation: landscape)').matches ? tg.lockOrientation?.() : tg.unlockOrientation?.());
  orient(); addEventListener('resize', orient);
}
let state: any = null, rooms: any[] = [], error = '', seated = -1, hidden = matchMedia('(pointer: coarse), (max-height: 500px)').matches;
const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws-bunker`);
const send = (m: object) => ws.readyState === 1 && ws.send(JSON.stringify(m));
ws.onopen = () => { send({ t: 'hello', init: tg?.initData ?? '' }); render(); };
ws.onclose = () => { error = 'Aloqa uzildi. Ilovani qayta oching.'; render(); };
const mic = voice(send, () => render(), (on) => send({ t: 'talk', on }));
const lang = new URLSearchParams(location.search).get('l') ?? 'uz';
const talking = new Set<string>();
const player = new Audio();
addEventListener('pointerdown', () => { player.muted = true; player.src = `/voice/bunker/uz/m/0.mp3`; void player.play().then(() => player.pause()).catch(() => {}).then(() => { player.muted = false; }); }, { once: true });
const sub = document.querySelector<HTMLDivElement>('#sub')!;
const names = () => scene.names(state?.g ? state.g.players.map((p: any) => (p.alive ? p.name : '')) : [], talking);
let hush = 0;
function say(name: string, line: number) {
  const seat = state?.g?.players.findIndex((p: any) => p.name === name) ?? -1;
  if (seat < 0) return;
  clearTimeout(hush); talking.clear(); talking.add(name); names();
  sub.textContent = `${name}: ${(LINES[lang] ?? LINES.uz)[line]}`; sub.hidden = false;
  player.src = `/voice/bunker/${LINES[lang] ? lang : 'uz'}/${state.g.players[seat].g}/${line}.mp3`;
  void player.play().catch(() => {});
  hush = window.setTimeout(() => { talking.delete(name); sub.hidden = true; names(); }, 4200);
}
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.t === 'voice') return mic.peers(m);
  if (m.t === 'rtc') return void mic.signal(m.from, m.data);
  if (m.t === 'left') mic.close();
  if (m.t === 'say') return say(m.name, m.line);
  if (m.t === 'talking') { if (m.on) talking.add(m.name); else talking.delete(m.name); return names(); }
  if (m.t === 'rooms') rooms = m.rooms;
  else if (m.t === 'chat') { const p = document.createElement('p'); p.textContent = m.text; chat.querySelector('div')!.append(p); p.scrollIntoView(); return; }
  else if (m.t === 'err') error = m.text;
  else { state = m.t === 'left' ? null : m; error = ''; }
  render();
};
input.placeholder = T('Xabar (Enter)');
input.onkeydown = (e) => { if (e.key === 'Enter' && input.value.trim()) { send({ t: 'chat', text: input.value }); input.value = ''; } };

/** Ismlar boshqalardan keladi: textContent ishlatiladi, HTML emas. */
function el(tag: string, text = '', onclick?: () => void, cls = '') {
  const e = document.createElement(tag); e.textContent = T(text); e.className = cls; if (onclick) e.onclick = onclick; return e;
}
const box = (cls: string, ...kids: HTMLElement[]) => { const e = el('div', '', undefined, cls); e.append(...kids); return e; };

function render() {
  const g = state?.g;
  if (!g || g.phase === 'end') { player.pause(); talking.clear(); sub.hidden = true; }
  names();
  chatButton.hidden = !state;
  chat.hidden = !state || (phone.matches && !chatOpen);
  ui.replaceChildren();
  if (error) ui.append(el('p', error, undefined, 'err'));
  if (!state) {
    const code = el('input') as HTMLInputElement; code.placeholder = T('Xona kodi'); code.maxLength = 5;
    ui.append(box('menu', el('h1', 'BUNKER: LASTLIGHT'), el('span', '18+', undefined, 'age'), el('small', '18+: faqat kattalar uchun'), el('small', 'by DNAZAROV STUDIO'),
      el('button', 'Ochiq bunker ochish', () => send({ t: 'create', open: true })), el('button', 'Yopiq bunker ochish', () => send({ t: 'create', open: false })),
      code, el('button', 'Kod bilan kirish', () => send({ t: 'join', code: code.value })), el('button', 'Ochiq xonalarni ko‘rish', () => send({ t: 'list' })),
      ...rooms.map((r) => el('button', `${r.host} · ${r.n}/8`, () => send({ t: 'join', code: r.code })))));
    return;
  }
  if (!g) {
    ui.append(box('menu', el('h2', `${T('Xona kodi')}: ${state.code}`), el('button', mic.label(), () => void mic.toggle()), ...state.names.map((n: string) => el('p', n)), el('small', 'Bo‘sh o‘rinlarga botlar o‘tiradi (jami 8)'),
      state.host ? el('button', 'Boshlash', () => send({ t: 'start' })) : el('p', 'Egasi boshlashini kuting'), el('button', 'Chiqish', () => send({ t: 'leave' }))));
    return;
  }
  if (seated !== g.me) { seated = g.me; scene.seat(g.me); }
  // Kasbi ochilgan odam shu kasb kiyimini kiyadi
  scene.dress(g.players.map((p: any) => ({ g: p.g, job: p.cards[0] && (p.mine ? p.mine[0] : true) ? p.cards[0] : null })));
  scene.alive(g.players.map((p: any) => p.alive));
  const me = g.players[g.me];
  const title: any = { reveal: g.round === 1 ? 'Kasbingizni oching' : 'Bitta karta oching', talk: 'Bahs: kim bunkerga kerak?', vote: 'Kim tashqarida qoladi?', end: 'Bunker eshigi yopildi' };
  ui.append(box('top', el('b', `${g.round} ${T('raund')} · ${T(title[g.phase])}${g.phase === 'end' ? '' : ` · ${g.left}s`}`), el('small', `${T(g.disaster)} ${T('Joy')}: ${g.places}. ${g.note.replace('bunkerdan chiqarildi.', T('bunkerdan chiqarildi.'))}`), el('button', mic.label(), () => void mic.toggle())));
  ui.append(box('list', el('button', hidden ? 'Ro‘yxat' : 'Yashirish', () => { hidden = !hidden; render(); }),
    ...(hidden ? [] : g.players.map((p: any, i: number) => box(p.alive ? 'row' : 'row out',
      el('b', `${p.name}${i === g.me ? ' ★' : ''}`), el('small', p.cards.filter((c: string | null, k: number) => c && (i !== g.me || p.mine[k])).map(T).join(' · ') || '—'),
      ...(g.phase === 'vote' && me.alive && p.alive && i !== g.me ? [el('button', g.vote === i ? '✔' : 'Chiqarish', () => send({ t: 'vote', to: i }))] : []))))));
  ui.append(box('cards', ...me.cards.map((c: string, k: number) => {
    const can = g.phase === 'reveal' && me.alive && !g.done && !me.mine[k] && (g.round > 1 || k === 0);
    const b = el('button', '', can ? () => send({ t: 'reveal', card: k }) : undefined, `card${me.mine[k] ? ' shown' : ''}${can ? ' can' : ''}`);
    b.append(el('i', ['🛠', '🧬', '❤️', '🎯', '🎒', '😨', '🤫'][k]), el('small', CATS[k]), el('b', c), el('em', me.mine[k] ? 'Ochilgan' : can ? 'Ochish' : 'Yopiq')); return b;
  }), ...(g.phase === 'talk' && me.alive && !g.done ? [el('button', 'Ovozga o‘tish', () => send({ t: 'ready' }))] : []),
    ...(g.phase === 'end' ? [el('button', 'Menyuga', () => send({ t: 'leave' }))] : [])));
}
