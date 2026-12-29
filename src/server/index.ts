import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createHmac, randomInt } from 'node:crypto';
import { extname, resolve, sep } from 'node:path';
import { WebSocketServer, type WebSocket } from 'ws';
import { LocalGame } from '../game/local';
import { DEFAULT_SETTINGS } from '../game/engine';
import { channelFor } from '../voice/voice';
import { rotate } from '../net/rotate';
import { webhook, setupBot, setOnBan, tellAdmins, SECRET } from './bot';
import { db, load, banned, complete, type Lang } from './db';
import { isBad, ban } from './mod';
import { bunkerHook } from './bot';
import { connect as bunker } from '../bunker/server';

const TOKEN = process.env.BOT_TOKEN ?? '';
const BOTS = ['Viktor', 'Malika', 'Rustam', 'Nilufar', 'Don Karim', 'Aziz', 'Sevara', 'Bekzod', 'Kamola'];
interface User { ws: WebSocket; id: string; name: string; g: 'm' | 'f'; lang: Lang; talk: boolean; room?: Room; said: number }
interface Room { code: string; lang: Lang; open: boolean; host: string; seats: (string | null)[]; names: string[]; game: LocalGame; looks: string[]; playing: boolean; ready: Set<number>; phase: string }
const BOT_G = ['m', 'f', 'm', 'f', 'm', 'm', 'f', 'm', 'f'] as const;
const LOOKS = { m: ['victor', 'rustam', 'don', 'self'], f: ['malika', 'nilufar'] };
const users = new Map<string, User>(), rooms = new Map<string, Room>();
const send = (u: User | undefined, m: object) => u?.ws.readyState === 1 && u.ws.send(JSON.stringify(m));
const members = (r: Room) => r.seats.flatMap((id, seat) => (id && users.get(id) ? [{ seat, u: users.get(id)! }] : []));

/** Telegram initData imzosini tekshiradi: birov boshqa odam nomidan kira olmaydi. */
function telegramId(init: string, token = TOKEN): string | null {
  const p = new URLSearchParams(init), hash = p.get('hash');
  p.delete('hash');
  const data = [...p].map(([k, v]) => `${k}=${v}`).sort().join('\n');
  const key = createHmac('sha256', 'WebAppData').update(token).digest();
  if (createHmac('sha256', key).update(data).digest('hex') !== hash || Date.now() / 1000 - Number(p.get('auth_date')) > 86400) return null;
  return String(JSON.parse(p.get('user') ?? '{}').id);
}

function lobby(r: Room) {
  const all = members(r);
  for (const { u } of all) send(u, { t: 'room', code: r.code, open: r.open, size: r.seats.length, host: r.host === u.id, playing: r.playing, talk: u.talk,
    names: all.map((m) => m.u.name), peers: all.filter((m) => m.u.id > u.id).map((m) => m.u.id) });
}
/** Kim kimni eshitadi/o'qiydi: kunduzi hamma, tunda faqat mafiya. */
function audience(r: Room, seat: number): User[] {
  const all = members(r);
  if (!r.playing) return all.map((m) => m.u);
  const v = r.game.viewOf(seat).view, ch = channelFor(v);
  if (v.phase === 'gameover') return all.map((m) => m.u);
  return ch === 'none' ? [] : all.filter((m) => ch === 'all' || r.game.viewOf(m.seat).view.myRole === 'mafia').map((m) => m.u);
}
function broadcast(r: Room) {
  if (!r.playing) return;
  for (const { seat, u } of members(r)) send(u, { t: 'snap', snap: rotate({ ...r.game.viewOf(seat), looks: r.looks }, seat), hear: u.talk ? audience(r, seat).map((x) => x.id) : [] });
}
function leave(u: User) {
  const r = u.room;
  if (!r) return;
  u.room = undefined;
  const seat = r.seats.indexOf(u.id);
  r.seats[seat] = null;
  const rest = members(r);
  if (!rest.length) return void rooms.delete(r.code);
  if (r.host === u.id) r.host = rest[0].u.id;
  if (r.playing) r.game.setHuman(seat, false);
  lobby(r);
}
function enter(u: User, r: Room) {
  const seat = r.seats.indexOf(null);
  if (r.playing) return send(u, { t: 'err', code: 'busy' });
  if (seat < 0) return send(u, { t: 'err', code: 'full' });
  r.seats[seat] = u.id; u.room = r; lobby(r);
}
function kick(id: string) {
  const u = users.get(id);
  if (!u) return;
  leave(u);
  send(u, { t: 'kick' });
}
setOnBan(kick);
function newCode() {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let c = '';
  do c = Array.from({ length: 5 }, () => abc[randomInt(abc.length)]).join(''); while (rooms.has(c));
  return c;
}

