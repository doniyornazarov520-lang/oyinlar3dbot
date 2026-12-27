// 3D sahna: birinchi shaxs kamerasi, yorug'lik, personajlar, sifat darajalari.
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { Character, addFedora } from './character';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { buildRoom, seatPosition, setSeats, SEATS, SEAT_RADIUS, type Room } from './room';

export type Quality = 'low' | 'medium' | 'high';
export const MODELS = ['self', 'victor', 'malika', 'rustam', 'nilufar', 'don'];

export function detectQuality(): Quality {
  const mobile = matchMedia('(pointer: coarse)').matches;
  const weak = (navigator.hardwareConcurrency ?? 8) <= 4 || ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 4;
  return mobile ? (weak ? 'low' : 'medium') : weak ? 'medium' : 'high';
}

export interface StageState {
  alive: boolean[];
  speaking: number | null;
  meSpeaking: boolean;
  night: boolean;
  awake: number[];
  selected: number | null;
}

const YAW_LIMIT = THREE.MathUtils.degToRad(100);
const PITCH_MIN = THREE.MathUtils.degToRad(-48);
const PITCH_MAX = THREE.MathUtils.degToRad(20);
const EYE = new THREE.Vector3(0, 1.26, 1.34); // z stol kattaligiga qarab o'zgaradi

export class Stage {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(62, 1, 0.05, 30);
  private composer: EffectComposer | null = null;
  private room!: Room;
  private characters: Character[] = [];
  private key!: THREE.SpotLight;
  private ambient!: THREE.HemisphereLight;
  private fill!: THREE.PointLight;
  private marker!: THREE.Mesh;
  private yaw = 0; private pitch = -0.16;
  private goalYaw = 0; private goalPitch = -0.16;
  private keys = new Set<string>();
  private nightMix = 0;
  private clock = new THREE.Timer();
  private slow = 0; private frames = 0;
  private hits: THREE.Mesh[] = [];
  private state: StageState = { alive: [true, true, true, true, true, true], speaking: null, meSpeaking: false, night: false, awake: [], selected: null };
  private cleanup: (() => void)[] = [];
  quality: Quality = 'high';
  // Telefon rejimi: ko'rinish saqlanadi, lekin har kadrdagi hisob ancha kamayadi.
  private mobile = matchMedia('(pointer: coarse)').matches;
  private scale = 1.25;
  private lastDraw = 0; private shadowAt = 0; private sum = 0; private count = 0;

