// Mikrofon: ruxsat, yoqish/o'chirish va gapirishni aniqlash (haqiqiy, mahalliy).
// Ovoz UZATILMAYDI — buning uchun signal server (WebSocket) + WebRTC kerak (docs/ARXITEKTURA.md).
import type { PlayerView } from '../game/types';

export type VoiceChannel = 'all' | 'mafia' | 'none';

/** Kim kimni eshitishi qoidasi. Server ham aynan shu funksiyani ishlatishi shart. */
export function channelFor(v: PlayerView): VoiceChannel {
  if (v.phase === 'lobby' || v.phase === 'gameover') return 'all';
  if (!v.players[v.me].alive) return 'none';
  if (v.phase === 'night') return v.myRole === 'mafia' ? 'mafia' : 'none';
  return 'all';
}

/** Kelajakdagi WebRTC qatlami shu interfeysni bajaradi. */
export interface VoiceTransport {
  readonly connected: boolean;
  setChannel(c: VoiceChannel): void;
  publish(track: MediaStreamTrack | null): void;
}
export const offlineTransport: VoiceTransport = { connected: false, setChannel: () => {}, publish: () => {} };

export type MicState = 'off' | 'requesting' | 'on' | 'denied' | 'unavailable';

export class Microphone {
  state: MicState = 'off';
  speaking = false;
  level = 0;
  onChange: () => void = () => {};
  private stream: MediaStream | null = null;
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private buf = new Float32Array(1024);
  private hold = 0;
  private noise = 0.008;
  private muted = false;

  private set(s: MicState) { this.state = s; this.onChange(); }

  async toggle() {
    if (this.state === 'on') return this.stop();
    if (this.state === 'requesting') return;
    if (!navigator.mediaDevices?.getUserMedia) return this.set('unavailable');
    this.set('requesting');
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      this.ctx = new AudioContext();
      await this.ctx.resume();
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 1024;
      this.ctx.createMediaStreamSource(this.stream).connect(this.analyser);
      this.setMuted(this.muted);
      this.set('on');
    } catch (e) {
      this.stop();
      this.set((e as DOMException).name === 'NotAllowedError' ? 'denied' : 'unavailable');
    }
  }

  setMuted(m: boolean) {
    this.muted = m;
    this.stream?.getAudioTracks().forEach((t) => (t.enabled = !m));
  }

  update(dt: number) {
    let speaking = false;
    if (this.analyser && !this.muted) {
      this.analyser.getFloatTimeDomainData(this.buf);
      let sum = 0; for (const x of this.buf) sum += x * x;
      const rms = Math.sqrt(sum / this.buf.length);
      this.level = Math.min(1, rms * 9);
      const loud = rms > Math.max(0.018, this.noise * 3);
      if (!loud) this.noise += (rms - this.noise) * Math.min(1, dt);
      this.hold = loud ? 0.35 : this.hold - dt;
      speaking = this.hold > 0;
    } else { this.level = 0; this.hold = 0; }
    if (speaking !== this.speaking) { this.speaking = speaking; this.onChange(); }
  }

  stop() {
    this.stream?.getTracks().forEach((t) => t.stop());
    void this.ctx?.close();
    this.stream = null; this.ctx = null; this.analyser = null; this.speaking = false; this.level = 0;
    this.set('off');
  }
}
