// A gloved hand made of tubes. It wraps around the object that it holds.
// Origin: the centre of the grip. The palm is on the right, the fingers go behind the object.

import * as THREE from '/vendor/three/three.module.js';

const FINGERS = [
  { y: 2.7, r: 0.78, length: 1 },
  { y: 0.95, r: 0.84, length: 1.1 },
  { y: -0.8, r: 0.82, length: 1.04 },
  { y: -2.45, r: 0.7, length: 0.84 },
];

const mix = (a, b, k) => a + (b - a) * k;

export class Hand3D {
  constructor(colour, mirrored = false) {
    this.group = new THREE.Group();
    this.hand = new THREE.Group();
    this.group.add(this.hand);
    this.material = new THREE.MeshStandardMaterial({ color: colour, roughness: 0.62 });
    this.tubes = [...FINGERS, {}].map(() => this.#mesh(new THREE.BufferGeometry()));
    this.tips = [...FINGERS, {}].map(() => this.#mesh(new THREE.SphereGeometry(1, 14, 10)));
    this.palm = this.#mesh(new THREE.SphereGeometry(1, 24, 18));
    this.palm.scale.set(1.5, 4.1, 3.9);
    this.heel = this.#mesh(new THREE.SphereGeometry(1, 20, 14));
    this.heel.scale.set(1.7, 2.7, 2.6);
    // The glove stops at the wrist: an arm would hide the glassware.
    this.cuff = new THREE.Group();
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.55, 5.4, 28, 1, true), this.material);
    const roll = new THREE.Mesh(new THREE.TorusGeometry(2.55, 0.26, 10, 32), this.material);
    const inside = new THREE.Mesh(new THREE.CircleGeometry(2.5, 28), new THREE.MeshStandardMaterial({ color: new THREE.Color(colour).multiplyScalar(0.35), roughness: 1, side: THREE.DoubleSide }));
    roll.position.y = inside.position.y = -2.7;
    roll.rotation.x = inside.rotation.x = Math.PI / 2;
    this.cuff.add(tube, roll, inside);
    tube.castShadow = true;
    this.group.add(this.cuff);
    this.hand.scale.x = mirrored ? -1 : 1;
    this.side = mirrored ? -1 : 1;
    this.hand.rotation.order = 'ZYX';
    this.shape = { curl: -1, radius: -1 };
    this.set(0, 1.5);
  }

  #mesh(geometry) {
    const mesh = new THREE.Mesh(geometry, this.material);
    mesh.castShadow = true;
    this.hand.add(mesh);
    return mesh;
  }

  // curl: 0 open, 1 closed around a cylinder of this radius.
  set(curl, radius) {
    if (Math.abs(curl - this.shape.curl) < 0.004 && Math.abs(radius - this.shape.radius) < 0.02) return;
    this.shape = { curl, radius };
    const side = radius + 1.35;
    FINGERS.forEach(({ y, r, length }, i) => {
      const points = [[side, y, 2.4], [side, y, -0.4 * length]];
      const around = radius + r * 0.95;
      for (let k = 1; k <= 4; k++) {
        // Closed: the finger follows the far side of the glass. Open: it points away.
        const angle = -((k * 7.2 * length) / 4 / Math.max(around, 1.6));
        const closed = [Math.cos(angle) * around, y, Math.sin(angle) * around - 0.3];
        const open = [side - 0.12 * k * k * 0.4, y + (y * 0.05 * k), -0.4 * length - k * 1.55 * length];
        points.push(closed.map((v, j) => mix(open[j], v, curl)));
      }
      this.#finger(i, points, r);
    });
    const wrap = radius + 0.75;
    const thumb = [[side, 0.6, 3.4], [side - 0.1, 2, 4.6]];
    for (let k = 1; k <= 3; k++) {
      const angle = 0.45 + (k * 4.6) / 3 / Math.max(wrap, 1.6);
      const closed = [Math.cos(angle) * wrap, 2.1 + k * 0.32, Math.sin(angle) * wrap + 0.2];
      const open = [side - 0.2, 2.6 + k * 1.3, 4.7 - k * 0.5];
      thumb.push(closed.map((v, j) => mix(open[j], v, curl)));
    }
    this.#finger(4, thumb, 0.92);
    this.palm.position.set(side + 0.35, 0.1, 1.7);
    this.heel.position.set(side + 0.4, -0.5, 4.6);
    this.wrist = new THREE.Vector3((side + 0.6) * this.side, -1, 6.4);
  }

  #finger(i, points, r) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    this.tubes[i].geometry.dispose();
    this.tubes[i].geometry = new THREE.TubeGeometry(curve, 14, r, 12);
    this.tips[i].scale.setScalar(r);
    this.tips[i].position.copy(curve.getPoint(1));
  }

  place(x, y, tilt) {
    this.group.position.set(x, y, 0);
    // Free, it shows its back with the fingers up. It turns around the glass while it closes.
    const open = 1 - this.shape.curl;
    this.hand.rotation.set(open * 1.15, open * -1.2 * this.side, -tilt);
    const from = this.wrist.clone().applyEuler(this.hand.rotation);
    // The forearm always comes from the student, in front of the bench.
    const down = new THREE.Vector3(this.side * 0.42, -0.72, 0.55).normalize();
    this.cuff.position.copy(from).addScaledVector(down, 1.2);
    this.cuff.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), down);
  }
}
