// Draws the bench. It only reads the state of the engine and never changes it.

import * as THREE from '/vendor/three/three.module.js';
import { GLASS, capacityOf, lipOf } from '/shared/bench.js';
import { Hand3D } from './hand3d.js';

export const GLOVES = ['#2f7fc1', '#d9731a', '#2f8f5b', '#a23e8c'];
const RAD = Math.PI / 180;

// Inside profiles: [radius, height] from the bottom, heights relative to the centre.
const PROFILE = {
  bottle: [[0, -6.4], [3.5, -6.4], [3.5, 2.6], [1.7, 4.6], [1.7, 6.5]],
  pipette: [[0, -13], [0.12, -13], [0.34, -11.5], [0.34, -4.5], [0.85, -3], [0.85, 3], [0.34, 4.5], [0.34, 13]],
  dropper: [[0, -3.4], [1.4, -3.4], [1.4, 1.6], [0.7, 2.4], [0.7, 3.2]],
  wash: [[0, -6.4], [3.1, -6.4], [3.1, 2.6], [1.3, 4.8], [1.3, 5.6]],
  small: [[0, -3.4], [2.9, -3.4], [2.9, 3.5]],
  flask: [[0, -5.9], [4, -5.9], [4, -5.2], [1.5, 2.8], [1.5, 6]],
  volumetric: [[0, -9.9], [2.2, -9.9], [3.1, -8.6], [3.5, -6.6], [3.1, -4.4], [1.9, -2.6], [1, -1.4], [1, 10]],
  waste: [[0, -4.4], [4.4, -4.4], [4.4, 4.5]],
  burette: [[0, -15], [0.6, -14.6], [0.6, 15]],
};

const GLASS_SHADER = {
  vertexShader: `varying vec3 n; varying vec3 v;
    void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }`,
  fragmentShader: `uniform vec3 colour; uniform float body; varying vec3 n; varying vec3 v;
    void main() {
      vec3 m = normalize(n);
      float edge = 1.0 - abs(dot(m, normalize(v)));
      float shine = pow(max(0.0, dot(reflect(-normalize(vec3(-0.5, 0.75, 0.6)), m), normalize(v))), 40.0);
      gl_FragColor = vec4(mix(colour, vec3(1.0), shine), body + 0.62 * pow(edge, 2.6) + shine * 0.8);
    }`,
};

const glassMaterial = (colour = 0x51707c, body = 0.05) => new THREE.ShaderMaterial({
  ...GLASS_SHADER, uniforms: { colour: { value: new THREE.Color(colour) }, body: { value: body } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
});

const lathe = (points, k = 1) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(Math.max(0.001, r * k), y)), 40);

// Points spread evenly in the liquid space: the surface of a tilted glass is found by counting them.
function fillPoints(profile, n = 420) {
  const [low, high] = [profile[0][1], profile.at(-1)[1]];
  const radiusAt = (y) => {
    for (let i = 1; i < profile.length; i++) {
      const [[r0, y0], [r1, y1]] = [profile[i - 1], profile[i]];
      if (y <= y1 && y1 > y0) return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
    }
    return profile.at(-1)[0];
  };
  const steps = 400;
  const slices = [0];
  for (let i = 0; i < steps; i++) slices.push(slices[i] + radiusAt(low + ((i + 0.5) / steps) * (high - low)) ** 2);
  const total = slices[steps];
  const heightOf = (share) => {
    const wanted = Math.min(1, Math.max(0, share)) * total;
    let i = slices.findIndex((s) => s >= wanted);
    if (i < 1) i = 1;
    const k = (wanted - slices[i - 1]) / (slices[i] - slices[i - 1] || 1);
    return low + ((i - 1 + k) / steps) * (high - low);
  };
  const points = [];
  for (let i = 0; i < n; i++) {
    const y = heightOf((i + 0.5) / n);
    const a = i * 2.39996;
    const r = radiusAt(y) * Math.sqrt((i * 0.61803) % 1);
    points.push([r * Math.cos(a), y]);
  }
  return { heightOf, points };
}

