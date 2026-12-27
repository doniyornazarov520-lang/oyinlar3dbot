import { useEffect, useState } from 'react';
import { DEFAULT_SETTINGS } from '../game/engine';
import type { NetGame } from '../net/client';

const T = {
  uz: { enter: 'Mafiya o’yiniga kirish', create: 'Xona yaratish', join: 'Xonaga qo’shilish', list: 'Onlayn xonalar', open: 'Ochiq xona', closed: 'Yopiq xona', code: 'Xona kodi', go: 'Kirish', start: 'O’yinni boshlash', wait: 'Xona egasi boshlashini kuting', leave: 'Chiqish', back: 'Orqaga', none: 'Hozircha ochiq xona yo’q. Xona yarating.', size: 'O’yinchilar soni', bots: 'Bo’sh o’rinlarga botlar o’tiradi', msg: 'Xabar yozing', chat: 'Chat', conn: 'Serverga ulanmoqda…', ban: 'Siz qoida buzganingiz uchun bloklandingiz', reg: 'Avval botda /start bosib ro’yxatdan o’ting', mute: 'Qoidalarga rozi bo’lmagansiz: botda /rules', nf: 'Bunday kodli xona topilmadi', full: 'Xona to’lgan', busy: 'O’yin boshlanib bo’lgan' },
  en: { enter: 'Enter the Mafia game', create: 'Create room', join: 'Join room', list: 'Online rooms', open: 'Public room', closed: 'Private room', code: 'Room code', go: 'Join', start: 'Start game', wait: 'Waiting for the host', leave: 'Leave', back: 'Back', none: 'No public rooms yet. Create one.', size: 'Players', bots: 'Bots fill empty seats', msg: 'Type a message', chat: 'Chat', conn: 'Connecting…', ban: 'You are banned for breaking the rules', reg: 'Register first: send /start to the bot', mute: 'You declined the rules: send /rules to the bot', nf: 'No room with that code', full: 'Room is full', busy: 'Game already started' },
  ru: { enter: 'Войти в игру «Мафия»', create: 'Создать комнату', join: 'Войти по коду', list: 'Онлайн-комнаты', open: 'Открытая комната', closed: 'Закрытая комната', code: 'Код комнаты', go: 'Войти', start: 'Начать игру', wait: 'Ждём хозяина комнаты', leave: 'Выйти', back: 'Назад', none: 'Открытых комнат нет. Создайте свою.', size: 'Игроков', bots: 'Свободные места займут боты', msg: 'Сообщение', chat: 'Чат', conn: 'Подключение…', ban: 'Вы заблокированы за нарушение правил', reg: 'Сначала отправьте боту /start', mute: 'Вы не приняли правила: отправьте боту /rules', nf: 'Комнаты с таким кодом нет', full: 'Комната заполнена', busy: 'Игра уже началась' },
};
const lang = (new URLSearchParams(location.search).get('l') ?? 'uz') as keyof typeof T;
const t = T[lang] ?? T.uz;

export default function Online({ game, lobby }: { game: NetGame; lobby: boolean }) {
  const [, tick] = useState(0);
  const [page, setPage] = useState<'intro' | 'menu' | 'create' | 'join' | 'list'>('intro');
  const [code, setCode] = useState('');
  const [text, setText] = useState('');
  const [show, setShow] = useState(false);
  const [size, setSize] = useState(6);
  const [chat, setChat] = useState(false);
  useEffect(() => { game.onNet = () => tick((x) => x + 1); tick((x) => x + 1); }, [game]);
  useEffect(() => { if (page !== 'list') return; const f = () => game.send({ t: 'list' }); f(); const i = setInterval(f, 3000); return () => clearInterval(i); }, [page, game]);
  const { net } = game, room = net.room;
  const join = (c: string) => game.send({ t: 'join', code: c });

  return (
    <div className="online" onKeyDown={(e) => e.stopPropagation()}>
      {room && (
        <div className="corner">
          <button aria-label={t.code} title={t.code} onClick={() => setShow(!show)}>{show ? room.code : '🔑'}</button>
          <button aria-label={t.chat} title={t.chat} onClick={() => setChat(!chat)}>💬</button>
        </div>
      )}
      {room && chat && (
        <div className="chat">
          {net.error === 'mute' && <p>{t.mute}</p>}
          <div>{net.chat.map((m, i) => <p key={i}>{m}</p>)}</div>
          <input value={text} maxLength={200} placeholder={t.msg} onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && text.trim()) { game.send({ t: 'chat', text }); setText(''); } }} />
        </div>
      )}
      {lobby && (
        <div className="panel">
          <h1>MAFIA: NIGHTFALL</h1>
          {net.error && <p role="alert">{t[net.error as 'nf' | 'full' | 'busy' | 'ban' | 'reg' | 'mute']}</p>}
          {!net.connected ? <p>{t.conn}</p> : room ? (
            <>
              <p>{room.open ? t.open : t.closed}, {room.names.length}/{room.size}</p>
              <ul>{room.names.map((n, i) => <li key={i}>{n}</li>)}</ul>
              <small>{t.bots}</small>
              {room.host ? <button className="main" onClick={() => game.start(DEFAULT_SETTINGS)}>{t.start}</button> : <p>{t.wait}</p>}
              <button onClick={() => { game.reset(); setPage('menu'); }}>{t.leave}</button>
            </>
          ) : page === 'intro' ? <button className="main" onClick={() => setPage('menu')}>{t.enter}</button> : (
            <>
              {page === 'menu' && (['create', 'join', 'list'] as const).map((p) => <button className="main" key={p} onClick={() => setPage(p)}>{t[p]}</button>)}
              {page === 'create' && (
                <>
                  <p>{t.size}</p>
                  {[6, 10].map((n) => <button key={n} aria-pressed={size === n} className={size === n ? 'main' : ''} onClick={() => setSize(n)}>{n}</button>)}
                </>
              )}
              {page === 'create' && [true, false].map((open) => <button className="main" key={String(open)} onClick={() => game.send({ t: 'create', open, size })}>{open ? t.open : t.closed}</button>)}
              {page === 'join' && (
                <>
                  <input className="code" value={code} maxLength={5} placeholder={t.code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} />
                  <button className="main" disabled={code.length < 5} onClick={() => join(code)}>{t.go}</button>
                </>
              )}
              {page === 'list' && (net.rooms.length ? net.rooms.map((r) => <button key={r.code} onClick={() => join(r.code)}><b>{r.lang.toUpperCase()}</b> {r.host} {r.count}/{r.size}</button>) : <p>{t.none}</p>)}
              {page !== 'menu' && <button onClick={() => setPage('menu')}>{t.back}</button>}
              
            </>
          )}
        </div>
      )}
    </div>
  );
}
