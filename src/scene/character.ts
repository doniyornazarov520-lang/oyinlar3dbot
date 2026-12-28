// Skeletli odam modeli: o'tirish pozasi, nafas, bosh va ko'z harakati, gapirish animatsiyasi.
import * as THREE from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { SEAT_RADIUS, TABLE_TOP, seatAngle, seatPosition } from './room';

const v = () => new THREE.Vector3();
const q = () => new THREE.Quaternion();

/** Suyakni shunday buradiki, bone→child yo'nalishi berilgan dunyo yo'nalishiga qarasin. */
function aim(bone: THREE.Object3D, child: THREE.Object3D, dir: THREE.Vector3) {
  bone.updateWorldMatrix(true, true);
  const cur = child.getWorldPosition(v()).sub(bone.getWorldPosition(v())).normalize();
  const world = q().setFromUnitVectors(cur, dir.clone().normalize()).multiply(bone.getWorldQuaternion(q()));
  bone.quaternion.copy(bone.parent!.getWorldQuaternion(q()).invert().multiply(world));
  bone.updateWorldMatrix(false, true);
}

interface Joint { bone: THREE.Object3D; rest: THREE.Quaternion; x: THREE.Vector3; y: THREE.Vector3 }

export class Character {
  readonly root = new THREE.Group();
  readonly head: THREE.Object3D;
  private joints: Record<string, Joint> = {};
  private materials: THREE.MeshStandardMaterial[] = [];
  private phase: number;
  private blinkAt = 1;
  private yaw = 0; private pitch = 0; private talk = 0; private sleep = 0; private out = 0;
  private glance = { yaw: 0, until: 0 };
  speaking = false;
  alive = true;
  sleeping = false;
  lookAt: THREE.Vector3 | null = null;

  constructor(gltf: GLTF, readonly seat: number) {
    const model = gltf.scene;
    this.phase = seat * 1.7;
    this.root.add(model);
    const bones: Record<string, THREE.Object3D> = {};
    model.traverse((o) => {
      // three nomlardagi bo'shliqni "_" ga almashtiradi
      bones[o.name.replace(/^Bip01_?/, '')] = o;
      if (o instanceof THREE.Mesh) {
        o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
        const m = o.material as THREE.MeshStandardMaterial;
        if (/glasses/i.test(m.name)) { o.visible = false; return; }
        m.envMapIntensity = 0.55;
        // soch kartalari: orqa tomoni yoritilsa dog' bo'lib ko'rinadi
        if (/opacity/i.test(m.name)) { m.side = THREE.FrontSide; m.roughness = 1; m.alphaTest = 0.3; } this.materials.push(m);
      }
    });
    this.head = bones['Head'];
    this.sit(bones);

    this.root.position.copy(seatPosition(seat, SEAT_RADIUS));
    this.root.rotation.y = seatAngle(seat) + Math.PI;
    this.root.updateMatrixWorld(true);

    // Tanos o'qlarini har bir suyakning lokal fazosida eslab qolamiz.
    const right = v().set(1, 0, 0).applyQuaternion(this.root.quaternion);
    const up = v().set(0, 1, 0);
    for (const n of ['Spine1', 'Spine2', 'Neck', 'Head', 'MJaw', 'MBottomLip', 'REyeBlinkTop', 'LEyeBlinkTop', 'R_Forearm', 'L_Forearm', 'R_UpperArm']) {
      const bone = bones[n]; if (!bone) continue;
      const inv = bone.getWorldQuaternion(q()).invert();
      this.joints[n] = { bone, rest: bone.quaternion.clone(), x: right.clone().applyQuaternion(inv), y: up.clone().applyQuaternion(inv) };
    }
  }

  private sit(b: Record<string, THREE.Object3D>) {
    const model = this.root.children[0];
    model.updateMatrixWorld(true);
    const hip = b['Pelvis'].getWorldPosition(v());
    model.position.y = 0.6 - hip.y;
    model.position.z = -0.04;
    const d = (x: number, y: number, z: number) => v().set(x, y, z);
    aim(b['Spine'], b['Spine1'], d(0, 1, 0.07));
    aim(b['Spine1'], b['Spine2'], d(0, 1, 0.1));
    aim(b['Neck'], b['Head'], d(0, 1, 0.27));
    for (const [s, k] of [['L', 1], ['R', -1]] as const) {
      // model +z ga qaraydi, chap tomoni +x
      aim(b[`${s}_Thigh`], b[`${s}_Calf`], d(0.14 * k, 0.0, 1));
      aim(b[`${s}_Calf`], b[`${s}_Foot`], d(0.02 * k, -1, 0.02));
      aim(b[`${s}_Foot`], b[`${s}_Toe0`], d(0.05 * k, -0.6, 1));
      aim(b[`${s}_UpperArm`], b[`${s}_Forearm`], d(0.2 * k, -0.93, 0.28));
      const elbow = b[`${s}_Forearm`].getWorldPosition(v());
      const goal = d(0.09 * k, TABLE_TOP + 0.045, 0.45);
      aim(b[`${s}_Forearm`], b[`${s}_Hand`], goal.sub(elbow));
      // kaft pastga: bilak o'qi atrofida burib to'g'rilaymiz
      const hand = b[`${s}_Hand`];
      aim(hand, b[`${s}_Finger2`], d(-0.3 * k, -0.06, 1));
      const axis = b[`${s}_Finger2`].getWorldPosition(v()).sub(hand.getWorldPosition(v())).normalize();
      const across = b[`${s}_Finger4`].getWorldPosition(v()).sub(b[`${s}_Finger1`].getWorldPosition(v())).projectOnPlane(axis).normalize();
      const want = d(k, 0, 0).projectOnPlane(axis).normalize();
      const angle = Math.atan2(across.clone().cross(want).dot(axis), across.dot(want));
      const world = q().setFromAxisAngle(axis, angle).multiply(hand.getWorldQuaternion(q()));
      hand.quaternion.copy(hand.parent!.getWorldQuaternion(q()).invert().multiply(world));
      hand.updateWorldMatrix(false, true);
    }
  }