function handle(u: User, m: any) {
  const r = u.room;
  if (banned(u.id, 'mafia')) return send(u, { t: 'err', code: 'ban' });
  if (m.t === 'create' && !r) {
    const room: Room = { code: newCode(), lang: u.lang, open: !!m.open, host: u.id, seats: Array(m.size === 10 ? 10 : 6).fill(null), names: [], looks: [], game: new LocalGame(randomInt(2 ** 31)), playing: false, ready: new Set(), phase: '' };
    room.game.subscribe(() => broadcast(room));
    rooms.set(room.code, room); enter(u, room);
  } else if (m.t === 'join' && !r) {
    const room = rooms.get(String(m.code).toUpperCase());
    if (room) enter(u, room); else send(u, { t: 'err', code: 'nf' });
  } else if (m.t === 'list') {
    send(u, { t: 'rooms', rooms: [...rooms.values()].filter((x) => x.open && !x.playing && x.seats.includes(null)).map((x) => ({ code: x.code, host: users.get(x.host)?.name, count: members(x).length, lang: x.lang, size: x.seats.length })) });
  } else if (!r) return;
  else if (m.t === 'leave') leave(u);
  else if (m.t === 'start' && r.host === u.id && !r.playing) {
    let b = 0;
    const used = { m: 0, f: 0 }, gender: ('m' | 'f')[] = [];
    r.game.names = r.seats.map((id, i) => {
      if (id) { const x = users.get(id)!; gender[i] = x.g; return x.name; }
      gender[i] = BOT_G[b]; return BOTS[b++];
    });
    r.looks = gender.map((g) => LOOKS[g][used[g]++ % LOOKS[g].length]);
    r.game.humans = new Set(members(r).map((x) => x.seat));
    r.playing = true; r.game.start({ ...DEFAULT_SETTINGS, mafiaCount: r.seats.length > 6 ? 2 : 1 });
  } else if (m.t === 'chat') {
    const text = `${u.name}: ${String(m.text).slice(0, 200)}`;
    if (!u.talk) return send(u, { t: 'err', code: 'mute' });
    if (Date.now() - u.said <= 700) return;
    u.said = Date.now();
    const report = String(m.text).match(/^!(?:shikoyat|report)\s+(.+)/i);
    if (report) return tellAdmins(`⚠️ Shikoyat: ${u.name} → ${report[1].slice(0, 100)}`);
    if (isBad(String(m.text))) {
      const d = ban(u.id, `chat: ${m.text}`, 'mafia');
      tellAdmins(`⛔ ${u.name}: ${d}\n${String(m.text).slice(0, 200)}`);
      return kick(u.id);
    }
    audience(r, r.seats.indexOf(u.id)).forEach((x) => send(x, { t: 'chat', text }));
  } else if (m.t === 'rtc') {
    const to = users.get(m.to);
    if (to?.room === r) send(to, { t: 'rtc', from: u.id, data: m.data });
  } else if (m.t === 'act' && r.playing) {
    const from = r.seats.indexOf(u.id), to = m.to === null ? null : (Number(m.to) + from) % r.seats.length;
    if (m.a === 'vote') r.game.play({ type: 'vote', from, to });
    else if ((m.a === 'night' || m.a === 'accuse') && to !== null) r.game.play({ type: m.a, from, to });
    else if (m.a === 'ready') {
      // Bosqich barcha tirik odamlar tayyor bo'lgandagina o'tkaziladi.
      const v = r.game.viewOf(from).view, key = v.phase + v.round;
      if (r.phase !== key) { r.phase = key; r.ready.clear(); }
      r.ready.add(from);
      if (members(r).every((x) => r.ready.has(x.seat) || !v.players[x.seat].alive)) r.game.play({ type: 'ready' });
    }
  }
}

