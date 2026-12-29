import { randomInt } from 'node:crypto';
import type { WebSocket } from 'ws';
import { db, banned, complete } from '../server/db';
import { isBad, ban } from '../server/mod';
import { tellAdmins } from '../server/bot';
import { botLine } from './bots';
import { SIZE, newGame, reveal, vote, tick, view, type Game } from './game';

interface User { ws: WebSocket; id: string; name: string; talk: boolean; pid: string; g: 'm' | 'f'; room?: Room; said: number }
interface Room { code: string; open: boolean; users: User[]; game?: Game }
const rooms = new Map<string, Room>();
const send = (u: User, m: object) => u.ws.readyState === 1 && u.ws.send(JSON.stringify(m));
const BOTS = ['Aziz', 'Malika', 'Viktor', 'Nilufar', 'Rustam', 'Sevara', 'Bekzod'];

function push(r: Room) {
  r.users.forEach((u, i) => {
    const seat = r.game ? r.game.players.findIndex((p) => p.name === u.name) : i;
    send(u, { t: 'voice', talk: u.talk && (r.game?.players[seat]?.alive ?? true), me: u.pid, peers: r.users.filter((x) => x !== u).map((x) => x.pid) });
    send(u, r.game ? { t: 'game', code: r.code, g: view(r.game, seat) } : { t: 'room', code: r.code, host: i === 0, names: r.users.map((x) => x.name) });
  });
}
function leave(u: User) {
  const r = u.room;
  if (!r) return;
  u.room = undefined;
  r.users = r.users.filter((x) => x !== u);
  const p = r.game?.players.find((x) => x.name === u.name);
  if (p) p.bot = true;
  if (r.users.length) push(r); else rooms.delete(r.code);
}
function handle(u: User, m: any) {
  if (banned(u.id, 'bunker')) return send(u, { t: 'err', text: 'Siz bloklangansiz.' });
  const r = u.room;
  if (m.t === 'list') return send(u, { t: 'rooms', rooms: [...rooms.values()].filter((x) => x.open && !x.game && x.users.length < SIZE).map((x) => ({ code: x.code, host: x.users[0].name, n: x.users.length })) });
  if (!r && m.t === 'create') {
    const code = Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[randomInt(32)]).join('');
    const room: Room = { code, open: !!m.open, users: [u] };
    rooms.set(code, room); u.room = room; return push(room);
  }
  if (!r && m.t === 'join') {
    const room = rooms.get(String(m.code).toUpperCase());
    if (!room || room.game || room.users.length >= SIZE) return send(u, { t: 'err', text: 'Xona topilmadi, to‘la yoki o‘yin boshlangan.' });
    room.users.push(u); u.room = room; return push(room);
  }
  if (!r) return;
  if (m.t === 'rtc') { const to = r.users.find((x) => x.pid === m.to); if (to) send(to, { t: 'rtc', from: u.pid, data: m.data }); return; }
  if (m.t === 'leave') { leave(u); return send(u, { t: 'left' }); }
  if (m.t === 'start' && r.users[0] === u && !r.game) {
    const taken = r.users.map((x) => x.name);
    r.game = newGame([...r.users.map((x) => ({ name: x.name, bot: false, g: x.g })), ...BOTS.filter((b) => !taken.includes(b)).map((name) => ({ name, bot: true, g: (['Malika', 'Nilufar', 'Sevara'].includes(name) ? 'f' : 'm') as 'm' | 'f' }))].slice(0, SIZE));
  }
  if (m.t === 'chat') {
    const text = String(m.text).slice(0, 200);
    if (!u.talk) return send(u, { t: 'err', text: 'Qoidalarga rozi bo‘lmagansiz: botda /rules' });
    if (Date.now() - u.said < 700) return;
    u.said = Date.now();
    if (isBad(text)) { const d = ban(u.id, `bunker chat: ${text}`, 'bunker'); tellAdmins(`⛔ ${u.name}: ${d}\n${text}`); leave(u); return send(u, { t: 'err', text: `Qoida buzildi. Ban: ${d}` }); }
    return r.users.forEach((x) => send(x, { t: 'chat', text: `${u.name}: ${text}` }));
  }
  if (m.t === 'talk') return r.users.forEach((x) => send(x, { t: 'talking', name: u.name, on: !!m.on && u.talk }));
  if (r.game) {
    const i = r.game.players.findIndex((p) => p.name === u.name);
    if (m.t === 'reveal') reveal(r.game, i, Number(m.card));
    if (m.t === 'vote') vote(r.game, i, Number(m.to));
    if (m.t === 'ready' && r.game.phase === 'talk' && r.game.players[i].alive) r.game.done.add(i);
  }
  push(r);
}
export function connect(ws: WebSocket, identify: (init: string) => string | null) {
  let u: User | undefined;
  ws.on('message', (raw) => {
    try {
      const m = JSON.parse(String(raw));
      if (u) return void handle(u, m);
      if (m.t !== 'hello') return;
      const id = identify(m.init);
      if (!id) return ws.close();
      const p = db[id];
      if (process.env.BUNKER_BOT_TOKEN && !complete(p)) return ws.send(JSON.stringify({ t: 'err', text: 'Avval botda /start bosib ro‘yxatdan o‘ting.' }));
      if (process.env.BUNKER_BOT_TOKEN && !p?.adult) return ws.send(JSON.stringify({ t: 'err', text: '🔞 18+: botda /start bosib yoshingizni tasdiqlang.' }));
      u = { ws, id, name: (p?.admin ? '👑 ' : '') + (p?.name ?? 'Mehmon' + randomInt(99)), talk: p ? !!p.rules : true, pid: String(randomInt(1e12)), g: p?.g ?? 'm', said: 0 };
      if (p) (p.bots ??= {}).bunker = true;
    } catch (e) { console.error(e); }
  });
  ws.on('close', () => u && leave(u));
}
let clock = 0;
setInterval(() => {
  clock++;
  rooms.forEach((r) => {
    const g = r.game;
    if (!g || g.phase === 'end') return;
    tick(g); push(r);
    // Bahs paytida botlar navbat bilan gapiradi.
    const bots = g.players.map((p, i) => (p.bot && p.alive ? i : -1)).filter((i) => i >= 0);
    if (g.phase === 'talk' && clock % 5 === 0 && bots.length) {
      const i = bots[randomInt(bots.length)], name = g.players[i].name, line = botLine(g, i);
      r.users.forEach((u) => send(u, { t: 'say', name, line }));
    }
  });
}, 1000);