  /** Har bir nuqtaviy chiroq har bir pikselda hisoblanadi — telefonda faqat stol va kamin qoladi,
   *  qolganlarining o'rniga arzon yorug' halqa qo'yiladi. */
  private lighten() {
    if (!this.mobile) return;
    const off: THREE.PointLight[] = [];
    this.room.group.traverse((o) => { if (o instanceof THREE.PointLight && o.distance !== 5) off.push(o); });
    const map = this.room.flames[0].sprite.material.map;
    for (const l of off) {
      l.visible = false;
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: l.color, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }));
      halo.position.copy(l.position).multiplyScalar(0.98); halo.scale.setScalar(l.distance < 4 ? 0.7 : 1.5);
      this.room.group.add(halo);
    }
  }
  onPick: (seat: number) => void = () => {};
  onFrame: (heads: { x: number; y: number; visible: boolean }[], dt: number) => void = () => {};
  onQuality: (q: Quality) => void = () => {};

  private gltfs: GLTF[] = [];
  private looks: string[] = [...MODELS];

  /** O'rindiqlardagi personajlarni o'yinchilarning jinsiga qarab almashtiradi. */
  setLooks(looks: string[]) {
    if (!this.gltfs.length) return;
    if (looks.length !== SEATS) return this.rebuild(looks);
    looks.forEach((id, seat) => { if (this.looks[seat] !== id) { this.looks[seat] = id; this.seatCharacter(seat); } });
  }

  /** O'rinlar soni o'zgarsa, xona, stol va personajlar qaytadan quriladi. */
  private rebuild(looks: string[]) {
    this.scene.remove(this.room.group, ...this.characters.map((c) => c.root), ...this.hits);
    this.characters = []; this.hits = [];
    setSeats(looks.length);
    EYE.z = SEAT_RADIUS - 0.12;
    this.room = buildRoom();
    this.scene.add(this.room.group);
    this.lighten();
    this.looks = [...looks];
    this.seatAll();
    this.setQuality(this.quality);
  }

  private seatAll() {
    this.looks.forEach((_, seat) => {
      this.seatCharacter(seat);
      if (seat === 0) return;
      const hit = new THREE.Mesh(new THREE.CapsuleGeometry(0.25, 0.6), new THREE.MeshBasicMaterial({ visible: false }));
      hit.position.copy(seatPosition(seat, SEAT_RADIUS - 0.04)).setY(1.02); hit.userData.seat = seat;
      this.scene.add(hit); this.hits.push(hit);
    });
  }

  private seatCharacter(seat: number) {
    if (this.characters[seat]) this.scene.remove(this.characters[seat].root);
    const id = this.looks[seat];
    const model = clone(this.gltfs[MODELS.indexOf(id as (typeof MODELS)[number])].scene);
    model.traverse((o) => { if (o instanceof THREE.Mesh) o.material = (o.material as THREE.Material).clone(); });
    const c = new Character({ scene: model } as unknown as GLTF, seat);
    this.scene.add(c.root);
    this.characters[seat] = c;
    if (seat === 0) c.head.scale.setScalar(0.001); // o'z boshimiz ko'rinmaydi
    else if (id === 'don') addFedora(c);
  }

  constructor(private canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
  }

  async load(models: Record<string, string>, onProgress: (p: number) => void) {
    this.scene.background = new THREE.Color(0x07040a);
    this.scene.fog = new THREE.FogExp2(0x0b0608, 0.045);
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.2;

    this.room = buildRoom();
    this.scene.add(this.room.group);
    this.lighten();

    this.ambient = new THREE.HemisphereLight(0xffe2c0, 0x1c1016, 0.55);
    this.key = new THREE.SpotLight(0xffc98a, 24, 8, 1.12, 0.65, 1.6);
    this.key.position.set(0, 2.46, 0);
    this.key.shadow.bias = -0.0004; this.key.shadow.normalBias = 0.02;
    this.key.shadow.camera.near = 0.3;
    // yuzlarni yumshoq yoritadigan stol markazidagi nur
    this.fill = new THREE.PointLight(0xffd2a8, 2.6, 4.2, 1.6);
    this.fill.position.set(0, 1.62, 0);
    this.scene.add(this.ambient, this.key, this.key.target, this.fill);

    this.marker = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.008, 8, 64), new THREE.MeshBasicMaterial({ color: 0xff3b30, toneMapped: false }));
    this.marker.rotation.x = Math.PI / 2; this.marker.visible = false;
    this.scene.add(this.marker);

    const manager = new THREE.LoadingManager();
    const loader = new GLTFLoader(manager);
    // ImageBitmapLoader fetch(blob:) talab qiladi; TextureLoader qat'iy CSP ostida ham ishlaydi.
    loader.register((parser) => { parser.textureLoader = new THREE.TextureLoader(manager); return { name: 'PLAIN_TEXTURES' }; });
    let done = 0;
    const gltfs = await Promise.all(MODELS.map(async (id): Promise<GLTF> => {
      const g = await loader.loadAsync(models[id]);
      onProgress(++done / MODELS.length);
      return g;
    }));
    this.gltfs = gltfs;
    this.seatAll();
    this.bindInput();
    this.setQuality(this.quality);
    this.renderer.setAnimationLoop((ms) => this.frame(ms));
  }

  setQuality(q: Quality) {
    this.quality = q;
    const r = this.renderer;
    r.setPixelRatio(Math.min(devicePixelRatio, this.mobile ? this.scale : q === 'high' ? 2 : q === 'medium' ? 1.5 : 1));
    r.shadowMap.autoUpdate = !this.mobile; r.shadowMap.needsUpdate = true;
    r.shadowMap.enabled = q !== 'low';
    this.key.castShadow = q !== 'low';
    const size = this.mobile ? 512 : q === 'high' ? 2048 : 1024;
    this.key.shadow.mapSize.set(size, size);
    this.key.shadow.map?.dispose(); this.key.shadow.map = null;
    this.scene.traverse((o) => { if (o instanceof THREE.Mesh) (o.material as THREE.Material).needsUpdate = true; });
    this.room.dust.visible = q !== 'low' && !this.mobile;
    this.room.cone.visible = q !== 'low' && !this.mobile;
    this.composer?.dispose(); this.composer = null;
    if (q === 'high') {
      const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
      this.composer = new EffectComposer(r, target);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.32, 0.5, 0.92));
      this.composer.addPass(new OutputPass());
    }
    this.resize();
  }

  resize = () => {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight;
    this.renderer.setSize(w, h, false);
    this.composer?.setPixelRatio(this.renderer.getPixelRatio());
    this.composer?.setSize(w, h);
    this.camera.aspect = w / h;
    // tor (portret) ekranda gorizontal ko'rishni saqlaymiz
    this.camera.fov = w / h > 1.5 ? 62 : Math.min(88, 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(84) / 2) / (w / h))));
    this.camera.updateProjectionMatrix();
  };

  private bindInput() {
    const el = this.canvas;
    let drag: { x: number; y: number; moved: number; id: number } | null = null;
    const on = <K extends keyof WindowEventMap>(t: Window | HTMLElement, k: K, f: (e: WindowEventMap[K]) => void) => {
      t.addEventListener(k, f as EventListener);
      this.cleanup.push(() => t.removeEventListener(k, f as EventListener));
    };
    on(el, 'pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, moved: 0, id: e.pointerId }; el.setPointerCapture(e.pointerId); });
    on(el, 'pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
      const k = (e.pointerType === 'touch' ? 3.0 : 2.2) / el.clientWidth;
      this.goalYaw = THREE.MathUtils.clamp(this.goalYaw + dx * k, -YAW_LIMIT, YAW_LIMIT);
      this.goalPitch = THREE.MathUtils.clamp(this.goalPitch + dy * k, PITCH_MIN, PITCH_MAX);
    });
    on(el, 'pointerup', (e) => {
      if (drag && drag.moved < 8) {
        const r = el.getBoundingClientRect();
        const ray = new THREE.Raycaster();
        ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), this.camera);
        const hit = ray.intersectObjects(this.hits)[0];
        if (hit) this.onPick(hit.object.userData.seat);
      }
      drag = null;
    });
    on(el, 'pointercancel', () => { drag = null; });
    on(window, 'keydown', (e) => this.keys.add(e.code));
    on(window, 'keyup', (e) => this.keys.delete(e.code));
    on(window, 'blur', () => this.keys.clear());
    on(window, 'resize', this.resize);
  }

  /** Kamerani tanlangan o'yinchiga buradi. */
  focus(seat: number) {
    const d = seatPosition(seat, SEAT_RADIUS - 0.06).setY(1.17).sub(EYE);
    this.goalYaw = THREE.MathUtils.clamp(Math.atan2(-d.x, -d.z), -YAW_LIMIT, YAW_LIMIT);
    this.goalPitch = THREE.MathUtils.clamp(Math.atan2(d.y, Math.hypot(d.x, d.z)) - 0.06, PITCH_MIN, PITCH_MAX);
  }

  get look() { return { yaw: this.yaw, pitch: this.pitch, position: this.camera.position.toArray() }; }

  apply(s: StageState) { this.state = s; }

  private frame(ms: number) {
    // Telefonda 30 kadr/s: qizib ketmaydi va harakat bir tekis bo'ladi.
    if (this.mobile && ms - this.lastDraw < 31) return;
    this.lastDraw = ms;
    if (this.mobile && ms > this.shadowAt) { this.shadowAt = ms + 500; this.renderer.shadowMap.needsUpdate = true; }
    this.clock.update(ms);
    const raw = this.clock.getDelta(), dt = Math.min(raw, 0.05), t = this.clock.getElapsed();
    const s = this.state;

    const turn = (a: string, b: string) => (this.keys.has(a) || this.keys.has(b) ? 1 : 0);
    this.goalYaw = THREE.MathUtils.clamp(this.goalYaw + (turn('ArrowLeft', 'KeyA') - turn('ArrowRight', 'KeyD')) * dt * 1.8, -YAW_LIMIT, YAW_LIMIT);
    this.goalPitch = THREE.MathUtils.clamp(this.goalPitch + (turn('ArrowUp', 'KeyW') - turn('ArrowDown', 'KeyS')) * dt * 1.2, PITCH_MIN, PITCH_MAX);
    const k = 1 - Math.exp(-dt * 11);
    this.yaw += (this.goalYaw - this.yaw) * k;
    this.pitch += (this.goalPitch - this.pitch) * k;
    // Kamera o'rindiqda: faqat bosh buriladi va biroz egiladi, joy o'zgarmaydi.
    this.camera.position.set(EYE.x - Math.sin(this.yaw) * 0.035, EYE.y + Math.sin(t * 1.6) * 0.003, EYE.z - 0.02);
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');

    this.nightMix += ((s.night ? 1 : 0) - this.nightMix) * Math.min(1, dt * 1.4);
    const n = this.nightMix;
    this.key.intensity = 24 * (1 - 0.92 * n);
    this.key.color.setHex(0xffc98a).lerp(new THREE.Color(0x5670c8), n);
    this.fill.intensity = 2.6 * (SEATS > 6 ? 2 : 1) * (1 - 0.87 * n);
    this.fill.distance = SEATS > 6 ? 6 : 4.2;
    this.fill.color.setHex(0xffd2a8).lerp(new THREE.Color(0x7088dd), n);
    this.ambient.intensity = (this.mobile ? 0.8 : 0.55) - 0.2 * n;
    this.ambient.color.setHex(0xffe2c0).lerp(new THREE.Color(0x6a86d8), n);
    this.scene.environmentIntensity = 0.2 - 0.13 * n;

    for (const f of this.room.flames) {
      const flick = 0.88 + Math.sin(t * 11 + f.phase) * 0.07 + Math.sin(t * 23 + f.phase * 3) * 0.05;
      (f.sprite.material as THREE.SpriteMaterial).opacity = flick * (1 - 0.35 * n);
      if (f.light) f.light.intensity = f.base * flick * (1 - 0.55 * n);
    }
    this.room.dust.rotation.y = t * 0.02;
    this.room.dust.position.y = Math.sin(t * 0.2) * 0.04;

    const speakerHead = s.speaking !== null && s.speaking !== 0 ? this.characters[s.speaking].headPosition() : null;
    const mySeat = this.camera.position;
    this.characters.forEach((c, i) => {
      c.setAlive(s.alive[i]);
      c.speaking = i === 0 ? s.meSpeaking : s.speaking === i;
      c.sleeping = i !== 0 && s.night && !s.awake.includes(i);
      c.lookAt = s.speaking === null ? (s.meSpeaking ? mySeat : null) : s.speaking === i ? mySeat : speakerHead;
      c.update(t, dt);
    });

    if (s.selected !== null) {
      this.marker.visible = true;
      this.characters[s.selected].headPosition(this.marker.position).y += 0.27 + Math.sin(t * 4) * 0.012;
    } else this.marker.visible = false;

    if (this.composer && !this.mobile) this.composer.render(dt); else this.renderer.render(this.scene, this.camera);

    this.camera.updateMatrixWorld();
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    this.onFrame(this.characters.map((c) => {
      const p = c.headPosition(); p.y += c.seat === 5 ? 0.3 : 0.24; p.project(this.camera);
      return { x: ((p.x + 1) / 2) * w, y: ((1 - p.y) / 2) * h, visible: c.seat !== 0 && p.z < 1 && Math.abs(p.x) < 1.05 };
    }), raw);

    // Kadrlar tezligi past bo'lsa sifatni avtomatik tushiramiz.
    // Telefonda avval aniqlik moslashadi: sekin bo'lsa pasayadi, yengil bo'lsa ko'tariladi.
    if (this.mobile && !document.hidden && raw < 0.5) {
      this.sum += raw;
      if (++this.count >= 45) {
        const avg = this.sum / this.count;
        this.sum = 0; this.count = 0;
        const next = avg > 0.042 ? Math.max(0.7, this.scale - 0.15) : avg < 0.035 ? Math.min(1.5, this.scale + 0.05) : this.scale;
        if (next !== this.scale) { this.scale = next; this.renderer.setPixelRatio(Math.min(devicePixelRatio, next)); this.resize(); }
      }
    }
    if (!this.mobile && this.autoDowngrade && this.quality !== 'low' && !document.hidden) {
      this.frames++; if (this.frames > 120 && raw > 1 / 26) this.slow++;
      if (this.slow > 90) { this.slow = 0; this.frames = 0; this.setQuality(this.quality === 'high' ? 'medium' : 'low'); this.onQuality(this.quality); }
    }
  }
  autoDowngrade = true;

  dispose() {
    this.renderer.setAnimationLoop(null);
    this.cleanup.forEach((f) => f());
    this.renderer.dispose();
  }
}