const root = resolve('dist');
const types: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.webp': 'image/webp' };
const http = createServer(async (req, res) => {
  try {
    if (req.method === 'POST' && (req.url === '/telegram' || req.url === '/telegram-bunker')) {
      if (req.headers['x-telegram-bot-api-secret-token'] !== SECRET) return void res.writeHead(403).end();
      let body = '';
      for await (const c of req) body += c;
      res.end();
      return void (await (req.url === '/telegram' ? webhook : bunkerHook)(JSON.parse(body)));
    }
    const path = decodeURIComponent(new URL(req.url!, 'http://x').pathname);
    const file = resolve(root, '.' + (path === '/' ? '/index.html' : path));
    if (!file.startsWith(root + sep)) throw new Error('forbidden');
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' }).end(body);
  } catch { if (!res.headersSent) res.writeHead(404).end(); }
});
const bunkerWss = new WebSocketServer({ noServer: true, maxPayload: 32_000 });
const mafiaWss = new WebSocketServer({ noServer: true, maxPayload: 32_000 });
const BT = process.env.BUNKER_BOT_TOKEN ?? '';
http.on('upgrade', (req, socket, head) => {
  if (req.url === '/ws') mafiaWss.handleUpgrade(req, socket, head, (ws) => mafiaWss.emit('connection', ws));
  else if (req.url === '/ws-bunker') bunkerWss.handleUpgrade(req, socket, head, (ws) => bunker(ws, (init) => (BT ? telegramId(init, BT) : String(randomInt(1e9)))));
  else socket.destroy();
});
mafiaWss.on('connection', (ws) => {
  let u: User | undefined;
  ws.on('message', (raw) => {
    try {
      const m = JSON.parse(String(raw));
      if (m.t === 'hello' && !u) {
        const id = TOKEN ? telegramId(m.init) : String(randomInt(1e9));
        if (!id) return ws.close();
        const old = users.get(id);
        if (old) { leave(old); old.ws.close(); }
        const p = TOKEN ? db[id] : undefined;
        if (TOKEN && !complete(p)) return ws.send(JSON.stringify({ t: 'err', code: 'reg' }));
        u = { ws, id, name: (p?.admin ? '👑 ' : '') + (p?.name ?? (String(m.name).slice(0, 16) || 'Mehmon')), g: p?.g ?? (m.g === 'f' ? 'f' : 'm'),
          lang: p?.lang ?? (m.l === 'ru' || m.l === 'en' ? m.l : 'uz'), talk: p ? !!p.rules : true, said: 0 };
        users.set(id, u);
        if (p) (p.bots ??= {}).mafia = true;
        if (banned(id, 'mafia')) send(u, { t: 'err', code: 'ban' });
      } else if (u) handle(u, m);
    } catch (e) { console.error(e); }
  });
  ws.on('close', () => { if (u && users.get(u.id) === u) { leave(u); users.delete(u.id); } });
});
let last = Date.now();
setInterval(() => {
  const now = Date.now(), dt = (now - last) / 1000;
  last = now;
  rooms.forEach((r) => r.playing && r.game.update(dt));
}, 250);
await load();
http.listen(Number(process.env.PORT ?? 4173), () => { console.log('Server: http://localhost:' + (process.env.PORT ?? 4173)); void setupBot(); });
