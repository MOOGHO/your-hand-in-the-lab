// An imaginary camera: it films a 3D hand that does what the robot student wants.
// film() replaces getUserMedia, so everything after the camera is the real application.

import * as THREE from 'three';
import { GLTFLoader } from './GLTFLoader.js';

const V = THREE.Vector3;
const Q = THREE.Quaternion;
const RAD = Math.PI / 180;
const [W, H, FOV, FAR] = [640, 480, 50, 0.5];
// Bend of the three joints of a finger, and of the thumb, in degrees.
// pinch: the thumb and the first finger only, like on a pipette. The other fingers stay almost straight.
const FLAT = [8, 8, 5];
const GRIPS = { hold: { fingers: [55, 55, 32], thumb: [30, 24] }, fist: { fingers: [80, 88, 50], thumb: [34, 34] }, pinch: { fingers: [48, 52, 28], thumb: [30, 26], others: [12, 12, 8] } };
const FINGERS = ['index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'];
const KNUCKLES = FINGERS.map((f) => `${f}-phalanx-proximal`);

// pair: a second hand, the left one, films with the first. A hand of glb is a right hand, so the left one is seen in a mirror.
export async function studio({ skin = 0xb5764e, light = 1, pair = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(W, H, false);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x98a4a6).multiplyScalar(light);
  const camera = new THREE.PerspectiveCamera(FOV, W / H, 0.01, 10);
  camera.position.z = FAR;
  const sun = new THREE.DirectionalLight(0xffffff, 2 * light);
  sun.position.set(0.5, 1, 1);
  scene.add(sun, new THREE.HemisphereLight(0xffffff, 0x887766, 1.6 * light));
  const material = new THREE.MeshStandardMaterial({ color: skin, roughness: 0.65 });
  const hands = [await addHand(scene, material, 1), ...(pair ? [await addHand(scene, material, -1)] : [])];
  function draw(dt) {
    for (const hand of hands) hand.pose(dt);
    renderer.render(scene, camera);
  }
  return { wanted: hands[0].wanted, left: hands[1]?.wanted, draw, canvas: renderer.domElement };
}

async function addHand(scene, material, side) {
  const { scene: model } = await new GLTFLoader().loadAsync(new URL('./hand.glb', import.meta.url).href);
  const bones = {};
  model.traverse((o) => {
    if (o.isSkinnedMesh) Object.assign(o, { material, frustumCulled: false });
    bones[o.name] = o;
  });
  const group = new THREE.Group();
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.027, 0.34, 24), material);
  arm.position.set(0.033, 0.221, 0.01);
  group.add(model, arm);
  const mirror = new THREE.Group();
  mirror.add(group);
  scene.add(mirror);
  const rest = Object.fromEntries(Object.entries(bones).map(([name, b]) => [name, [b.position.clone(), b.quaternion.clone()]]));
  // The arm points at the camera, the thumb is on top.
  const facing = new Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new V(-1, 0, 0), new V(0, 0, -1), new V(0, -1, 0)));
  group.updateMatrixWorld(true);
  const local = bones.wrist.parent.getWorldQuaternion(new Q()).invert();
  const [across, along] = [new V(0, 0, 1), new V(0, 1, 0)].map((v) => v.applyQuaternion(local));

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

  function grip(k, { held, habit }) {
    for (const [name, [p, q]] of Object.entries(rest)) {
      bones[name].position.copy(p);
      bones[name].quaternion.copy(q);
    }
    const { fingers, thumb, others } = GRIPS[held];
    FINGERS.forEach((f, i) => {
      const goal = i && others ? others.map((v) => v * i) : fingers;
      bend(['phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'].map((part) => `${f}-${part}`), across, [...goal.map((v, j) => -(FLAT[j] + (v - FLAT[j]) * k) * habit[i]), 0]);
    });
    bend(['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip'], along, [thumb[0] * k, thumb[1] * k, 0, 0]);
  }

  // x, y: from -1 to 1 for the student, roll in degrees, clockwise for the student.
  // near: how much closer than half a metre the hand is, in metres. habit: how much each finger bends, for this person.
  // up: the forearm rises from the table instead of pointing at the camera. aside: it comes from the side. In degrees.
  // closed: 0 is a flat hand and 1 a fist around a bottle; a tired or careful hand stays between them.
  const wanted = { x: 0, y: 0, roll: 0, up: 0, aside: 0, near: 0, closed: 0, held: 'hold', habit: [1, 1, 1, 1] };
  const now = { closed: 0 };
  function pose(dt) {
    now.closed += Math.max(-dt / 0.2, Math.min(dt / 0.2, wanted.closed - now.closed));
    grip(now.closed, wanted);
    group.quaternion.copy(facing);
    for (const [axis, degrees] of [[new V(1, 0, 0), -wanted.up], [new V(0, 1, 0), wanted.aside], [new V(0, 0, 1), side * wanted.roll]]) group.quaternion.premultiply(new Q().setFromAxisAngle(axis, degrees * RAD));
    group.position.set(0, 0, 0);
    mirror.scale.x = 1;
    mirror.updateMatrixWorld(true);
    const palm = KNUCKLES.reduce((sum, name) => sum.add(bones[name].getWorldPosition(new V())), new V()).divideScalar(4);
    const size = 2 * (FAR - wanted.near) * Math.tan((FOV / 2) * RAD) * 0.31;
    group.position.set(-side * wanted.x * size * (W / H), wanted.y * size, wanted.near).sub(palm);
    mirror.scale.x = side;
  }
  return { wanted, pose };
}

// Returns what the hand must do. With a pair, ".left" is the other hand.
export async function film(look) {
  const { wanted, left, draw, canvas } = await studio(look);
  let last = performance.now();
  setInterval(() => {
    const t = performance.now();
    draw((t - last) / 1000);
    last = t;
  }, 33);
  navigator.mediaDevices.getUserMedia = async () => canvas.captureStream(30);
  return Object.assign(wanted, { left });
}
