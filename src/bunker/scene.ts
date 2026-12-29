import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Character } from '../scene/character';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';

type G = 'm' | 'f';
const CIVIL = { m: ['nomad', 'm1', 'm2', 'm3'], f: ['student', 'f1', 'f2', 'f3'] };
const UNIFORM: Record<string, Partial<Record<G, string>>> = {
  Jarroh: { m: 'medic', f: 'nurse' }, Veterinar: { m: 'medic', f: 'nurse' }, 'Harbiy muhandis': { m: 'soldier', f: 'sniper' },
  Elektrik: { m: 'builder' }, Santexnik: { m: 'builder' },
};
const START: G[] = ['m', 'f', 'm', 'f', 'm', 'f', 'm', 'f'];
// Uzun po'lat stol: o'zimiz yaqin uchda, 3 tadan yon tomonlarda, 1 kishi ro'parada.
const SEATS: [number, number, number][] = [[0, 1.75, Math.PI], [-1, 0.95, Math.PI / 2], [-1, -0.05, Math.PI / 2], [-1, -1.05, Math.PI / 2], [0, -1.95, 0], [1, -1.05, -Math.PI / 2], [1, -0.05, -Math.PI / 2], [1, 0.95, -Math.PI / 2]];

export function makeScene(canvas: HTMLCanvasElement) {
  const phone = matchMedia('(pointer: coarse)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, phone ? 1.2 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0f0e);
  scene.fog = new THREE.Fog(0x0b0f0e, 4, 11);
  const camera = new THREE.PerspectiveCamera(68, 1, 0.05, 30);
  camera.position.set(0, 1.38, 1.65);

  const noise = document.createElement('canvas'); noise.width = noise.height = 256;
  const c = noise.getContext('2d')!;
  c.fillStyle = '#777'; c.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3500; i++) { c.fillStyle = `rgba(${Math.random() < 0.5 ? 0 : 255},${Math.random() < 0.5 ? 0 : 255},200,0.06)`; c.fillRect(Math.random() * 256, Math.random() * 256, 3, 1 + Math.random() * 12); }
  const map = new THREE.CanvasTexture(noise); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(3, 2); map.colorSpace = THREE.SRGBColorSpace;
  const mat = (color: number, metalness = 0, roughness = 0.9) => new THREE.MeshStandardMaterial({ color, metalness, roughness, map });
  const concrete = mat(0x7d8580), steel = mat(0x667078, 0.6, 0.45), rust = mat(0x8a4b2b, 0.4, 0.7), olive = mat(0x59613c);
  const add = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, rx = 0, rz = 0) => {
    const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); scene.add(o); return o;
  };
  const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
  const cyl = (r: number, h: number, n = 16) => new THREE.CylinderGeometry(r, r, h, n);
  add(box(7, 0.1, 9), concrete, 0, -0.05, -0.5); add(box(7, 0.1, 9), concrete, 0, 3, -0.5);
  add(box(7, 3, 0.2), concrete, 0, 1.5, -4); add(box(0.2, 3, 9), concrete, -3.2, 1.5, -0.5); add(box(0.2, 3, 9), concrete, 3.2, 1.5, -0.5);
  // zirhli eshik va g'ildirak
  add(cyl(1.15, 0.15, 32), steel, 0, 1.35, -3.88, Math.PI / 2);
  add(new THREE.TorusGeometry(1.2, 0.09, 8, 40), rust, 0, 1.35, -3.8);
  add(new THREE.TorusGeometry(0.34, 0.04, 8, 24), rust, 0, 1.35, -3.68);
  for (let i = 0; i < 3; i++) add(box(0.66, 0.05, 0.05), rust, 0, 1.35, -3.68, 0, (i * Math.PI) / 3);
  for (const x of [-2.6, -2.2, 2.4]) add(cyl(0.09, 9), x < 0 ? rust : steel, x, 2.8, -0.5, Math.PI / 2);
  // javonlar, konservalar, bochkalar, yashiklar
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
    add(box(0.45, 0.05, 2.2), steel, s * 2.85, 0.6 + k * 0.6, -1.6);
    add(box(0.04, 0.62, 0.04), steel, s * 2.65, 0.32 + k * 0.6, -0.52); add(box(0.04, 0.62, 0.04), steel, s * 2.65, 0.32 + k * 0.6, -2.68);
    for (let z = -2.55, i = 0; z < -0.65; i++) {
      const kind = (i * 7 + k * 3 + (s > 0 ? 2 : 0)) % 5, y = 0.625 + k * 0.6, x = s * (2.82 + (i % 3) * 0.04);
      if (kind === 0) { add(box(0.3, 0.2, 0.34), olive, x, y + 0.1, z + 0.17); add(box(0.31, 0.03, 0.35), steel, x, y + 0.2, z + 0.17); z += 0.42; }
      else if (kind === 1) { add(cyl(0.07, 0.3), mat(0x6d8a8f, 0.2, 0.25), x, y + 0.15, z + 0.08); add(cyl(0.03, 0.06), rust, x, y + 0.33, z + 0.08); z += 0.2; }
      else if (kind === 2) { for (const h of [0.06, 0.18]) add(cyl(0.065, 0.11), steel, x, y + h, z + 0.07); z += 0.17; }
      else if (kind === 3) { add(box(0.26, 0.26, 0.12), mat(0x8f2a1e), x, y + 0.13, z + 0.07); add(box(0.135, 0.03, 0.01), concrete, x - s * 0.135, y + 0.13, z + 0.07).rotation.y = Math.PI / 2; z += 0.19; }
      else { add(new THREE.SphereGeometry(0.11, 12, 10), olive, x, y + 0.12, z + 0.12); add(cyl(0.05, 0.09), mat(0x222222), x - s * 0.1, y + 0.08, z + 0.12, 0, Math.PI / 2); z += 0.3; }
    }
  }
  for (const [x, z] of [[-2.6, -3.4], [-2, -3.5], [2.6, 0.8]]) add(cyl(0.3, 0.9), rust, x, 0.45, z);
  for (const [x, y, z] of [[2.3, 0.25, -3.3], [2.4, 0.73, -3.35], [1.7, 0.25, -3.5], [-2.7, 0.25, 0.9]]) add(box(0.6, 0.48, 0.55), olive, x, y, z);
  // stol va kursilar
  add(box(1.45, 0.07, 3.2), steel, 0, 0.76, -0.1);
  for (const x of [-0.6, 0.6]) for (const z of [-1.55, 1.35]) add(box(0.08, 0.75, 0.08), steel, x, 0.37, z);
  for (const [x, z, a] of SEATS) { const sx = x * 1.05, back = 0.26; add(box(0.46, 0.06, 0.46), olive, sx, 0.47, z);
    for (const dx of [-0.19, 0.19]) for (const dz of [-0.19, 0.19]) add(box(0.045, 0.45, 0.045), steel, sx + dx, 0.225, z + dz); add(box(0.46, 0.5, 0.05), olive, sx - Math.sin(a) * back, 0.78, z - Math.cos(a) * back).rotation.y = a; }
  add(box(0.5, 0.02, 0.36), mat(0xd8d0a8), 0.05, 0.81, -0.2);

  // Realistik bunker: metall panellar, perchinlar, quvurlar, ventillar, radiatsiya belgilari
  const label = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256; draw(cv.getContext('2d')!);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.7, transparent: true }));
  };
  const put = (o: THREE.Object3D, x: number, y: number, z: number, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; scene.add(o); };
  const trefoil = (g: CanvasRenderingContext2D) => {
    g.fillStyle = '#d9a514'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#111';
    for (let i = 0; i < 3; i++) { const a = (i * Math.PI * 2) / 3 - Math.PI / 2; g.beginPath(); g.arc(128, 128, 100, a - 0.52, a + 0.52); g.arc(128, 128, 34, a + 0.52, a - 0.52, true); g.fill(); }
    g.beginPath(); g.arc(128, 128, 22, 0, 7); g.fill();
  };
  const text = (s: string, color: string) => (g: CanvasRenderingContext2D) => { g.fillStyle = color; g.font = 'bold 48px monospace'; g.textAlign = 'center'; s.split('|').forEach((l, i) => g.fillText(l, 128, 100 + i * 60)); };
  put(label(0.55, 0.55, trefoil), -1.95, 1.75, -3.89); put(label(0.55, 0.55, trefoil), 3.09, 1.9, 0.2, -Math.PI / 2);
  put(label(1, 1, text('SECTOR 7|DNAZAROV', '#c9c2a0')), 1.95, 1.9, -3.89);
  const rivet = new THREE.SphereGeometry(0.022, 6, 4);
  const rivets: [number, number, number][] = [];
  for (const s of [-1, 1]) for (let z = -3.6; z <= 2.4; z += 1.2) {
    add(box(0.09, 3, 0.14), rust, s * 3.08, 1.5, z);
    add(box(0.05, 0.1, 1.2), steel, s * 3.08, 1.15, z + 0.6);
    for (let y = 0.2; y < 3; y += 0.28) rivets.push([s * 3.02, y, z]);
    add(box(6.4, 0.16, 0.12), steel, 0, 2.9, z);
  }
  const inst = new THREE.InstancedMesh(rivet, steel, rivets.length);
  rivets.forEach((p, i) => inst.setMatrixAt(i, new THREE.Matrix4().setPosition(...p)));
  scene.add(inst);
  const pipe = (r: number, m: THREE.Material, ...pts: [number, number, number][]) => {
    const path = new THREE.CurvePath<THREE.Vector3>(), v = pts.map((p) => new THREE.Vector3(...p));
    for (let i = 1; i < v.length; i++) path.add(new THREE.LineCurve3(v[i - 1], v[i]));
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(path, 60, r, 10), m));
    v.slice(1, -1).forEach((p) => add(new THREE.SphereGeometry(r * 1.35, 12, 8), steel, p.x, p.y, p.z));
  };
  pipe(0.07, rust, [-3, 0.1, -3.8], [-3, 2.55, -3.8], [-1.5, 2.55, -3.8], [-1.5, 2.95, -3.8]);
  pipe(0.11, steel, [3, 2.6, 3], [3, 2.6, -3.75], [1.4, 2.6, -3.75], [1.4, 0.1, -3.75]);
  pipe(0.035, olive, [-3.05, 1.05, 2.5], [-3.05, 1.05, -3.7], [-1.4, 1.05, -3.85], [-1.4, 0.1, -3.85]);
  for (const x of [-0.9, 0.85]) pipe(0.015, mat(0x151515), [x, 3, -3.5], [x * 0.8, 2.5, -1.5], [x, 2.95, 1.5]);
  // ventil va manometrlar
  for (const [x, y] of [[1.4, 1.1], [-1.5, 2.55]]) add(new THREE.TorusGeometry(0.16, 0.025, 8, 24), mat(0xa3261b, 0.5, 0.5), x, y, -3.6);
  for (const x of [2.5, 2.8]) { add(cyl(0.13, 0.07, 24), steel, x, 1.35, -3.86, Math.PI / 2); put(label(0.2, 0.2, (g) => { g.fillStyle = '#ddd8c4'; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill(); g.strokeStyle = '#a11'; g.lineWidth = 12; g.beginPath(); g.moveTo(128, 128); g.lineTo(200, 70); g.stroke(); }), x, 1.35, -3.81); }
  // yadro chiqindisi bochkalari va sizib chiqqan suyuqlik
  const glow = new THREE.MeshStandardMaterial({ color: 0x67ff3a, emissive: 0x3fd61c, emissiveIntensity: 1.4, transparent: true, opacity: 0.8 });
  for (const [x, z] of [[-2.55, -2.95], [2.55, -2.75]]) {
    add(cyl(0.29, 0.86, 24), mat(0xb08a12, 0.4, 0.6), x, 0.43, z);
    for (const y of [0.18, 0.68]) add(new THREE.TorusGeometry(0.295, 0.016, 6, 32), steel, x, y, z, Math.PI / 2);
    put(label(0.28, 0.28, trefoil), x, 0.44, z + 0.296);
    add(new THREE.CircleGeometry(0.34, 24), glow, x * 0.93, 0.004, z + 0.3, -Math.PI / 2);
  }
  const leak = new THREE.PointLight(0x58ff30, 1.6, 2.5); leak.position.set(-2.3, 0.3, -2.5); scene.add(leak);

  scene.add(new THREE.HemisphereLight(0xaac4bc, 0x2a2018, 1.1));
  const lamp = new THREE.PointLight(0xd8f4e0, 9, 7, 1.6); lamp.position.set(0, 2.3, -0.3); scene.add(lamp);
  add(cyl(0.22, 0.12), new THREE.MeshBasicMaterial({ color: 0xe8fff0 }), 0, 2.45, -0.3);
  const alarm = new THREE.PointLight(0xff2a14, 4, 6, 1.5); alarm.position.set(0, 2.6, -3.5); scene.add(alarm);
  add(new THREE.SphereGeometry(0.1, 12, 8), new THREE.MeshBasicMaterial({ color: 0xff3b20 }), 0, 2.65, -3.8);

  const people: (Character | undefined)[] = [];
  let me = 0;
  const loader = new GLTFLoader();
  const cache = new Map<string, Promise<any>>(), wearing: string[] = [];
  const load = (id: string) => cache.get(id) ?? cache.set(id, loader.loadAsync(`/models/bunker-${id}.glb`)).get(id)!;
  async function wear(i: number, id: string) {
    if (wearing[i] === id) return;
    wearing[i] = id;
    const g = await load(id);
    if (wearing[i] !== id) return;
    const model = clone(g.scene);
    model.traverse((o) => { if (o instanceof THREE.Mesh) o.material = (o.material as THREE.Material).clone(); });
    const p = new Character({ scene: model } as typeof g, i);
    if (people[i]) scene.remove(people[i]!.root);
    people[i] = p; scene.add(p.root);
    const [x, z, a] = SEATS[i];
    p.root.position.set(x * 1.05, 0, z); p.root.rotation.y = a;
    seat(me); setAlive(living);
  }
  function dress(list: { g: G; job: string | null }[]) {
    const pending: Promise<void>[] = [];
    const count = { m: 0, f: 0 };
    list.forEach((x, i) => { const civil = CIVIL[x.g][count[x.g]++ % 4]; pending.push(wear(i, (x.job && UNIFORM[x.job]?.[x.g]) || civil)); });
    return Promise.all(pending);
  }
  let living: boolean[] = [];
  const setAlive = (list: boolean[]) => { living = list; list.forEach((a, i) => people[i]?.setAlive(a)); };
  // Intro tugaguncha hamma model yuklanadi: o'yin ichida qotish va bo'sh stullar bo'lmaydi.
  const all = [...CIVIL.m, ...CIVIL.f, 'soldier', 'sniper', 'medic', 'nurse', 'builder'];
  const ready = Promise.all([dress(START.map((g) => ({ g, job: null }))), ...all.map(async (id) => renderer.compileAsync((await load(id)).scene, camera, scene))]).then(() => renderer.compileAsync(scene, camera));
  // Kamera o'z o'rnimizda turadi; o'z boshimiz ko'rinmaydi.
  function seat(i: number) {
    me = i;
    const [x, z, a] = SEATS[i];
    camera.position.set(x * 0.95, 1.36, z + (i === 0 ? -0.05 : 0));
    yaw = base = a + Math.PI;
    people.forEach((p, k) => p?.head.scale.setScalar(k === me ? 0.001 : 1));
  }
  let yaw = 0, base = 0, pitch = -0.15, drag: { x: number; y: number } | null = null;
  canvas.style.touchAction = 'none';
  canvas.onpointerdown = (e) => (drag = { x: e.clientX, y: e.clientY });
  addEventListener('pointerup', () => (drag = null));
  addEventListener('pointermove', (e) => {
    if (!drag) return;
    yaw = THREE.MathUtils.clamp(yaw + (e.clientX - drag.x) * 0.004, base - 1.5, base + 1.5);
    pitch = THREE.MathUtils.clamp(pitch + (e.clientY - drag.y) * 0.003, -0.6, 0.35);
    drag = { x: e.clientX, y: e.clientY };
  });
  // Har bir odam vaqti-vaqti bilan boshqasiga qaraydi, egiladi; gapirganda qo'l qimirlatadi.
  const tags = SEATS.map(() => { const d = document.createElement('div'); d.className = 'tag'; document.body.append(d); return d; });
  let names: string[] = [], talking = new Set<string>();
  const lookNext = SEATS.map(() => 0), gest = SEATS.map(() => 0), point = new THREE.Vector3();
  function animate(t: number, dt: number) {
    const speaker = people.findIndex((_, i) => talking.has(names[i]));
    people.forEach((p, i) => {
      if (!p) return;
      p.speaking = talking.has(names[i]);
      if (t > lookNext[i]) {
        lookNext[i] = t + 1.5 + Math.random() * 3;
        const other = people[Math.floor(Math.random() * people.length)];
        p.lookAt = other && other !== p ? other.headPosition() : null;
      }
      if (speaker >= 0 && speaker !== i && people[speaker]) p.lookAt = people[speaker]!.headPosition();
      p.update(t, dt);
      gest[i] += ((p.speaking ? 1 : 0) - gest[i]) * Math.min(1, dt * 4);
      p.wave(t, gest[i]);
      p.root.rotation.y = SEATS[i][2] + Math.sin(t * 0.5 + i * 2) * 0.05;
      p.root.position.z = SEATS[i][1] + Math.sin(t * 0.37 + i) * 0.012;
    });
  }
  function drawTags() {
    tags.forEach((d, i) => {
      const p = people[i];
      if (!p || !names[i] || i === me) return void (d.hidden = true);
      p.headPosition(point).y += 0.3; point.project(camera);
      d.hidden = point.z > 1 || point.y > 0.55; // tepadagi panellar ustiga chiqmasin
      d.style.left = `${((point.x + 1) / 2) * canvas.clientWidth}px`; d.style.top = `${((1 - point.y) / 2) * canvas.clientHeight}px`;
      const text = (talking.has(names[i]) ? '🔊 ' : '') + names[i];
      if (d.textContent !== text) d.textContent = text;
      d.classList.toggle('on', talking.has(names[i]));
      d.classList.toggle('vip', names[i].startsWith('👑'));
    });
  }
  let last = 0;
  renderer.setAnimationLoop((ms) => {
    if (phone && ms - last < 31) return;
    const dt = Math.min((ms - last) / 1000, 0.05); last = ms;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== Math.floor(w * renderer.getPixelRatio())) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
    alarm.intensity = 2 + 3 * Math.abs(Math.sin(ms / 900));
    animate(ms / 1000, dt);
    renderer.render(scene, camera);
    drawTags();
  });
  return { seat, names: (list: string[], on: Set<string>) => { names = list; talking = on; }, dress, ready, alive: setAlive };
}
