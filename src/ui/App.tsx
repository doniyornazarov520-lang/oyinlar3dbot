import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { canNightAct, DEFAULT_SETTINGS } from '../game/engine';
import { NAMES, type Snapshot } from '../game/local';
import { NetGame } from '../net/client';
import Online from './Online';
import { PHASE_NAME, ROLE_NAME, type PlayerView, type PublicEvent, type Settings } from '../game/types';
import { goFullscreenLandscape, store } from '../platform/platform';
import { detectQuality, MODELS, Stage, type Quality } from '../scene/stage';
import { channelFor, Microphone } from '../voice/voice';
import { Bars, Icon, ROLE_INFO } from './bits';

type QualityPref = Quality | 'auto';
interface Prefs extends Settings { quality: QualityPref }
const PREFS = 'nightfall.prefs.v1';

function eventText(e: PublicEvent): string | null {
  const role = (r: keyof typeof ROLE_NAME | null) => (r ? ` U — ${ROLE_NAME[r]} edi.` : '');
  switch (e.t) {
    case 'eliminated': return `Shahar qarori bilan ${NAMES[e.id]} o'yindan chiqarildi.${role(e.role)}`;
    case 'killed': return `Tunda ${NAMES[e.id]} halok bo'ldi.${role(e.role)}`;
    case 'saved': return "Tunda hujum bo'ldi, lekin doktor qurbonni qutqarib qoldi.";
    case 'peaceful': return "Hech kim o'yindan chiqmadi.";
    default: return null;
  }
}

