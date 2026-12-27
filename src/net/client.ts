import { LocalGame, NAMES, type GameTransport, type Snapshot } from '../game/local';
import type { Settings } from '../game/types';

export interface RoomInfo { code: string; open: boolean; size: number; host: boolean; names: string[] }
export interface Net { connected: boolean; room: RoomInfo | null; rooms: { code: string; host: string; count: number; size: number; lang: string }[]; chat: string[]; error: string }
const q = new URLSearchParams(location.search);
const tg = () => (window as any).Telegram?.WebApp;

export class NetGame implements GameTransport {
  net: Net = { connected: false, room: null, rooms: [], chat: [], error: '' };
  name = q.get('n') || tg()?.initDataUnsafe?.user?.first_name || 'Mehmon';
  private ws!: WebSocket;
  gender = q.get('g') === 'f' ? 'f' : 'm';
  private idle = new LocalGame().snapshot();
  private last: Snapshot = this.idle;
  private subs = new Set<(s: Snapshot) => void>();
  onNet = () => {};
  private player = new Audio();
  private said = '';
  /** Bot gapini jinsiga mos yozuvdan o'ynaydi; har bir bot ohangi biroz boshqacha. */
  private speak(s: Snapshot) {
    const sp = s.speech;
    const key = sp?.clip === undefined ? '' : `${sp.id}:${sp.clip}`;
    if (key === this.said) return;
    this.said = key;
    if (!sp || !key) return this.player.pause();
    const g = ['malika', 'nilufar'].includes(s.looks?.[sp.id] ?? '') ? 'f' : 'm';
    const hash = [...s.view.players[sp.id].name].reduce((h, c) => h + c.charCodeAt(0), 0);
    this.player.src = `${import.meta.env.BASE_URL}voice/${['en', 'ru'].includes(q.get('l') ?? '') ? q.get('l') + '/' : ''}${g}/${sp.clip}.mp3`;
    this.player.defaultPlaybackRate = this.player.playbackRate = [0.92, 0.96, 1, 1.05, 1.1][hash % 5];
    this.player.preservesPitch = false;
    void this.player.play().catch(() => {});
  }
  private peers = new Map<string, RTCPeerConnection>();
  private stream: MediaStream | null = null;
  private hear: string[] = [];
  private talk = true;

  constructor() {
    this.connect();
    // Telefonlar ovozni faqat birinchi teginishdan keyin ruxsat beradi.
    addEventListener('pointerdown', () => { this.player.src = `${import.meta.env.BASE_URL}voice/m/0.mp3`; this.player.muted = true; void this.player.play().then(() => { this.player.pause(); this.player.muted = false; }).catch(() => { this.player.muted = false; }); }, { once: true });
  }
  private connect() {
    this.ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
    this.ws.onopen = () => { this.net.connected = true; this.send({ t: 'hello', init: tg()?.initData ?? '', name: this.name, g: this.gender, l: q.get('l') }); this.onNet(); };
    this.ws.onclose = () => { this.net.connected = false; this.clear(); setTimeout(() => this.connect(), 2000); };
    this.ws.onmessage = (e) => this.receive(JSON.parse(e.data));
  }
  send(m: object) { if (this.ws.readyState === 1) this.ws.send(JSON.stringify(m)); }
  private push(s: Snapshot) { this.speak(s); this.last = s; this.subs.forEach((f) => f(s)); }
  private clear() {
    this.net.room = null; this.net.chat = []; this.peers.forEach((p) => p.close()); this.peers.clear();
    this.push(this.idle); this.onNet();
  }
  private receive(m: any) {
    if (m.t === 'snap') {
      NAMES.splice(0, NAMES.length, ...m.snap.view.players.map((p: any) => p.name));
      this.hear = m.hear; this.route(); this.push(m.snap);
    } else if (m.t === 'room') {
      this.net.room = m; this.net.error = ''; this.talk = m.talk; this.route();
      if (!m.playing) this.push(this.idle);
      m.peers.forEach((id: string) => this.peer(id));
    } else if (m.t === 'kick') { this.clear(); this.net.error = 'ban'; }
    else if (m.t === 'rooms') this.net.rooms = m.rooms;
    else if (m.t === 'chat') this.net.chat = [...this.net.chat, m.text].slice(-30);
    else if (m.t === 'err') this.net.error = m.code;
    else if (m.t === 'rtc') void this.signal(m.from, m.data);
    this.onNet();
  }

  // Jonli ovoz: o'yinchilar orasida to'g'ridan-to'g'ri (WebRTC), server faqat tanishtiradi.
  private peer(id: string, offer = true) {
    let p = this.peers.get(id);
    if (p) return p;
    p = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
    this.peers.set(id, p);
    if (offer) p.addTransceiver('audio', { direction: 'sendrecv' });
    const pc = p;
    p.onicecandidate = (e) => e.candidate && this.send({ t: 'rtc', to: id, data: { ice: e.candidate } });
    p.onnegotiationneeded = async () => { await pc.setLocalDescription(); this.send({ t: 'rtc', to: id, data: { sdp: pc.localDescription } }); };
    p.ontrack = (e) => { const a = new Audio(); a.autoplay = true; a.srcObject = new MediaStream([e.track]); void a.play().catch(() => addEventListener('pointerdown', () => void a.play(), { once: true })); };
    this.route();
    return p;
  }
  private async signal(from: string, d: any) {
    const p = this.peer(from, false);
    try {
      if (d.ice) await p.addIceCandidate(d.ice);
      else {
        await p.setRemoteDescription(d.sdp);
        if (d.sdp.type === 'offer') { p.getTransceivers()[0].direction = 'sendrecv'; await p.setLocalDescription(); this.send({ t: 'rtc', to: from, data: { sdp: p.localDescription } }); this.route(); }
      }
    } catch (e) { console.warn('rtc', e); }
  }
  /** Ovoz faqat eshitishga haqli o'yinchilarga yuboriladi (tunda — mafiyaga). */
  private route() {
    const track = this.talk ? this.stream?.getAudioTracks()[0] ?? null : null;
    this.peers.forEach((p, id) => p.getTransceivers().forEach((t) => void t.sender.replaceTrack(this.hear.includes(id) || !this.last.view.myRole ? track : null)));
  }
  voice(stream: MediaStream | null) { this.stream = stream; this.route(); }

  snapshot = () => this.last;
  subscribe = (fn: (s: Snapshot) => void) => { this.subs.add(fn); return () => void this.subs.delete(fn); };
  update(_dt: number) {}
  start(settings: Settings) { this.send({ t: 'start', settings }); }
  ready() { this.send({ t: 'act', a: 'ready' }); }
  vote(to: number | null) { this.send({ t: 'act', a: 'vote', to }); }
  nightAction(to: number) { this.send({ t: 'act', a: 'night', to }); }
  accuse(to: number) { this.send({ t: 'act', a: 'accuse', to }); }
  setPaused() {}
  reset() { this.send({ t: 'leave' }); this.clear(); }
}