  private rot(name: string, pitch: number, yaw = 0) {
    const j = this.joints[name]; if (!j) return;
    j.bone.quaternion.copy(j.rest)
      .multiply(q().setFromAxisAngle(j.y, yaw))
      .multiply(q().setFromAxisAngle(j.x, pitch));
  }

  /** Gapirayotganda qo'l harakati; k: 0..1 */
  wave(t: number, k: number) {
    const j = this.joints.R_Forearm;
    if (j) j.bone.quaternion.copy(j.rest).multiply(q().setFromAxisAngle(j.x, -k * (0.45 + 0.18 * Math.sin(t * 5))));
  }

  headPosition(out = v()) { return this.head.getWorldPosition(out); }

  setAlive(alive: boolean) {
    if (alive === this.alive) return;
    this.alive = alive;
    for (const m of this.materials) m.color.setScalar(alive ? 1 : 0.22);
  }

  update(t: number, dt: number) {
    const ease = (a: number, b: number, k: number) => a + (b - a) * Math.min(1, dt * k);
    this.talk = ease(this.talk, this.speaking && this.alive ? 1 : 0, 10);
    this.sleep = ease(this.sleep, this.sleeping && this.alive ? 1 : 0, 2);
    this.out = ease(this.out, this.alive ? 0 : 1, 2);

    if (t > this.glance.until) this.glance = { yaw: (Math.random() - 0.5) * 0.7, until: t + 2.5 + Math.random() * 4 };
    let targetYaw = this.glance.yaw, targetPitch = 0;
    if (this.lookAt) {
      const local = this.root.worldToLocal(this.lookAt.clone());
      targetYaw = THREE.MathUtils.clamp(Math.atan2(local.x, local.z), -1.0, 1.0);
      targetPitch = THREE.MathUtils.clamp((1.2 - local.y) * 0.5, -0.2, 0.3);
    }
    if (this.sleep > 0.5 || this.out > 0.5) targetYaw = 0;
    this.yaw = ease(this.yaw, targetYaw, 3);
    this.pitch = ease(this.pitch, targetPitch, 3);

    const breath = Math.sin(t * 1.6 + this.phase);
    const nod = this.talk * (Math.sin(t * 6.1 + this.phase) * 0.045 + Math.sin(t * 2.3) * 0.035);
    const droop = this.sleep * 0.62 + this.out * 0.55;
    this.rot('Spine1', breath * 0.008 + this.out * 0.12);
    this.rot('Spine2', breath * 0.012, this.yaw * 0.12);
    this.rot('Neck', this.pitch * 0.4 + droop * 0.5 + nod * 0.4, this.yaw * 0.35);
    this.rot('Head', this.pitch * 0.6 + droop * 0.5 + nod, this.yaw * 0.53);

    const mouth = this.talk * Math.max(0, Math.sin(t * 13 + this.phase) * 0.6 + Math.sin(t * 7.3) * 0.4);
    this.rot('MJaw', mouth * 0.2);
    this.rot('MBottomLip', mouth * 0.14);

    if (t > this.blinkAt + 0.13) this.blinkAt = t + 2 + Math.random() * 3.5;
    const closed = Math.max(this.sleep, this.out, t > this.blinkAt ? 1 : 0);
    this.rot('REyeBlinkTop', closed * 0.55);
    this.rot('LEyeBlinkTop', closed * 0.55);

    // gapirayotganda qo'l imo-ishorasi
    const gesture = this.talk * (0.5 + 0.5 * Math.sin(t * 1.9 + this.phase));
    this.rot('R_Forearm', -gesture * 0.28);
  }
}

/** Shlyapa (fedora) — boshga biriktiriladi. */
export function addFedora(c: Character) {
  c.root.updateMatrixWorld(true);
  const felt = new THREE.MeshStandardMaterial({ color: 0x15130f, roughness: 0.85, side: THREE.DoubleSide });
  const band = new THREE.MeshStandardMaterial({ color: 0x5a1116, roughness: 0.6 });
  const hat = new THREE.Group();
  const lathe = (pts: [number, number][]) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 40);
  hat.add(new THREE.Mesh(lathe([[0.098, 0.006], [0.13, 0], [0.165, 0.008], [0.17, 0.018]]), felt));
  hat.add(new THREE.Mesh(lathe([[0.1, 0], [0.097, 0.05], [0.088, 0.093], [0.065, 0.105], [0.03, 0.094], [0, 0.092]]), felt));
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.102, 0.028, 40, 1, true), band); b.position.y = 0.022; hat.add(b);
  hat.traverse((o) => { o.castShadow = true; });
  hat.scale.set(1, 1, 1.14);
  const head = c.headPosition();
  const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(c.root.quaternion);
  hat.position.copy(head).addScaledVector(fwd, 0.012).add(new THREE.Vector3(0, 0.122, 0));
  hat.rotation.set(0.05, c.root.rotation.y, 0, 'YXZ');
  c.root.parent!.add(hat);
  c.head.attach(hat);
}
