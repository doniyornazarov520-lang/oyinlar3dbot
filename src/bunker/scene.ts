import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Character } from '../scene/character';

const MODELS = ['soldier', 'sniper', 'nurse', 'builder', 'fireman', 'student', 'medic', 'nomad'];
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
    for (let i = 0; i < 8; i++) add(cyl(0.08, 0.2, 10), i % 3 ? olive : rust, s * 2.85, 0.73 + k * 0.6, -2.5 + i * 0.25);
  }
  for (const [x, z] of [[-2.6, -3.4], [-2, -3.5], [2.6, 0.8]]) add(cyl(0.3, 0.9), rust, x, 0.45, z);
  for (const [x, y, z] of [[2.3, 0.25, -3.3], [2.4, 0.73, -3.35], [1.7, 0.25, -3.5], [-2.7, 0.25, 0.9]]) add(box(0.6, 0.48, 0.55), olive, x, y, z);
  // stol va kursilar
  add(box(1.45, 0.07, 3.2), steel, 0, 0.76, -0.1);
  for (const x of [-0.6, 0.6]) for (const z of [-1.55, 1.35]) add(box(0.08, 0.75, 0.08), steel, x, 0.37, z);
  for (const [x, z, a] of SEATS) { const sx = x * 1.05, back = 0.26; add(box(0.46, 0.06, 0.46), olive, sx, 0.47, z); add(box(0.46, 0.5, 0.05), olive, sx - Math.sin(a) * back, 0.78, z - Math.cos(a) * back).rotation.y = a; }
  add(box(0.5, 0.02, 0.36), mat(0xd8d0a8), 0.05, 0.81, -0.2);

  scene.add(new THREE.HemisphereLight(0xaac4bc, 0x2a2018, 1.1));
  const lamp = new THREE.PointLight(0xd8f4e0, 9, 7, 1.6); lamp.position.set(0, 2.3, -0.3); scene.add(lamp);
  add(cyl(0.22, 0.12), new THREE.MeshBasicMaterial({ color: 0xe8fff0 }), 0, 2.45, -0.3);
  const alarm = new THREE.PointLight(0xff2a14, 4, 6, 1.5); alarm.position.set(0, 2.6, -3.5); scene.add(alarm);
  add(new THREE.SphereGeometry(0.1, 12, 8), new THREE.MeshBasicMaterial({ color: 0xff3b20 }), 0, 2.65, -3.8);

  const people: (Character | undefined)[] = [];
  let me = 0;
  const loader = new GLTFLoader();
  MODELS.forEach((id, i) => loader.load(`/models/bunker-${id}.glb`, (g) => {
    const p = new Character(g, i); people[i] = p; scene.add(p.root);
    const [x, z, a] = SEATS[i];
    p.root.position.set(x * 1.05, 0, z); p.root.rotation.y = a;
    seat(me);
  }));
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
  let last = 0;
  renderer.setAnimationLoop((ms) => {
    if (phone && ms - last < 31) return;
    const dt = Math.min((ms - last) / 1000, 0.05); last = ms;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== Math.floor(w * renderer.getPixelRatio())) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
    alarm.intensity = 2 + 3 * Math.abs(Math.sin(ms / 900));
    people.forEach((p) => p?.update(ms / 1000, dt));
    renderer.render(scene, camera);
  });
  return { seat, alive: (list: boolean[]) => list.forEach((a, i) => people[i]?.setAlive(a)) };
}
