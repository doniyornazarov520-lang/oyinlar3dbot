import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as tx from './textures';
import { rnd } from './textures';

export let SEATS = 6, SEAT_RADIUS = 1.46;
let grow = 0; // 10 kishilik stol shuncha metrga kengroq
export function setSeats(n: number) { SEATS = n; grow = n > 6 ? 0.6 : 0; SEAT_RADIUS = 1.46 + grow; }
export const TABLE_RADIUS = 1.12;
export const TABLE_TOP = 0.76;
export const seatAngle = (i: number) => (i / SEATS) * Math.PI * 2;
export const seatPosition = (i: number, r = SEAT_RADIUS) => new THREE.Vector3(Math.sin(seatAngle(i)) * r, 0, Math.cos(seatAngle(i)) * r);

export interface Room {
  group: THREE.Group;
  flames: { sprite: THREE.Sprite; light?: THREE.PointLight; base: number; phase: number }[];
  dust: THREE.Points;
  cone: THREE.Mesh;
}

const mat = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(p);

export function buildRoom(): Room {
  const statics = new THREE.Group();
  const group = new THREE.Group();
  const flames: Room['flames'] = [];

  const M = {
    floor: mat({ map: tx.wood('#3b2113', '#140a05', 8, [4, 4]), roughness: 0.42, metalness: 0.05 }),
    wood: mat({ map: tx.wood('#4a2614', '#160904'), roughness: 0.34 }),
    woodDark: mat({ map: tx.wood('#2c160c', '#0c0503'), roughness: 0.45 }),
    wall: mat({ map: tx.damask([9, 3]), roughness: 0.9 }),
    ceil: mat({ color: 0x17100d, roughness: 1 }),
    brass: mat({ color: 0xb8914a, roughness: 0.28, metalness: 0.9 }),
    leather: mat({ color: 0x3c0d0f, roughness: 0.48 }),
    velvet: mat({ color: 0x3a0a10, roughness: 0.95 }),
    felt: mat({ map: tx.felt(), roughness: 0.95 }),
    stone: mat({ color: 0x3a3330, roughness: 0.6 }),
    black: mat({ color: 0x08070a, roughness: 0.6 }),
    glass: mat({ color: 0xbfd0d8, roughness: 0.04, metalness: 0.2, transparent: true, opacity: 0.28, depthWrite: false }),
    liquor: mat({ color: 0x8a3c06, roughness: 0.1, emissive: 0x2a1000 }),
    wax: mat({ color: 0xe7d9b8, roughness: 0.7, emissive: 0x2a1d0c }),
    lamp: mat({ color: 0xffd9a0, emissive: 0xffb45e, emissiveIntensity: 2.2 }),
  };

  function add(geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = statics, ry = 0) {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z); mesh.rotation.y = ry;
    mesh.castShadow = true; mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  const box = (w: number, h: number, d: number, r = 0.008) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1));
  const cyl = (a: number, b: number, h: number, s = 24) => new THREE.CylinderGeometry(a, b, h, s);
  const lathe = (pts: [number, number][], s = 48) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), s);

  function flame(x: number, y: number, z: number, size: number, light?: [number, number, number]) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx.glow('rgba(255,200,110,1)'), blending: THREE.AdditiveBlending, depthWrite: false }));
    sprite.position.set(x, y, z); sprite.scale.set(size, size * 1.4, 1); group.add(sprite);
    let l: THREE.PointLight | undefined;
    if (light) { l = new THREE.PointLight(light[0], light[1], light[2], 2); l.position.set(x, y + 0.03, z); group.add(l); }
    flames.push({ sprite, light: l, base: light?.[1] ?? 0, phase: rnd() * 9 });
  }

  // ---------- Qobiq: pol, devorlar, shift ----------
  const HALF = 4.3, H = 3.5;
  const floor = add(new THREE.PlaneGeometry(HALF * 2, HALF * 2), M.floor, 0, 0, 0); floor.rotation.x = -Math.PI / 2; floor.castShadow = false;
  const rugMesh = add(new THREE.CircleGeometry(2.55 + grow, 72), mat({ map: tx.rug(), roughness: 1 }), 0, 0.006, 0); rugMesh.rotation.x = -Math.PI / 2; rugMesh.castShadow = false;
  const ceil = add(new THREE.PlaneGeometry(HALF * 2, HALF * 2), M.ceil, 0, H, 0); ceil.rotation.x = Math.PI / 2;
  for (const x of [-2.8, 0, 2.8]) { add(box(0.18, 0.16, HALF * 2), M.woodDark, x, H - 0.08, 0); add(box(HALF * 2, 0.12, 0.16), M.woodDark, 0, H - 0.06, x); }

  for (let w = 0; w < 4; w++) {
    const wall = new THREE.Group(); wall.rotation.y = (w * Math.PI) / 2; statics.add(wall);
    add(new THREE.PlaneGeometry(HALF * 2, H), M.wall, 0, H / 2, -HALF, wall).castShadow = false;
    add(box(HALF * 2, 1.05, 0.05), M.wood, 0, 0.525, -HALF + 0.025, wall);
    for (let i = 0; i < 9; i++) {
      const x = -HALF + 0.48 + i * 0.955;
      add(box(0.72, 0.68, 0.02), M.woodDark, x, 0.55, -HALF + 0.055, wall);
      add(box(0.58, 0.54, 0.02, 0.012), M.wood, x, 0.55, -HALF + 0.068, wall);
    }
    add(box(HALF * 2, 0.07, 0.09), M.woodDark, 0, 1.08, -HALF + 0.05, wall);
    add(box(HALF * 2, 0.14, 0.08), M.woodDark, 0, 0.07, -HALF + 0.045, wall);
    add(box(HALF * 2, 0.16, 0.14), M.woodDark, 0, H - 0.08, -HALF + 0.07, wall);
    for (const x of [-HALF + 0.09, HALF - 0.09]) add(box(0.18, H, 0.12), M.woodDark, x, H / 2, -HALF + 0.06, wall);
  }

  function picture(wallAngle: number, x: number, y: number, w: number, h: number, kind: number) {
    const g = new THREE.Group(); g.rotation.y = wallAngle; statics.add(g);
    add(new THREE.PlaneGeometry(w, h), mat({ map: tx.painting(kind), roughness: 0.55, emissive: 0x0a0806 }), x, y, -HALF + 0.085, g);
    for (const [bw, bh, bx, by] of [[w + 0.14, 0.07, 0, h / 2 + 0.035], [w + 0.14, 0.07, 0, -h / 2 - 0.035], [0.07, h, -w / 2 - 0.035, 0], [0.07, h, w / 2 + 0.035, 0]])
      add(box(bw, bh, 0.07, 0.02), M.brass, x + bx, y + by, -HALF + 0.08, g);
  }
  function sconce(wallAngle: number, x: number, lit: boolean) {
    const g = new THREE.Group(); g.rotation.y = wallAngle; statics.add(g);
    add(box(0.1, 0.3, 0.03), M.brass, x, 1.9, -HALF + 0.08, g);
    add(cyl(0.012, 0.012, 0.18, 8), M.brass, x, 1.92, -HALF + 0.16, g).rotation.x = Math.PI / 2;
    add(new THREE.CylinderGeometry(0.075, 0.12, 0.17, 20, 1, true), M.lamp, x, 2.04, -HALF + 0.25, g).castShadow = false;
    const p = new THREE.Vector3(x, 2.05, -HALF + 0.3).applyAxisAngle(new THREE.Vector3(0, 1, 0), wallAngle);
    flame(p.x, p.y, p.z, 0.45, lit ? [0xff9a45, 2.4, 4.5] : undefined);
  }

  // ---------- Old devor: kamin ----------
  const fz = -HALF + 0.28;
  add(box(1.9, 0.12, 0.56), M.stone, 0, 0.06, fz);
  for (const x of [-0.72, 0.72]) add(box(0.32, 1.2, 0.4, 0.03), M.stone, x, 0.72, fz);
  add(box(1.8, 0.26, 0.42, 0.03), M.stone, 0, 1.3, fz);
  add(box(2.1, 0.09, 0.56, 0.025), M.woodDark, 0, 1.475, fz);
  add(box(1.14, 1.05, 0.05), M.black, 0, 0.65, -HALF + 0.11);
  for (let i = 0; i < 4; i++) add(cyl(0.055, 0.065, 0.66, 10), M.woodDark, (i - 1.5) * 0.09, 0.2 + (i % 2) * 0.07, fz + 0.02).rotation.z = Math.PI / 2 + (i - 1.5) * 0.12;
  flame(-0.14, 0.38, fz + 0.06, 0.42); flame(0.12, 0.42, fz + 0.05, 0.5, [0xff6a1e, 7, 5]); flame(0, 0.3, fz + 0.1, 0.62);
  picture(0, 0, 2.3, 1.45, 1.0, 1);
  sconce(0, -1.6, true); sconce(0, 1.6, true);
  for (const x of [-0.75, 0.75]) { add(lathe([[0, 0], [0.07, 0], [0.02, 0.05], [0.015, 0.2], [0.035, 0.22], [0, 0.22]], 20), M.brass, x, 1.52, fz); add(cyl(0.018, 0.018, 0.13, 10), M.wax, x, 1.81, fz); flame(x, 1.91, fz, 0.09); }

  // ---------- Chap devor: kitob javonlari ----------
  const bookColors = [0x4a1216, 0x14281f, 0x1a1e38, 0x5a3a18, 0x2b1a12, 0x6b5530];
  const bookMats = bookColors.map((c) => mat({ color: c, roughness: 0.7 }));
  const bookGeo = box(1, 1, 1, 0.04);
  for (const zc of [-2.3, 2.3]) {
    const x = -HALF + 0.2;
    add(box(0.05, 2.6, 1.5), M.woodDark, -HALF + 0.03, 1.3, zc);
    for (const dz of [-0.76, 0.76]) add(box(0.36, 2.66, 0.07), M.wood, x, 1.33, zc + dz);
    add(box(0.42, 0.1, 1.66), M.wood, x, 2.68, zc);
    for (const y of [0.08, 0.58, 1.08, 1.58, 2.08]) {
      add(box(0.34, 0.04, 1.46), M.wood, x, y, zc);
      for (let z = zc - 0.68; z < zc + 0.66; ) {
        const t = 0.032 + rnd() * 0.038, h = 0.26 + rnd() * 0.16;
        if (rnd() < 0.9) add(bookGeo, bookMats[Math.floor(rnd() * bookMats.length)], x + 0.02, y + 0.02 + h / 2, z + t / 2).scale.set(0.22, h, t * 0.92);
        z += t;
      }
    }
  }
  picture(Math.PI / 2, 0, 2.05, 1.2, 0.9, 0);
  sconce(Math.PI / 2, -1.05, true); sconce(Math.PI / 2, 1.05, false);

  // ---------- O'ng devor: derazalar va pardalar ----------
  const winMat = new THREE.MeshBasicMaterial({ map: tx.nightWindow() });
  for (const z of [-1.55, 1.55]) {
    const x = HALF - 0.05;
    add(new THREE.PlaneGeometry(1.1, 2.0), winMat, x - 0.02, 2.0, z, statics, -Math.PI / 2);
    for (const dz of [-0.57, 0, 0.57]) add(box(0.07, 2.1, 0.05), M.woodDark, x - 0.04, 2.0, z + dz);
    for (const y of [0.98, 2.0, 2.55, 3.04]) add(box(0.07, 0.06, 1.2), M.woodDark, x - 0.04, y, z);
    for (const side of [-1, 1]) for (let i = 0; i < 4; i++) add(cyl(0.065, 0.085, 2.6, 10), M.velvet, x - 0.14 - (i % 2) * 0.04, 1.85, z + side * (0.66 + i * 0.1));
    add(cyl(0.022, 0.022, 2.2, 10), M.brass, x - 0.16, 3.17, z).rotation.x = Math.PI / 2;
  }
  picture(-Math.PI / 2, 0, 1.95, 0.8, 0.62, 2);
  const moon = new THREE.PointLight(0x6f8fe0, 7, 7, 2); moon.position.set(HALF - 0.7, 2.4, 0); group.add(moon);

  // ---------- Orqa devor: eshik, soat, ichimliklar stoli ----------
  const back = new THREE.Group(); back.rotation.y = Math.PI; statics.add(back);
  add(box(1.3, 2.55, 0.08), M.woodDark, 0, 1.28, -HALF + 0.06, back);
  for (const [y, h] of [[1.9, 0.85], [0.72, 1.0]]) for (const x of [-0.28, 0.28]) add(box(0.42, h, 0.05, 0.02), M.wood, x, y, -HALF + 0.11, back);
  add(new THREE.SphereGeometry(0.04, 16, 12), M.brass, 0.5, 1.2, -HALF + 0.15, back);
  add(box(0.45, 2.2, 0.3, 0.03), M.wood, -2.0, 1.1, -HALF + 0.2, back);
  add(cyl(0.16, 0.16, 0.03), M.wax, -2.0, 1.85, -HALF + 0.36, back).rotation.x = Math.PI / 2;
  add(box(0.015, 0.11, 0.01), M.black, -2.0, 1.9, -HALF + 0.385, back); add(box(0.09, 0.015, 0.01), M.black, -1.96, 1.85, -HALF + 0.385, back);
  add(box(1.2, 0.05, 0.5), M.wood, 2.1, 0.9, -HALF + 0.34, back);
  for (const x of [1.55, 2.65]) add(box(0.06, 0.9, 0.44), M.woodDark, x, 0.45, -HALF + 0.34, back);
  for (let i = 0; i < 4; i++) add(lathe([[0, 0], [0.06, 0], [0.062, 0.2], [0.022, 0.26], [0.02, 0.34], [0, 0.34]], 16), i % 2 ? M.liquor : M.glass, 1.75 + i * 0.22, 0.925, -HALF + 0.3, back);
  sconce(Math.PI, -1.15, false); sconce(Math.PI, 1.15, true);

  // ---------- Stol ----------
  add(lathe([[0, 0.69], [1.0 + grow, 0.69], [1.08 + grow, 0.7], [TABLE_RADIUS + grow, 0.725], [1.135 + grow, 0.75], [1.11 + grow, 0.775], [1.06 + grow, 0.78], [1.02 + grow, TABLE_TOP], [0, TABLE_TOP]], 96), M.wood, 0, 0, 0);
  const inlay = add(new THREE.CircleGeometry(0.8 + grow, 72), M.felt, 0, TABLE_TOP + 0.002, 0); inlay.rotation.x = -Math.PI / 2;
  const ring = add(new THREE.TorusGeometry(0.81 + grow, 0.012, 10, 96), M.brass, 0, TABLE_TOP + 0.002, 0); ring.rotation.x = Math.PI / 2;
  add(lathe([[0, 0], [0.58, 0], [0.56, 0.05], [0.3, 0.09], [0.17, 0.2], [0.13, 0.42], [0.2, 0.56], [0.34, 0.69], [0, 0.69]]), M.woodDark, 0, 0, 0);

  // Stol ustidagi buyumlar
  add(cyl(0.17, 0.19, 0.025, 40), M.brass, 0, TABLE_TOP + 0.014, 0);
  [[0, 0, 0.17], [0.09, 0.04, 0.12], [-0.07, 0.07, 0.09]].forEach(([x, z, h], i) => {
    add(cyl(0.022, 0.024, h, 14), M.wax, x, TABLE_TOP + 0.02 + h / 2, z);
    flame(x, TABLE_TOP + h + 0.055, z, 0.085, i === 0 ? [0xffa040, 1.1, 3] : undefined);
  });
  const docMat = [mat({ map: tx.paper('DOSYE № 7'), roughness: 0.85 }), mat({ map: tx.paper('GUVOHNOMA'), roughness: 0.85 })];
  for (let i = 0; i < SEATS; i++) {
    const a = seatAngle(i), g = new THREE.Group(); g.rotation.y = a; statics.add(g);
    const d = add(new THREE.PlaneGeometry(0.19, 0.27), docMat[i % 2], 0.22, TABLE_TOP + 0.005 + (i % 3) * 0.0008, 0.74 + grow, g);
    d.rotation.set(-Math.PI / 2, 0, 0.3 - (i % 3) * 0.3);
    add(cyl(0.038, 0.032, 0.085, 20), M.glass, -0.27, TABLE_TOP + 0.045, 0.82 + grow, g).castShadow = false;
    add(cyl(0.033, 0.029, 0.028, 20), M.liquor, -0.27, TABLE_TOP + 0.018, 0.82 + grow, g);
    if (i !== 0) add(box(0.075, 0.004, 0.11, 0.002), M.velvet, 0.02, TABLE_TOP + 0.004, 0.86 + grow, g);
  }

  // ---------- Stullar ----------
  for (let i = 0; i < SEATS; i++) {
    const c = new THREE.Group();
    c.position.copy(seatPosition(i, SEAT_RADIUS + 0.04)); c.rotation.y = seatAngle(i) + Math.PI; statics.add(c);
    // lokal +z — stol tomonga
    add(box(0.56, 0.07, 0.52, 0.02), M.woodDark, 0, 0.42, 0, c);
    add(box(0.52, 0.09, 0.48, 0.04), M.leather, 0, 0.475, 0.01, c);
    for (const x of [-0.24, 0.24]) {
      add(lathe([[0, 0], [0.022, 0], [0.026, 0.05], [0.018, 0.09], [0.033, 0.3], [0.036, 0.4], [0, 0.4]], 12), M.woodDark, x, 0, 0.21, c);
      add(box(0.055, 1.34, 0.06, 0.02), M.woodDark, x * 1.12, 0.67, -0.25, c);
      add(new THREE.SphereGeometry(0.038, 14, 10), M.brass, x * 1.12, 1.36, -0.25, c);
    }
    add(box(0.5, 0.66, 0.075, 0.035), M.leather, 0, 0.93, -0.245, c);
    add(box(0.6, 0.09, 0.075, 0.03), M.wood, 0, 1.3, -0.25, c);
    for (let k = 0; k < 9; k++) add(new THREE.SphereGeometry(0.009, 8, 6), M.brass, -0.2 + k * 0.05, 1.23, -0.205, c);
  }

  // ---------- Qandil ----------
  add(cyl(0.012, 0.012, 0.85, 8), M.brass, 0, 3.08, 0);
  add(lathe([[0.06, 0.24], [0.14, 0.22], [0.34, 0.1], [0.44, 0]], 48), mat({ color: 0x0f2a1d, roughness: 0.3, metalness: 0.5, side: THREE.DoubleSide }), 0, 2.44, 0).castShadow = false;
  add(new THREE.TorusGeometry(0.44, 0.012, 8, 64), M.brass, 0, 2.44, 0).rotation.x = Math.PI / 2;
  add(new THREE.SphereGeometry(0.09, 20, 14), M.lamp, 0, 2.49, 0).castShadow = false;

  // Qandildan tushayotgan yorug'lik nuri
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 1.35, 1.65, 48, 1, true), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { strength: { value: 0.07 } },
    vertexShader: 'varying vec3 n; varying vec3 v; varying float h; void main(){ vec4 p = modelViewMatrix*vec4(position,1.); v = -p.xyz; n = normalMatrix*normal; h = uv.y; gl_Position = projectionMatrix*p; }',
    fragmentShader: 'uniform float strength; varying vec3 n; varying vec3 v; varying float h; void main(){ float f = pow(abs(dot(normalize(n),normalize(v))),2.5); gl_FragColor = vec4(1.,.72,.42, f*h*h*strength); }',
  }));
  cone.position.y = 1.62; group.add(cone);

  // Chang zarralari
  const n = 260, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const a = rnd() * 7, r = Math.sqrt(rnd()) * 1.7; pos.set([Math.cos(a) * r, 0.7 + rnd() * 1.8, Math.sin(a) * r], i * 3); }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dust = new THREE.Points(dg, new THREE.PointsMaterial({ color: 0xffd9a0, size: 0.008, transparent: true, opacity: 0.45, depthWrite: false }));
  group.add(dust);

  group.add(merge(statics));
  return { group, flames, dust, cone };
}

/** Bir xil materialli statik meshlarni birlashtiradi — telefonlarda draw call kamayadi. */
function merge(root: THREE.Group) {
  root.updateMatrixWorld(true);
  const buckets = new Map<string, { m: THREE.Material; cast: boolean; geos: THREE.BufferGeometry[] }>();
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()) as THREE.BufferGeometry;
    g.applyMatrix4(o.matrixWorld);
    const key = (o.material as THREE.Material).uuid + o.castShadow;
    if (!buckets.has(key)) buckets.set(key, { m: o.material as THREE.Material, cast: o.castShadow, geos: [] });
    buckets.get(key)!.geos.push(g);
  });
  const out = new THREE.Group();
  for (const b of buckets.values()) {
    const mesh = new THREE.Mesh(mergeGeometries(b.geos)!, b.m);
    mesh.castShadow = b.cast; mesh.receiveShadow = true; out.add(mesh);
  }
  return out;
}