function canvasTexture(w, h, draw) {
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
  draw(canvas.getContext('2d'), w, h);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// true when the PC draws with its processor, because it has no graphics card.
function drawsWithProcessor() {
  const gl = document.createElement('canvas').getContext('webgl');
  const info = gl?.getExtension('WEBGL_debug_renderer_info');
  const name = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '';
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return /swiftshader|llvmpipe|basic render|software/i.test(name);
}

export class Scene {
  constructor(canvas) {
    const slow = drawsWithProcessor();
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !slow, preserveDrawingBuffer: false });
    this.renderer.localClippingEnabled = true;
    this.renderer.shadowMap.enabled = true;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    this.world = new THREE.Scene();
    this.world.background = new THREE.Color(0xd9e2e1);
    this.camera = new THREE.PerspectiveCamera(26, 1, 10, 600);
    this.items = new Map();
    this.hands = new Map();
    this.drops = [];
    this.puddles = [];
    this.clouds = [];
    this.soft = canvasTexture(64, 64, (g) => {
      const r = g.createRadialGradient(32, 32, 2, 32, 32, 31);
      r.addColorStop(0, 'rgba(255,255,255,1)');
      r.addColorStop(0.5, 'rgba(255,255,255,.75)');
      r.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = r;
      g.fillRect(0, 0, 64, 64);
    });
    this.#room();
    if (slow) this.lighter();
    // The bench of a phone is hidden, so without a size, until the lab begins.
    this.resize(1280, 720);
  }

  #room() {
    const { world } = this;
    world.add(new THREE.HemisphereLight(0xffffff, 0xb9c4bf, 1.9));
    const sun = new THREE.DirectionalLight(0xfffaf0, 2.1);
    sun.position.set(-50, 90, 70);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -30, near: 20, far: 260 });
    Object.assign(sun.shadow, { radius: 5, bias: -0.0012, normalBias: 0.35 });
    world.add(sun);

    // White tiles, like the benches of a school laboratory.
    const tiles = (nx, ny) => {
      const t = canvasTexture(256, 256, (g) => {
        g.fillStyle = '#c3cdcb';
        g.fillRect(0, 0, 256, 256);
        for (const [x, y, c] of [[0, 0, '#f3f6f5'], [128, 0, '#eff3f2'], [0, 128, '#eef2f1'], [128, 128, '#f4f7f6']]) {
          g.fillStyle = c;
          g.fillRect(x + 2, y + 2, 124, 124);
        }
      });
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(nx, ny);
      return t;
    };
    const flat = (w, h, map, colour = 0xffffff) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, color: colour, roughness: 0.55 }));
      m.receiveShadow = true;
      world.add(m);
      return m;
    };
    flat(320, 32, tiles(16, 1.6)).position.set(0, 16, -26);
    const wall = flat(320, 90, null, 0xc7d5d1);
    wall.position.set(0, 77, -26);
    const top = flat(320, 60, tiles(16, 3));
    top.rotation.x = -Math.PI / 2;
    top.position.set(0, 0, 4);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(320, 60, 1), new THREE.MeshStandardMaterial({ color: 0x24424c, roughness: 0.7 }));
    edge.position.set(0, -30, 33.6);
    world.add(edge);
    this.shade = canvasTexture(128, 128, (g) => {
      const r = g.createRadialGradient(64, 64, 4, 64, 64, 62);
      r.addColorStop(0, 'rgba(20,40,46,.42)');
      r.addColorStop(1, 'rgba(20,40,46,0)');
      g.fillStyle = r;
      g.fillRect(0, 0, 128, 128);
    });
  }

  // For a PC without a graphics card: no shadow and fewer pixels.
  lighter() {
    this.renderer.shadowMap.enabled = false;
    this.world.traverse((o) => o.material && (o.material.needsUpdate = true));
    this.light = true;
  }

  // Keeps the whole bench visible in any window.
  resize(width, height) {
    // The lighter drawing has about 330,000 points: a big screen is less sharp, and the small one of a phone stays clear.
    if (this.light) this.renderer.setPixelRatio(Math.min(1, Math.max(0.6, Math.sqrt(330000 / (width * height)))));
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    // The edge of the bench stays at the bottom: a narrow window shows more wall, not more dark front.
    const half = Math.max(33, 48 / this.camera.aspect);
    this.wide = { x: 0, y: half - 11, half };
    this.view ??= { ...this.wide };
    this.#look(this.camera, this.view);
    this.far = this.#look(this.camera.clone(), this.wide);
  }

  #look(camera, { x, y, half }) {
    camera.position.set(x, y + half * 0.258, half / Math.tan((camera.fov / 2) * RAD));
    camera.lookAt(x, y, 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    return camera;
  }

  // The camera comes closer when nothing else is to be reached: one hand is on the tap and nobody else works, or the lab is finished.
  // The hands of the camera, 5 and 6, are those of one person: the second one may be free.
  #approach(bench, dt) {
    const glass = bench.items.get('flask') ?? bench.items.get('volumetric');
    const hands = [...bench.hands.values()];
    const tap = hands.find((h) => h.holds === 'tap');
    this.close = Boolean(bench.finished || (tap && hands.every((h) => h === tap || (h.id > 4 && !h.holds))));
    const wanted = this.close ? { x: glass.x, y: 11, half: glass.kind === 'volumetric' ? 15 : 13.5 } : this.wide;
    const k = 1 - Math.exp(-dt * 3.5);
    for (const key of ['x', 'y', 'half']) this.view[key] += (wanted[key] - this.view[key]) * k;
    this.#look(this.camera, this.view);
  }

  // Bench coordinates to pixels of the canvas, when the whole bench is visible.
  project(x, y, z = 0) {
    const p = new THREE.Vector3(x, y, z).project(this.far);
    const { clientWidth: w, clientHeight: h } = this.renderer.domElement;
    return { x: ((p.x + 1) / 2) * w, y: ((1 - p.y) / 2) * h };
  }

  load(bench) {
    for (const { group } of this.items.values()) this.world.remove(group);
    for (const p of [...this.puddles, ...this.drops, ...this.clouds]) this.world.remove(p.mesh ?? p);
    if (this.stand) this.world.remove(this.stand);
    this.items.clear();
    this.puddles = [];
    this.drops = [];
    this.clouds = [];
    this.stand = null;
    for (const item of bench.items.values()) this.items.set(item.id, this.#build(item, bench));
    if (bench.items.has('burette')) this.#buildStand(bench.items.get('burette').x);
  }

  #build(item, bench) {
    const group = new THREE.Group();
    this.world.add(group);
    const view = { group, item };
    const add = (geometry, material, y = 0) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.y = y;
      mesh.castShadow = !material.transparent;
      group.add(mesh);
      return mesh;
    };
    const solid = (colour, roughness = 0.5) => new THREE.MeshStandardMaterial({ color: colour, roughness });

    if (item.kind === 'goggles') {
      const frame = new THREE.TorusGeometry(2, 0.32, 10, 30);
      for (const x of [-2.2, 2.2]) {
        const ring = add(frame, solid(0x1d3b46));
        ring.position.set(x, 0.3, 0);
        const lens = add(new THREE.CircleGeometry(1.9, 28), new THREE.MeshStandardMaterial({ color: 0x9fd3e6, transparent: true, opacity: 0.45, side: THREE.DoubleSide }));
        lens.position.set(x, 0.3, 0);
      }
      return view;
    }
    if (item.kind === 'tap') {
      const teal = solid(0x178a7a, 0.4);
      view.handle = new THREE.Group();
      const bar = new THREE.Mesh(new THREE.BoxGeometry(5.4, 1, 0.9), teal);
      const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 2.4, 20), teal);
      knob.rotation.x = Math.PI / 2;
      view.handle.add(bar, knob);
      view.handle.position.z = 1.4;
      group.add(view.handle);
      const body = add(new THREE.CylinderGeometry(0.42, 0.42, 4, 16), glassMaterial(0x51707c, 0.2));
      body.position.y = 0;
      add(new THREE.CylinderGeometry(0.3, 0.12, 3.4, 14), glassMaterial(0x51707c, 0.25), -3.4);
      return view;
    }

    const profile = PROFILE[item.kind];
    const amber = item.kind === 'dropper';
    view.fill = fillPoints(profile);
    view.plane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
    const wet = { transparent: true, clippingPlanes: [view.plane], depthWrite: false };
    view.surface = new THREE.MeshBasicMaterial({ ...wet, side: THREE.BackSide });
    view.liquid = new THREE.MeshStandardMaterial({ ...wet, side: THREE.FrontSide, roughness: 0.15 });
    const inside = lathe([...profile.map(([r, y]) => [r, y]), [0, profile.at(-1)[1]]], 0.94);
    const cap = add(inside, view.surface);
    const front = add(inside, view.liquid);
    cap.renderOrder = 1;
    front.renderOrder = 2;
    const shell = add(lathe(profile), glassMaterial(amber ? 0x6b3a12 : 0x51707c, amber ? 0.72 : 0.05));
    shell.renderOrder = 3;
    if (['small', 'flask', 'waste', 'volumetric', 'bottle'].includes(item.kind)) {
      const [r, y] = profile.at(-1);
      const lip = add(new THREE.TorusGeometry(r + 0.05, 0.14, 8, 44), glassMaterial(0x51707c, 0.35), y);
      lip.rotation.x = Math.PI / 2;
      lip.renderOrder = 4;
    }
    if (item.kind === 'dropper') {
      const caps = { methylOrange: 0xe0742c, bromothymolBlue: 0x2b6db8, phenolphthalein: 0xd23a86 };
      add(new THREE.CylinderGeometry(0.85, 0.95, 1.5, 24), solid(caps[item.indicator]), 3.7);
      add(new THREE.SphereGeometry(0.62, 18, 12), solid(caps[item.indicator]), 4.9);
    }
    if (item.kind === 'pipette') {
      add(new THREE.SphereGeometry(1.7, 24, 18), solid(0xb5392f, 0.6), 14.2).scale.y = 1.25;
      const mark = add(new THREE.TorusGeometry(0.42, 0.09, 8, 24), solid(0xd23a2a), view.fill.heightOf(item.mark / GLASS.pipette.capacity));
      mark.rotation.x = Math.PI / 2;
    }
    if (item.kind === 'wash') {
      add(new THREE.CylinderGeometry(1.5, 1.6, 1.4, 24), solid(0x2b6db8), 6);
      const spout = add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 6.4, 0], [0.4, 8.6, 0], [2.4, 9, 0], [4.2, 7.4, 0]].map((p) => new THREE.Vector3(...p))), 20, 0.22, 8), solid(0xe9eeee));
      spout.castShadow = true;
    }
    if (item.kind === 'burette') this.#marks(group, 0.63, profile, null, 25, 5, 1);
    if (item.kind === 'volumetric') {
      const line = add(new THREE.TorusGeometry(1.03, 0.08, 8, 30), solid(0xd23a2a), view.fill.heightOf(bench.lab.final_mL / capacityOf(item)));
      line.rotation.x = Math.PI / 2;
    }
    if (item.product) {
      const label = add(new THREE.CylinderGeometry(3.56, 3.56, 4.6, 30, 1, true, -0.95, 1.9), new THREE.MeshStandardMaterial({
        map: canvasTexture(300, 200, (g) => {
          g.fillStyle = '#fbfcfb';
          g.fillRect(0, 0, 300, 200);
          g.fillStyle = '#16323b';
          g.textAlign = 'center';
          g.font = '700 74px system-ui, sans-serif';
          const text = item.product.replace(/\d/g, (d) => '₀₁₂₃₄₅₆₇₈₉'[d]);
          g.font = `700 ${Math.min(74, (74 * 250) / g.measureText(text).width)}px system-ui, sans-serif`;
          g.fillText(text, 150, 125);
        }), roughness: 0.9,
      }), -2.4);
      if (item.kind === 'burette') label.visible = false;
      label.renderOrder = 5;
    }
    if (item.kind !== 'burette') {
      const shade = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.shade, transparent: true, depthWrite: false }));
      shade.rotation.x = -Math.PI / 2;
      shade.scale.setScalar(GLASS[item.kind].r * 3.4 + 1);
      this.world.add(shade);
      view.shade = shade;
      const remove = this.world.remove.bind(this.world, shade);
      group.addEventListener('removed', remove);
    }
    return view;
  }

  // Graduations on a straight glass. "fill" is null when the numbers go down, as on a burette.
  #marks(group, r, profile, fill, capacity, big, small) {
    const points = [];
    for (let v = 0; v <= capacity; v += small) {
      const y = fill ? fill.heightOf(v / capacity) : 14.6 - (v / capacity) * 29;
      const width = v % big === 0 ? 1 : 0.5;
      for (let k = 0; k < 6; k++) {
        const [a, b] = [k, k + 1].map((i) => Math.PI / 2 - 0.55 + (i / 6) * width * 1.1);
        points.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), new THREE.Vector3(Math.cos(b) * r, y, Math.sin(b) * r));
      }
    }
    const lines = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(points), new THREE.LineBasicMaterial({ color: 0x29434d }));
    lines.renderOrder = 6;
    group.add(lines);
  }

  #buildStand(x) {
    const stand = new THREE.Group();
    const metal = new THREE.MeshStandardMaterial({ color: 0x8d999d, roughness: 0.35, metalness: 0.6 });
    const part = (geometry, material, px, py, pz) => {
      const m = new THREE.Mesh(geometry, material);
      m.position.set(px, py, pz);
      m.castShadow = true;
      m.receiveShadow = true;
      stand.add(m);
      return m;
    };
    part(new THREE.CylinderGeometry(0.45, 0.45, 56, 16), metal, x + 7.6, 28, -5);
    part(new THREE.BoxGeometry(17, 1, 10), new THREE.MeshStandardMaterial({ color: 0x3b4a50, roughness: 0.6 }), x + 3, 0.5, -5);
    for (const y of [33, 46]) {
      const arm = part(new THREE.CylinderGeometry(0.3, 0.3, 8.6, 12), metal, x + 3.8, y, -2.6);
      arm.rotation.set(0, 0.6, Math.PI / 2);
    }
    // Magnetic stirrer: it mixes the flask, so the hand can stay on the tap.
    part(new THREE.BoxGeometry(11, 2.2, 9), new THREE.MeshStandardMaterial({ color: 0xf0f3f3, roughness: 0.5 }), x, 1.3, 1);
    part(new THREE.CylinderGeometry(0.6, 0.6, 0.6, 20), new THREE.MeshStandardMaterial({ color: 0x24424c }), x + 3.8, 1.2, 5.6).rotation.x = Math.PI / 2;
    this.stirrer = part(new THREE.CapsuleGeometry(0.28, 1.6, 6, 12), new THREE.MeshStandardMaterial({ color: 0xffffff }), x, 3.1, 0);
    this.stirrer.rotation.z = Math.PI / 2;
    this.world.add(stand);
    this.stand = stand;
  }

  update(bench, hands, dt) {
    for (const view of this.items.values()) this.#item(view, bench, dt);
    this.#streams(bench, dt);
    if (this.stand && this.stirrer) this.stirrer.rotation.y += dt * 9;
    this.#drawHands(bench, hands, dt);
    this.#approach(bench, dt);
    this.renderer.render(this.world, this.camera);
  }

  #item(view, bench, dt) {
    const { item, group } = view;
    group.visible = !item.hidden;
    // The goggles are taken: they come to the eyes of the class during 0.7 s.
    if (item.kind === 'goggles' && item.hidden && (view.worn ??= 0) < 1) {
      view.worn = Math.min(1, view.worn + dt / 0.7);
      group.visible = true;
      group.position.set(item.x, item.y, 0).lerp(this.camera.position, view.worn ** 2 * 0.93);
      return;
    }
    if (view.shade) {
      view.shade.visible = !item.hidden;
      const height = Math.max(0, item.y - (GLASS[item.kind].h / 2));
      const floor = item.id === 'flask' ? 2.46 : 0.03;
      view.shade.position.set(item.x, floor, 0.5);
      view.shade.material.opacity = Math.max(0, 1 - height / 26);
    }
    if (item.kind === 'tap') {
      group.position.set(item.x, item.y, 0);
      view.handle.rotation.z = Math.PI / 2 - item.open * 90 * RAD;
      view.handle.rotation.z = -item.open * 90 * RAD;
      return;
    }
    group.position.set(item.x, item.y, 0);
    group.rotation.z = -item.tilt * RAD;
    if (!view.plane) return;
    const share = item.volume / capacityOf(item);
    let level;
    if (item.kind === 'burette') level = -14.4 + share * 29;
    else if (Math.abs(item.tilt) < 0.5) level = view.fill.heightOf(share);
    else {
      const a = -item.tilt * RAD;
      const heights = view.fill.points.map(([x, y]) => x * Math.sin(a) + y * Math.cos(a)).sort((p, q) => p - q);
      level = heights[Math.min(heights.length - 1, Math.floor(share * heights.length))];
    }
    view.level = item.y + level;
    view.plane.constant = item.volume > 0.02 ? view.level : -1000;
    const [r, g, b, alpha] = bench.colour(item.id);
    const colour = `rgb(${r}, ${g}, ${b})`;
    view.liquid.color.set(colour);
    view.liquid.opacity = Math.min(0.96, 0.24 + alpha * 0.8);
    // A clear liquid needs a dark surface: on a pale projector a light one disappears.
    const clear = alpha < 0.35;
    view.surface.color.set(colour);
    if (clear) view.surface.color.multiplyScalar(0.5);
    else view.surface.color.lerp(new THREE.Color(0xffffff), 0.25);
    view.surface.opacity = clear ? 0.62 : Math.min(0.96, 0.34 + alpha * 0.7);
  }

  #streams(bench, dt) {
    this.flows ??= [];
    for (const f of this.flows) f.visible = false;
    bench.streams.forEach((stream, i) => {
      const from = this.items.get(stream.from);
      const to = stream.to && this.items.get(stream.to);
      const { item } = from;
      const tip = { burette: { x: item.x, y: 17 }, pipette: { x: item.x, y: item.y - 13 } }[item.kind];
      const { x, y } = tip ?? lipOf(item);
      const bottom = to ? to.level ?? to.item.y : 0.05;
      const [r, g, b, alpha] = bench.colour(item.id);
      const colour = new THREE.Color(`rgb(${r}, ${g}, ${b})`).lerp(new THREE.Color(0x7fb0c4), alpha < 0.3 ? 0.6 : 0);
      if (!to) this.#puddle(x, colour);
      if (stream.dripping || stream.drop) {
        if (stream.drop) {
          const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 8), new THREE.MeshStandardMaterial({ color: colour, roughness: 0.1 }));
          mesh.position.set(x, y, 0);
          this.world.add(mesh);
          this.drops.push({ mesh, bottom, speed: 0, stains: item.kind === 'burette' });
        }
        return;
      }
      // A thread of liquid stains the flask without a break.
      if (item.kind === 'burette' && (this.pouring = (this.pouring ?? 0) + dt) > 0.07) {
        this.pouring = 0;
        this.#cloud(bench, bottom);
      }
      const flow = this.flows[i] ??= this.#flow();
      flow.visible = true;
      flow.material.color.copy(colour);
      const width = 0.12 + Math.sqrt(stream.rate) * 0.085;
      flow.scale.set(width, Math.max(0.1, y - bottom), width);
      flow.position.set(x, (y + bottom) / 2, 0);
    });
    this.drops = this.drops.filter((d) => {
      d.speed += 500 * dt;
      d.mesh.position.y -= d.speed * dt;
      if (d.mesh.position.y > d.bottom) return true;
      this.world.remove(d.mesh);
      if (d.stains) this.#cloud(bench, d.bottom);
      return false;
    });
    this.clouds = this.clouds.filter((c) => {
      c.age += dt / c.seconds;
      const { mesh } = c;
      // It sinks, turns with the stirrer and spreads until nothing is left of it.
      const turn = c.turn + c.age * 5;
      const wide = 1.1 + 2.1 * Math.sqrt(Math.min(1, c.age));
      mesh.position.set(c.x + Math.sin(turn) * 1.1 * c.age, c.top - 0.5 - c.age * c.depth, 1.2);
      mesh.scale.set(wide * 1.5, wide, 1);
      mesh.material.opacity = c.strength * Math.max(0, 1 - c.age) ** 0.7;
      if (c.age < 1) return true;
      this.world.remove(mesh);
      return false;
    });
  }

  #cloud(bench, top) {
    const cloud = bench.cloud();
    if (!cloud || this.clouds.length > 40) return;
    const [r, g, b, alpha] = cloud.colour;
    const { x, y } = bench.items.get('flask');
    const mesh = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.soft, color: new THREE.Color(`rgb(${r}, ${g}, ${b})`), transparent: true, depthTest: false, depthWrite: false }));
    mesh.renderOrder = 2.5;
    this.world.add(mesh);
    this.clouds.push({ mesh, x, top, depth: Math.max(0.6, (top - y + 5.9) * 0.55), age: 0, turn: this.clouds.length * 2.4, seconds: cloud.seconds, strength: Math.min(1, alpha * 1.4) });
  }

  #flow() {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.8, 1, 12), new THREE.MeshStandardMaterial({ roughness: 0.1, transparent: true, opacity: 0.75 }));
    this.world.add(mesh);
    return mesh;
  }

  #puddle(x, colour) {
    let puddle = this.puddles.find((p) => Math.abs(p.position.x - x) < 5);
    if (!puddle) {
      puddle = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshStandardMaterial({ color: colour, transparent: true, opacity: 0.55, roughness: 0.05 }));
      puddle.rotation.x = -Math.PI / 2;
      puddle.position.set(x, 0.05 + this.puddles.length * 0.01, 0);
      puddle.scale.set(0.5, 0.4, 1);
      this.world.add(puddle);
      this.puddles.push(puddle);
    }
    if (puddle.scale.x < 7) puddle.scale.multiplyScalar(1.006);
  }

  #drawHands(bench, hands, dt) {
    for (const [id, hand] of this.hands) {
      if (hands.some((h) => h.id === id)) continue;
      this.world.remove(hand.group, hand.ring);
      this.hands.delete(id);
    }
    for (const input of hands) {
      let hand = this.hands.get(input.id);
      if (!hand) {
        const glove = GLOVES[(input.id - 1) % GLOVES.length];
        hand = new Hand3D(glove, input.mirrored);
        Object.assign(hand, { curl: 0, radius: 1.5, at: { x: input.x, y: input.y, tilt: 0 } });
        hand.ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.09, 8, 40), new THREE.MeshBasicMaterial({ color: glove }));
        hand.ring.rotation.x = Math.PI / 2 - 0.35;
        this.hands.set(input.id, hand);
        this.world.add(hand.group, hand.ring);
      }
      const holds = bench.hands.get(input.id)?.holds;
      const item = holds && bench.items.get(holds);
      const wanted = { x: input.x, y: input.y, tilt: Math.max(-60, Math.min(60, input.tilt * 0.5)) };
      let radius = 1.7;
      if (item) {
        const tap = item.kind === 'tap';
        const glass = GLASS[item.kind];
        const a = -item.tilt * RAD;
        const grip = tap ? 0 : glass.grip ?? (item.kind === 'dropper' ? 0 : -glass.h * 0.08);
        Object.assign(wanted, { x: item.x - Math.sin(a) * grip + (tap ? 1.2 * hand.side : 0), y: item.y + Math.cos(a) * grip, tilt: item.tilt });
        radius = tap ? 0.6 : item.kind === 'pipette' ? 0.6 : Math.min(3.7, glass.r + 0.1);
      }
      const k = 1 - Math.exp(-dt * (item ? 30 : 60));
      for (const key of ['x', 'y', 'tilt']) hand.at[key] += (wanted[key] - hand.at[key]) * k;
      hand.curl += ((input.grab ? 1 : 0.12) - hand.curl) * (1 - Math.exp(-dt * 16));
      hand.radius += (radius - hand.radius) * (1 - Math.exp(-dt * 16));
      hand.set(hand.curl, hand.radius);
      hand.place(hand.at.x, hand.at.y, hand.at.tilt * RAD);
      hand.material.opacity = input.stale ? 0.4 : 1;
      hand.material.transparent = Boolean(input.stale);
      hand.group.visible = !bench.finished;
      // The ring shows what this hand would take if it closed now, and where.
      const near = !bench.finished && !input.grab && !input.stale && !item && bench.reach(input);
      hand.ring.visible = Boolean(near);
      if (near) {
        const { r = 2, grip: height = 0 } = GLASS[near.kind] ?? {};
        hand.ring.position.set(near.x, near.y + height, 0);
        hand.ring.scale.setScalar(r + 1.3);
      }
    }
  }
}
