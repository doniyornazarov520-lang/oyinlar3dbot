import { T } from './i18n';
/** Jonli ovoz: o'yinchilar orasida WebRTC, server faqat tanishtiradi. Chiqarilganlar faqat eshitadi. */
export function voice(send: (m: object) => void, changed: () => void, speaking: (on: boolean) => void) {
  let meter: AudioContext | null = null, timer = 0;
  const peers = new Map<string, RTCPeerConnection>();
  let stream: MediaStream | null = null, talk = true;
  const route = () => peers.forEach((p) => p.getTransceivers().forEach((t) => void t.sender.replaceTrack(talk ? stream?.getAudioTracks()[0] ?? null : null)));
  function peer(id: string, offer: boolean) {
    let p = peers.get(id);
    if (p) return p;
    const pc = (p = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] }));
    peers.set(id, pc);
    if (offer) pc.addTransceiver('audio', { direction: 'sendrecv' });
    pc.onicecandidate = (e) => e.candidate && send({ t: 'rtc', to: id, data: { ice: e.candidate } });
    pc.onnegotiationneeded = async () => { await pc.setLocalDescription(); send({ t: 'rtc', to: id, data: { sdp: pc.localDescription } }); };
    pc.ontrack = (e) => { const a = new Audio(); a.srcObject = new MediaStream([e.track]); void a.play().catch(() => addEventListener('pointerdown', () => void a.play(), { once: true })); };
    route();
    return pc;
  }
  const close = () => { peers.forEach((p) => p.close()); peers.clear(); };
  return {
    close,
    peers(m: { talk: boolean; me: string; peers: string[] }) {
      talk = m.talk;
      peers.forEach((p, id) => { if (!m.peers.includes(id)) { p.close(); peers.delete(id); } });
      m.peers.filter((id) => m.me > id).forEach((id) => peer(id, true));
      route();
    },
    async signal(from: string, d: any) {
      const p = peer(from, false);
      try {
        if (d.ice) return void (await p.addIceCandidate(d.ice));
        await p.setRemoteDescription(d.sdp);
        if (d.sdp.type === 'offer') { p.getTransceivers()[0].direction = 'sendrecv'; await p.setLocalDescription(); send({ t: 'rtc', to: from, data: { sdp: p.localDescription } }); route(); }
      } catch (e) { console.warn('rtc', e); }
    },
    label: () => `🎙 ${T(stream ? 'Mikrofon yoqiq' : 'Mikrofon o‘chiq')}`,
    async toggle() {
      if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; }
      else try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); } catch { alert(T('Mikrofonga ruxsat berilmadi')); }
      // o'z ovoz balandligimizdan "gapiryapti" belgisi
      clearInterval(timer); void meter?.close(); meter = null; speaking(false);
      if (stream) {
        meter = new AudioContext();
        const a = meter.createAnalyser(), data = new Uint8Array(a.fftSize);
        meter.createMediaStreamSource(stream).connect(a);
        let was = false;
        timer = window.setInterval(() => {
          a.getByteTimeDomainData(data);
          const on = talk && data.some((x) => Math.abs(x - 128) > 12);
          if (on !== was) { was = on; speaking(on); }
        }, 250);
      }
      route(); changed();
    },
  };
}