function instruction(v: PlayerView): string {
  const me = v.players[v.me];
  if (!me.alive && v.phase !== 'gameover') return "Siz o'yindan chiqdingiz. Endi kuzatuvchisiz.";
  switch (v.phase) {
    case 'roles': return "KARTAM tugmasi bilan rolingizni ko'ring va «Tayyorman»ni bosing.";
    case 'discussion': return "Atrofga qarang, tinglang. O'yinchini bosib shubha bildirishingiz mumkin.";
    case 'voting': return v.voted.includes(v.me) ? 'Ovozingiz qabul qilindi. Boshqalarni kutamiz.' : 'Shubhali o\'yinchini tanlang va tasdiqlang.';
    case 'night':
      if (v.myRole === 'civilian') return 'Shahar uxlamoqda. Tong otishini kuting.';
      if (v.myNightTarget !== null) return 'Tanlov qabul qilindi. Tong otishini kuting.';
      return v.myRole === 'mafia' ? 'Qurbonni tanlang.' : v.myRole === 'doctor' ? 'Kimni qutqarasiz?' : 'Kimni tekshirasiz?';
    case 'voteResult': case 'morning': return "Natijani ko'ring va davom eting.";
    default: return '';
  }
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const labels = useRef<(HTMLDivElement | null)[]>([]);
  const meter = useRef<HTMLElement>(null);
  const game = useMemo(() => new NetGame(), []);
  const mic = useMemo(() => new Microphone(), []);
  const stageRef = useRef<Stage | null>(null);
  const [snap, setSnap] = useState<Snapshot>(game.snapshot);
  const [progress, setProgress] = useState(0);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [, setMicTick] = useState(0);
  const [prefs, setPrefs] = useState<Prefs>(() => store.get<Prefs>(PREFS, { ...DEFAULT_SETTINGS, quality: 'auto' }));
  const [card, setCard] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const [picking, setPicking] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [notice, setNotice] = useState('');
  const [portraitOk, setPortraitOk] = useState(false);

  const v = snap.view;
  const me = v.players[v.me];
  const playing = v.phase !== 'lobby' && v.phase !== 'gameover';
  const channel = channelFor(v);
  const meSpeaking = mic.speaking && channel !== 'none';

  useEffect(() => game.subscribe(setSnap), [game]);
  useEffect(() => { mic.onChange = () => setMicTick((x) => x + 1); return () => mic.stop(); }, [mic]);
  useEffect(() => { mic.setMuted(channel === 'none'); }, [channel, mic]);
  useEffect(() => { store.set(PREFS, prefs); }, [prefs]);

  useEffect(() => {
    let stage: Stage;
    try { stage = new Stage(canvasRef.current!); }
    catch { setError("Bu qurilmada WebGL ishga tushmadi. Brauzerni yangilang yoki apparat tezlashtirishni yoqing."); return; }
    stageRef.current = stage;
    stage.quality = prefs.quality === 'auto' ? detectQuality() : prefs.quality;
    stage.autoDowngrade = prefs.quality === 'auto';
    stage.onFrame = (heads, dt) => {
      game.update(Math.min(dt, 0.25));
      mic.update(dt);
      if (meter.current) meter.current.style.width = `${mic.level * 100}%`;
      heads.forEach((h, i) => {
        const el = labels.current[i]; if (!el) return;
        el.style.display = h.visible ? '' : 'none';
        el.style.transform = `translate(${h.x}px, ${h.y}px) translate(-50%, -100%)`;
      });
    };
    const base = import.meta.env.BASE_URL;
    stage.load(Object.fromEntries(MODELS.map((m) => [m, `${base}models/${m}.glb`])), setProgress)
      .then(() => { setReady(true); (window as unknown as { __nightfall: unknown }).__nightfall = { stage, game }; })
      .catch((e) => { console.error(e); setError("3D modellar yuklanmadi. Loyihani server orqali oching (README)."); });
    return () => stage.dispose();
    // sahna bir marta yaratiladi
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // bosqich o'zgarganda panellar yopiladi
  useEffect(() => { setSelected(null); setPicking(false); setListOpen(false); if (v.phase !== 'roles') setCard(false); }, [v.phase, v.round]);

  const nightRole = v.phase === 'night' && me.alive && v.myRole !== 'civilian' && v.myNightTarget === null;
  const canVote = v.phase === 'voting' && me.alive && !v.voted.includes(v.me);
  const canAccuse = v.phase === 'discussion' && me.alive;
  const targetable = useCallback((id: number) => {
    if (!v.players[id].alive) return false;
    if (v.phase === 'night') {
      if (!nightRole) return false;
      if (v.myRole === 'doctor') return id !== v.lastSave;
      return id !== v.me && !(v.myRole === 'mafia' && v.knownRoles[id] === 'mafia');
    }
    return id !== v.me && (canVote || canAccuse);
  }, [v, nightRole, canVote, canAccuse]);

  const select = useCallback((id: number) => {
    if (id !== v.me) stageRef.current?.focus(id);
    if (targetable(id)) { setSelected(id); setPicking(true); setListOpen(false); }
  }, [targetable, v.me]);

  useEffect(() => {
    const s = stageRef.current; if (!s) return;
    s.onPick = select;
    if (snap.looks) s.setLooks(snap.looks);
    s.onQuality = (q) => setNotice(`Silliqlik uchun grafika «${q === 'low' ? 'Past' : "O'rta"}» darajaga tushirildi.`);
    const awake = v.myRole === 'mafia' ? Object.entries(v.knownRoles).filter(([, r]) => r === 'mafia').map(([i]) => Number(i)) : [];
    s.apply({ alive: v.players.map((p) => p.alive), speaking: snap.speech?.id ?? null, meSpeaking, night: v.phase === 'night', awake, selected: picking ? selected : null });
  });

  useEffect(() => { if (!notice) return; const t = setTimeout(() => setNotice(''), 5000); return () => clearTimeout(t); }, [notice]);

  const toggleMic = async () => {
    if (channel === 'none') { setNotice(me.alive ? 'Tunda faqat mafiya gaplasha oladi.' : "O'yindan chiqqanlar gapira olmaydi."); return; }
    await mic.toggle();
    game.voice(mic.state === 'on' ? (mic as unknown as { stream: MediaStream }).stream : null);
    if (mic.state === 'denied') setNotice("Mikrofonga ruxsat yo'q. Brauzer sozlamalaridan yoqing (onlayn ko'rish oynasi mikrofonni bloklaydi — localhost orqali oching).");
    else if (mic.state === 'unavailable') setNotice("Mikrofon bu yerda ochilmaydi. O'yinni localhost yoki HTTPS orqali oching.");
    else if (mic.state === 'on') setNotice("Mikrofon yoqildi. Xonadagilar sizni eshitadi.");
  };

  const openVote = () => {
    if (!canVote && !nightRole) { setNotice(v.phase === 'voting' ? (me.alive ? 'Siz allaqachon ovoz bergansiz.' : "Siz o'yindan chiqqansiz.") : "Ovoz berish bosqichi hali boshlanmadi."); return; }
    setPicking((p) => !p); setSelected(null);
  };

  const confirm = () => {
    if (selected === null) return;
    if (v.phase === 'voting') game.vote(selected);
    else if (v.phase === 'night') game.nightAction(selected);
    else if (v.phase === 'discussion') { game.accuse(selected); setNotice(`Siz ${NAMES[selected]}ga shubha bildirdingiz. Boshqalar buni eslab qoladi.`); }
    setPicking(false); setSelected(null);
  };

  const startGame = () => {
    const { quality: _q, ...settings } = prefs;
    if (matchMedia('(pointer: coarse)').matches) void goFullscreenLandscape();
    game.start(settings);
  };

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.repeat || !ready) return;
      if (e.code === 'Escape') { setCard(false); setSettingsOpen(false); setPicking(false); setSelected(null); }
      else if (e.code === 'KeyK' && playing) setCard((c) => !c);
      else if (e.code === 'KeyV' && playing) openVote();
      else if (e.code === 'KeyM') void toggleMic();
      else if (e.code === 'Enter' && picking) confirm();
      else if (/^Digit[1-5]$/.test(e.code) && playing) select(Number(e.code.slice(5)));
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  });

  const setQuality = (q: QualityPref) => {
    setPrefs({ ...prefs, quality: q });
    const s = stageRef.current; if (!s) return;
    s.autoDowngrade = q === 'auto';
    s.setQuality(q === 'auto' ? detectQuality() : q);
  };

  const total = v.phase === 'night' ? snap.settings.night : v.phase === 'voting' ? snap.settings.voting : v.phase === 'discussion' ? snap.settings.discussion : v.phase === 'roles' ? 30 : 14;
  const frac = playing ? Math.max(0, Math.min(1, v.timeLeft / total)) : 0;
  const secs = Math.ceil(v.timeLeft);
  const results = v.events.filter((e) => e.round === v.round && (v.phase === 'morning' ? e.t === 'killed' || e.t === 'saved' || (e.t === 'peaceful') : e.t === 'eliminated' || e.t === 'peaceful'));
  const result = results[results.length - 1];
  const myVotes = v.events.filter((e) => e.t === 'vote' && e.round === v.round) as Extract<PublicEvent, { t: 'vote' }>[];
  const lastCheck = v.checks[v.checks.length - 1];
  const verb = v.phase === 'voting' ? 'ga ovoz beraman' : v.phase === 'discussion' ? 'dan shubhalanaman' : v.myRole === 'mafia' ? "ni yo'q qilish" : v.myRole === 'doctor' ? 'ni qutqarish' : 'ni tekshirish';

  return (
    <div className={`game phase-${v.phase}`}>
      <canvas ref={canvasRef} aria-label="3D Mafia xonasi" />
      <div className="vignette" />

      <div className="labels">
        {v.players.map((p) => (
          <div key={p.id} ref={(el) => { labels.current[p.id] = el; }} className={`label ${p.alive ? '' : 'dead'} ${snap.speech?.id === p.id ? 'talking' : ''} ${picking && selected === p.id ? 'picked' : ''}`} style={{ display: 'none' }}>
            {snap.speech?.id === p.id && <Bars />}
            <b>{p.name}</b>
            {!p.alive && <small>chiqdi</small>}
            {p.alive && v.knownRoles[p.id] === 'mafia' && p.id !== v.me && <small className="red">mafia</small>}
          </div>
        ))}
      </div>

      <header className="top">
        <div className="logo">MAFIA<span>NIGHTFALL</span></div>
        <div className="chips">
          <div><small>Bosqich</small><b>{PHASE_NAME[v.phase]}{v.round > 0 && ` · ${v.round}-raund`}</b></div>
          <div className="opt"><small>Xona</small><b>Mahalliy · botlar bilan</b></div>
          <div><small>Tirik</small><b>{v.players.filter((p) => p.alive).length} / {v.players.length}</b></div>
        </div>
        <div className="tools">
          <button className="icon only-compact" onClick={() => setListOpen((o) => !o)} aria-label="O'yinchilar"><Icon name="users" /></button>
          <button className="icon" onClick={() => setSettingsOpen(true)} aria-label="Sozlamalar"><Icon name="gear" /></button>
        </div>
      </header>

      {ready && (
        <aside className={`players panel ${listOpen ? 'open' : ''}`}>
          <h3>O'yinchilar</h3>
          {v.players.map((p) => (
            <button key={p.id} className={`row ${p.alive ? '' : 'dead'}`} onClick={() => select(p.id)}>
              <span className="num">{p.id === v.me ? '★' : p.id}</span>
              <span className="name">{p.name}</span>
              {(snap.speech?.id === p.id || (p.id === v.me && meSpeaking)) ? <Bars /> : (
                <span className="status">{!p.alive ? (v.knownRoles[p.id] ? ROLE_NAME[v.knownRoles[p.id]] : 'chiqdi') : v.phase === 'voting' && v.voted.includes(p.id) ? 'ovoz berdi' : v.phase === 'gameover' ? ROLE_NAME[v.knownRoles[p.id]] : 'tirik'}</span>
              )}
            </button>
          ))}
        </aside>
      )}

      {playing && (
        <aside className="timer panel">
          <div className={`ring ${secs <= 10 ? 'urgent' : ''}`} style={{ background: `conic-gradient(var(--gold) ${frac * 360}deg, #ffffff14 0)` }}>
            <div>{Math.floor(secs / 60)}:{String(secs % 60).padStart(2, '0')}</div>
          </div>
          <h3>{PHASE_NAME[v.phase]}</h3>
          <p>{instruction(v)}</p>
        </aside>
      )}

      {snap.speech?.text && <div className="subtitle"><b>{NAMES[snap.speech.id]}:</b> {snap.speech.text}</div>}
      {notice && <div className="notice" role="status">{notice}</div>}

      {v.phase === 'night' && lastCheck && lastCheck.round === v.round && (
        <div className="banner small">Tekshiruv: <b>{NAMES[lastCheck.target]}</b> — {lastCheck.isMafia ? <b className="red">MAFIA!</b> : 'mafia emas.'}</div>
      )}
      {(v.phase === 'voteResult' || v.phase === 'morning') && result && (
        <div className="banner">
          <h2>{v.phase === 'morning' ? 'Tong otdi' : 'Ovoz natijasi'}</h2>
          <p>{eventText(result)}</p>
          {v.phase === 'voteResult' && (
            <ul>{myVotes.map((e) => <li key={e.from}>{NAMES[e.from]} → {e.to === null ? "o'tkazib yubordi" : NAMES[e.to]}</li>)}</ul>
          )}
          <button className="primary" onClick={() => game.ready()}>Davom etish</button>
        </div>
      )}
      {v.phase === 'gameover' && (
        <div className="banner">
          <h2>{v.winner === 'town' ? "Shahar g'alaba qozondi" : "Mafiya g'alaba qozondi"}</h2>
          <p>{(v.winner === 'mafia') === (v.myRole === 'mafia') ? 'Siz yutdingiz!' : 'Siz yutqazdingiz.'}</p>
          <ul>{v.players.map((p) => <li key={p.id}>{p.name} — {ROLE_NAME[v.knownRoles[p.id]]}</li>)}</ul>
          <button className="primary" onClick={() => game.reset()}>Yangi o'yin</button>
        </div>
      )}

      {picking && (
        <div className="picker panel">
          <div className="targets">
            {v.players.filter((p) => targetable(p.id)).map((p) => (
              <button key={p.id} className={selected === p.id ? 'on' : ''} onClick={() => select(p.id)}>{p.name}</button>
            ))}
          </div>
          <div className="actions">
            <button className="ghost" onClick={() => { setPicking(false); setSelected(null); }}>Bekor qilish</button>
            {v.phase === 'voting' && <button className="ghost" onClick={() => { game.vote(null); setPicking(false); }}>O'tkazib yuborish</button>}
            <button className="primary" disabled={selected === null} onClick={confirm}>{selected === null ? "O'yinchini tanlang" : `${NAMES[selected]}${verb}`}</button>
          </div>
        </div>
      )}

      {playing && !picking && (
        <nav className="bottom">
          <button onClick={() => setCard(true)}><Icon name="card" /><span>KARTAM</span></button>
          <button className={canVote || nightRole ? 'hot' : 'off'} onClick={openVote}><Icon name={v.phase === 'night' ? 'moon' : 'vote'} /><span>{v.phase === 'night' && v.myRole !== 'civilian' ? 'HARAKAT' : 'OVOZ BERISH'}</span></button>
          <button className={mic.state === 'on' && channel !== 'none' ? 'live' : ''} onClick={() => void toggleMic()}>
            <Icon name={mic.state === 'on' && channel !== 'none' ? 'mic' : 'micOff'} />
            <span>{mic.state === 'requesting' ? 'KUTILMOQDA' : mic.state === 'on' ? (channel === 'none' ? 'BLOKLANGAN' : 'YOQIQ') : 'MIKROFON'}</span>
            <em><i ref={meter as React.RefObject<HTMLElement>} /></em>
          </button>
          {canAccuse && <button onClick={() => { setPicking(true); setSelected(null); }}><Icon name="point" /><span>SHUBHA</span></button>}
          {(v.phase === 'roles' || (v.phase === 'discussion')) && <button className="go" onClick={() => game.ready()}><Icon name="next" /><span>{v.phase === 'roles' ? 'TAYYORMAN' : 'OVOZGA O\'TISH'}</span></button>}
        </nav>
      )}
      {playing && <div className="voice-note">Ovoz serveri ulanmagan — mikrofon faqat shu qurilmada ishlaydi{channel === 'mafia' ? ' · kanal: mafiya' : ''}</div>}

      {card && v.myRole && (
        <div className="modal" onClick={() => setCard(false)}>
          <div className="card" style={{ '--role': ROLE_INFO[v.myRole].color } as React.CSSProperties} onClick={(e) => e.stopPropagation()}>
            <div className="face back-face">N</div>
            <div className="face front">
              <small>Sizning maxfiy rolingiz</small>
              <svg viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round">{ROLE_INFO[v.myRole].icon}</svg>
              <h2>{ROLE_NAME[v.myRole]}</h2>
              <p>{ROLE_INFO[v.myRole].desc}</p>
              {v.myRole === 'mafia' && snap.settings.mafiaCount === 2 && <p>Sherigingiz: {v.players.filter((p) => p.id !== v.me && v.knownRoles[p.id] === 'mafia').map((p) => p.name).join(', ')}</p>}
              {v.checks.length > 0 && <p>{v.checks.map((c) => `${NAMES[c.target]}: ${c.isMafia ? 'MAFIA' : 'toza'}`).join(' · ')}</p>}
              <button className="primary" onClick={() => setCard(false)}>Yashirish</button>
            </div>
          </div>
        </div>
      )}

      {settingsOpen && (
        <div className="modal" onClick={() => setSettingsOpen(false)}>
          <div className="settings panel" onClick={(e) => e.stopPropagation()}>
            <h2>Sozlamalar</h2>
            {([['discussion', 'Muhokama', 60, 180], ['voting', 'Ovoz berish', 20, 60], ['night', 'Tun', 20, 60]] as const).map(([k, name, min, max]) => (
              <label key={k}><span>{name}: <b>{prefs[k]} s</b></span><input type="range" min={min} max={max} step={5} value={prefs[k]} onChange={(e) => setPrefs({ ...prefs, [k]: Number(e.target.value) })} /></label>
            ))}
            <label><span>Mafiya soni</span><select value={prefs.mafiaCount} onChange={(e) => setPrefs({ ...prefs, mafiaCount: Number(e.target.value) as 1 | 2 })}><option value={1}>1</option><option value={2}>2</option></select></label>
            <label><span>Chiqqanning roli ochilsin</span><input type="checkbox" checked={prefs.revealRoleOnDeath} onChange={(e) => setPrefs({ ...prefs, revealRoleOnDeath: e.target.checked })} /></label>
            <label><span>Grafika</span><select value={prefs.quality} onChange={(e) => setQuality(e.target.value as QualityPref)}><option value="auto">Avto</option><option value="high">Yuqori</option><option value="medium">O'rta</option><option value="low">Past</option></select></label>
            {playing && <p className="hint">Vaqt va rol sozlamalari keyingi o'yindan kuchga kiradi.</p>}
            <div className="actions">
              {playing && <button className="ghost" onClick={() => { game.reset(); setSettingsOpen(false); }}>O'yinni tugatish</button>}
              <button className="primary" onClick={() => setSettingsOpen(false)}>Tayyor</button>
            </div>
          </div>
        </div>
      )}

      {ready && <Online game={game} lobby={v.phase === 'lobby' && !settingsOpen} />}

      {!ready && <div className="loading">{error ? <p>{error}</p> : <><div className="logo big">MAFIA<span>NIGHTFALL</span></div><div className="bar"><i style={{ width: `${progress * 100}%` }} /></div><p>Xona tayyorlanmoqda…</p></>}</div>}

      {!portraitOk && (
        <div className="rotate">
          <p>Telefonni gorizontal holatga buring</p>
          <button className="ghost" onClick={() => setPortraitOk(true)}>Vertikal davom etish</button>
        </div>
      )}
    </div>
  );
}
