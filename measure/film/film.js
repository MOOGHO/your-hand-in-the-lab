// An imaginary camera: it films a 3D hand that does what the robot student wants.
// film() replaces getUserMedia, so everything after the camera is the real application.

import * as THREE from 'three';
import { GLTFLoader } from './GLTFLoader.js';

const V = THREE.Vector3;
const Q = THREE.Quaternion;
const RAD = Math.PI / 180;
const [W, H, FOV, FAR] = [640, 480, 50, 0.5];
const GRIPS = { open: [8, 8, 5, 0, 0], hold: [55, 55, 32, 30, 24] };
const FINGERS = ['index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'];
const KNUCKLES = FINGERS.map((f) => `${f}-phalanx-proximal`);

export async function studio({ skin = 0xb5764e, light = 1 } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(W, H, false);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x98a4a6).multiplyScalar(light);
  const camera = new THREE.PerspectiveCamera(FOV, W / H, 0.01, 10);
  camera.position.z = FAR;
  const sun = new THREE.DirectionalLight(0xffffff, 2 * light);
  sun.position.set(0.5, 1, 1);
  scene.add(sun, new THREE.HemisphereLight(0xffffff, 0x887766, 1.6 * light));
  const { scene: model } = await new GLTFLoader().loadAsync(new URL('./hand.glb', import.meta.url).href);
  const bones = {};
  const material = new THREE.MeshStandardMaterial({ color: skin, roughness: 0.65 });
  model.traverse((o) => {
    if (o.isSkinnedMesh) Object.assign(o, { material, frustumCulled: false });
    bones[o.name] = o;
  });
  const group = new THREE.Group();
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.027, 0.34, 24), material);
  arm.position.set(0.033, 0.221, 0.01);
  group.add(model, arm);
  scene.add(group);
  const rest = Object.fromEntries(Object.entries(bones).map(([name, b]) => [name, [b.position.clone(), b.quaternion.clone()]]));
  // The arm points at the camera, the thumb is on top.
  const facing = new Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new V(-1, 0, 0), new V(0, 0, -1), new V(0, -1, 0)));

  function bend(names, axis, angles) {
    names.forEach((name, i) => {
      const q = new Q().setFromAxisAngle(axis, angles[i] * RAD);
      const centre = bones[name].position.clone();
      for (const b of names.slice(i).map((n) => bones[n])) {
        b.position.sub(centre).applyQuaternion(q).add(centre);
        b.quaternion.premultiply(q);
      }
    });
  }

  function grip(k) {
    for (const [name, [p, q]] of Object.entries(rest)) {
      bones[name].position.copy(p);
      bones[name].quaternion.copy(q);
    }
    group.quaternion.identity();
    group.updateMatrixWorld(true);
    const local = bones.wrist.parent.getWorldQuaternion(new Q()).invert();
    const [across, along] = [new V(0, 0, 1), new V(0, 1, 0)].map((v) => v.applyQuaternion(local));
    const a = GRIPS.open.map((v, i) => v + (GRIPS.hold[i] - v) * k);
    for (const f of FINGERS) bend(['phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'].map((part) => `${f}-${part}`), across, [-a[0], -a[1], -a[2], 0]);
    bend(['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip'], along, [a[3], a[4], 0, 0]);
  }

  const wanted = { x: 0, y: 0, roll: 0, closed: 0 };
  const now = { closed: 0 };
  // x, y: from -1 to 1 for the student, roll in degrees, clockwise for the student.
  function draw(dt) {
    now.closed += Math.max(-dt / 0.2, Math.min(dt / 0.2, wanted.closed - now.closed));
    grip(now.closed);
    group.quaternion.copy(facing).premultiply(new Q().setFromAxisAngle(new V(0, 0, 1), wanted.roll * RAD));
    group.position.set(0, 0, 0);
    group.updateMatrixWorld(true);
    const palm = KNUCKLES.reduce((sum, name) => sum.add(bones[name].getWorldPosition(new V())), new V()).divideScalar(4);
    const size = 2 * FAR * Math.tan((FOV / 2) * RAD) * 0.31;
    group.position.set(-wanted.x * size * (W / H), wanted.y * size, 0).sub(palm);
    renderer.render(scene, camera);
  }
  return { wanted, draw, canvas: renderer.domElement };
}

export async function film(look) {
  const { wanted, draw, canvas } = await studio(look);
  let last = performance.now();
  setInterval(() => {
    const t = performance.now();
    draw((t - last) / 1000);
    last = t;
  }, 33);
  navigator.mediaDevices.getUserMedia = async () => canvas.captureStream(30);
  return wanted;
}
