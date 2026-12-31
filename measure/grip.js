// Teaches a small neural network to know a closed hand from an open one, then tests it on films that it has never seen.
//   node measure/grip.js          trains and tests with the points kept in grip-films.json (less than a minute)
//   node measure/grip.js --film   films the 3D hand again first (Chrome or Edge, a few minutes)
// With --small, the same for the small hand model of the slow devices: its points are less exact, so it has its own network.

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { random } from '../shared/bot.js';
import { CameraHand, readHand } from '../shared/camera-hand.js';
import { answer, closedness, shapeOf } from '../shared/grip.js';
import { MODELS } from '../shared/grip-model.js';
import { launch, startServer } from './browser.js';
import { openStudio } from './film/studio.js';
import { save } from './score.js';

const EYE = process.argv.includes('--small') ? 'small' : 'full';
const NAME = EYE === 'small' ? 'grip-small' : 'grip';
const FILE = EYE === 'small' ? 'measure/grip-films-small.json' : 'measure/grip-films.json';
const FPS = 12;
const SKINS = [0x3b2417, 0x5a3825, 0xb5764e, 0xe0b090];

// One lesson: another person, another arm, another way to hold. The hand closes, turns, comes back and opens.
function lesson(rnd) {
  const between = (a, b) => a + (b - a) * rnd();
  const place = () => ({ x: between(-0.9, 0.9), y: between(-0.9, 0.8) });
  const open = between(0, 0.35);
  return [
    { set: { ...place(), up: between(0, 70), aside: between(-35, 35), near: between(-0.12, 0.12), roll: between(-15, 15), held: ['hold', 'hold', 'fist', 'pinch'][Math.floor(rnd() * 4)], habit: [0, 1, 2, 3].map(() => between(0.85, 1.2)), closed: open }, seconds: 0.35 },
    { to: place(), seconds: 0.35 }, { set: { closed: between(0.6, 1) }, seconds: 0.4 }, { to: { roll: between(-20, 90) }, seconds: 0.4 }, { to: { ...place(), roll: 0 }, seconds: 0.4 }, { set: { closed: open }, seconds: 0.4 },
  ];
}

// One test: the setting with a frank hand, then eight objects taken with a hand of its own.
function test(rnd, { open, closed, ...own }) {
  const place = () => ({ x: rnd() * 1.7 - 0.85, y: rnd() * 1.6 - 0.9 });
  const steps = [{ set: { ...own, held: 'hold' }, seconds: 1.2, setting: true }, { set: { closed: 1 }, seconds: 1.2, setting: true }, { set: { closed: open, held: own.held }, seconds: 0.6, setting: true }];
  for (const roll of [25, 45, 60, 80]) for (const seconds of [0.3, 0.7]) steps.push({ to: place(), seconds: 0.5 }, { set: { closed }, seconds: 0.5 }, { to: place(), seconds: 0.5 }, { to: { roll }, seconds }, { seconds: 0.3 }, { to: { roll: 0 }, seconds }, { seconds: 0.2 }, { set: { closed: open }, seconds: 0.5 });
  return steps;
}
const TESTS = [
  { up: 0, held: 'hold', open: 0, closed: 1 }, { up: 0, held: 'hold', open: 0.25, closed: 0.7 }, { up: 30, held: 'hold', open: 0.25, closed: 0.7 }, { up: 60, held: 'hold', open: 0.25, closed: 0.7 },
  { up: 0, held: 'pinch', open: 0.2, closed: 1 }, { up: 30, held: 'pinch', open: 0.2, closed: 1 }, { up: 60, held: 'pinch', open: 0.2, closed: 0.9 }, { up: 30, aside: 30, held: 'hold', open: 0.3, closed: 0.8 },
  { up: 40, aside: -30, held: 'hold', open: 0.3, closed: 0.8 }, { up: 0, held: 'hold', open: 0.35, closed: 0.65 }, { up: 45, held: 'fist', open: 0.3, closed: 0.9 }, { up: 20, held: 'fist', open: 0.1, closed: 1 },
];

async function filmAll() {
  const studio = await openStudio();
  const server = await startServer();
  // Each frame: what the hand did, and the 21 points in thousandths.
  const record = (page, { look, steps }) => page.run(`(async () => {
    const { studio } = await import('${studio.url}/film.js');
    const { wanted, draw, canvas } = await studio(${JSON.stringify(look)});
    const frames = [];
    for (const [step, { set = {}, to = {}, seconds }] of ${JSON.stringify(steps)}.entries()) {
      Object.assign(wanted, set);
      const from = { ...wanted };
      const n = Math.max(1, Math.round(seconds * ${FPS}));
      for (let i = 1; i <= n; i++) {
        const k = (1 - Math.cos((Math.PI * i) / n)) / 2;
        for (const key of Object.keys(to)) wanted[key] = from[key] + (to[key] - from[key]) * k;
        draw(1 / ${FPS});
        const image = await createImageBitmap(canvas);
        eye.postMessage(image, [image]);
        const { found: [points] } = await answer();
        frames.push([step, i === n || i > 2 ? 1 : 0, Number(wanted.closed.toFixed(2)), points ? points.flat().map((v) => Math.round(v * 1000)) : null]);
      }
    }
    return frames;
  })()`);
  const rnd = random(20261230);
  const lessons = Array.from({ length: 24 }, (_, i) => ({ look: { skin: SKINS[i % 4], light: 0.6 + 0.5 * rnd() }, steps: Array.from({ length: 12 }, () => lesson(rnd)).flat() }));
  const tests = TESTS.map((t, i) => ({ about: t, look: { skin: SKINS[(i + 2) % 4], light: i % 2 ? 1 : 0.75 }, steps: test(random(900 + i), t) }));
  const jobs = [...lessons, ...tests];
  // Four browsers: the pages of a single one would wait for each other.
  await Promise.all([0, 1, 2, 3].map(async (first) => {
    const browser = await launch({ args: ['--ignore-gpu-blocklist', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : [])] });
    try {
      const page = await browser.page('about:blank', { w: 640, h: 480 });
      await page.call('Page.setBypassCSP', { enabled: true });
      // Any page of the application gives its eye. This one draws nothing in 3D.
      await page.call('Page.navigate', { url: `${server.url}/teacher/` });
      await page.until('document.readyState === "complete"');
      await page.run(`window.eye = new Worker('/eye.js?${EYE === 'small' ? 1 : 0}'); window.answer = () => new Promise((ok) => { eye.onmessage = ({ data }) => ok(data); }); answer().then(() => eye.postMessage(1))`);
      for (let i = first; i < jobs.length; i += 4) jobs[i].frames = await record(page, jobs[i]);
    } finally {
      await browser.close();
    }
  }));
  server.stop();
  studio.close();
  const settings = (steps) => steps.filter((s) => s.setting).length;
  writeFileSync(FILE, JSON.stringify({ fps: FPS, lessons: lessons.map(({ look, frames }) => ({ look, frames })), tests: tests.map(({ about, look, steps, frames }) => ({ about, look, settings: settings(steps), frames })) }));
}

if (process.argv.includes('--film') || !existsSync(FILE)) await filmAll();
const { lessons, tests } = JSON.parse(readFileSync(FILE, 'utf8'));
const pointsOf = (flat) => flat && Array.from({ length: 21 }, (_, i) => flat.slice(i * 3, i * 3 + 3).map((v) => v / 1000));
const ASPECT = 4 / 3;

// --- The lessons -----------------------------------------------------------------
// The images where the fingers are still moving are left out.
const examples = lessons.flatMap((l) => l.frames).filter(([, still, , flat]) => still && flat).map(([, , closed, flat]) => ({ x: shapeOf(pointsOf(flat), ASPECT), y: closed > 0.5 ? 1 : 0 }));
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
const middle = examples[0].x.map((_, i) => mean(examples.map((e) => e.x[i])));
const spread = middle.map((m, i) => Math.sqrt(mean(examples.map((e) => (e.x[i] - m) ** 2))));
for (const e of examples) e.x = e.x.map((v, i) => (v - middle[i]) / spread[i]);

// 16 neurons, taught by groups of 100 images with the method called Adam.
function teach(examples, { neurons = 16, turns = 150, step = 0.002, keepSmall = 0.0005 } = {}) {
  const rnd = random(5);
  const size = examples[0].x.length;
  const some = (n) => Array.from({ length: n }, () => (rnd() * 2 - 1) * Math.sqrt(6 / (size + neurons)));
  const net = { inner: Array.from({ length: neurons }, () => some(size + 1)), outer: some(neurons + 1) };
  const lists = [...net.inner, net.outer];
  const zeros = () => lists.map((l) => new Array(l.length).fill(0));
  const [speed, power] = [zeros(), zeros()];
  let count = 0;
  for (let turn = 0; turn < turns; turn++) {
    const order = examples.map((e) => [rnd(), e]).sort((a, b) => a[0] - b[0]).map(([, e]) => e);
    for (let first = 0; first < order.length; first += 100) {
      const group = order.slice(first, first + 100);
      const slope = zeros();
      for (const { x, y } of group) {
        const wrong = (1 / (1 + Math.exp(-answer(net, x))) - y) / group.length;
        net.inner.forEach((neuron, k) => {
          const out = x.reduce((s, v, i) => s + v * neuron[i], neuron[size]);
          if (out <= 0) return;
          slope[neurons][k] += wrong * out;
          const back = wrong * net.outer[k];
          for (let i = 0; i < size; i++) slope[k][i] += back * x[i];
          slope[k][size] += back;
        });
        slope[neurons][neurons] += wrong;
      }
      count++;
      lists.forEach((list, k) => list.forEach((v, i) => {
        // The network must not learn this 3D hand by heart: its numbers are kept small.
        const s = slope[k][i] + (i < list.length - 1 ? keepSmall * v : 0);
        speed[k][i] = 0.9 * speed[k][i] + 0.1 * s;
        power[k][i] = 0.999 * power[k][i] + 0.001 * s * s;
        list[i] = v - (step * speed[k][i]) / (1 - 0.9 ** count) / (Math.sqrt(power[k][i] / (1 - 0.999 ** count)) + 1e-8);
      }));
    }
  }
  return net;
}
const short = (list) => list.map((v) => (Array.isArray(v) ? short(v) : Number(v.toPrecision(4))));
const net = teach(examples);
const model = { middle: short(middle), spread: short(spread), inner: short(net.inner), outer: short(net.outer) };
// The application now decides with these numbers.
MODELS[EYE] = model;
const written = Object.entries(MODELS).map(([eye, m]) => `  ${eye}: {\n${Object.entries(m).map(([k, v]) => `    ${k}: ${JSON.stringify(v).replaceAll('],[', '],\n      [')},`).join('\n')}\n  },`);
writeFileSync('shared/grip-model.js', `// Written by measure/grip.js: do not edit.\nexport const MODELS = {\n${written.join('\n')}\n};\n`);

// --- The tests ---------------------------------------------------------------------
// The first version looked at the gap between the fingers and the wrist, and at the gap between the thumb and the first finger.
function gapOf(points) {
  const p = points.map(([x, y, z]) => [x * ASPECT, y, z * ASPECT]);
  const far = (a, b) => Math.hypot(...p[a].map((v, i) => v - p[b][i]));
  return [[5, 8], [9, 12], [13, 16], [17, 20]].reduce((sum, [knuckle, end]) => sum + far(end, 0) / far(knuckle, 0), 0) / 4 + (0.85 * far(4, 8)) / far(5, 17);
}
const accuracy = (known) => {
  const seen = tests.flatMap((t) => t.frames.filter(([step, still, , flat]) => step >= t.settings && still && flat).map(([, , closed, flat]) => known(pointsOf(flat)) === closed > 0.5));
  return seen.filter(Boolean).length / seen.length;
};
// The first version, as it was: the limits are taken between the open and the closed hand of the setting.
function firstVersion() {
  const seen = [[], []];
  let [grab, count, since, zero, take, release] = [false, 0, 0, 0];
  return (points, now, step) => {
    if (step < 2) return void (points && seen[step].push(gapOf(points)));
    if (!take) {
      const [open, closed] = seen.map((l) => l.slice(-10).sort((a, b) => a - b)[5]);
      [take, release] = [closed + 0.4 * (open - closed), closed + 0.65 * (open - closed)];
    }
    if (!points) {
      count = 0;
      return grab;
    }
    const { roll } = readHand(points, ASPECT);
    const shut = gapOf(points) < (grab ? release : take);
    if (shut === grab) {
      count = 0;
      return grab;
    }
    if (++count === 1) since = now;
    if (count < 2 || (!shut && Math.abs(roll - zero) * 1.35 > 12 && now - since < 200)) return grab;
    count = 0;
    zero = roll;
    return (grab = shut);
  };
}
function newVersion() {
  const hand = new CameraHand(undefined, EYE);
  return (points, now) => (hand.see(points, ASPECT, now), hand.state.grab);
}
// Eight objects in each test. The hand is closed from the second to the seventh of the eight steps of an object.
function judge(version) {
  const found = { missed: 0, dropped: 0, falseGrips: 0 };
  for (const { settings, frames } of tests) {
    const decide = version();
    const objects = Array.from({ length: 8 }, () => ({ taken: 0, lost: 0, wrong: 0 }));
    let before = false;
    frames.forEach(([step, , , flat], i) => {
      const grab = Boolean(decide(pointsOf(flat), (i * 1000) / FPS, step));
      const [object, part] = [Math.floor((step - settings) / 8), (step - settings) % 8];
      const now = objects[object];
      if (now && grab !== before) now[grab ? (part > 0 && part < 7 ? 'taken' : 'wrong') : part < 7 ? 'lost' : 'opened']++;
      before = grab;
    });
    for (const o of objects) {
      if (!o.taken) found.missed++;
      else if (o.lost) found.dropped++;
      found.falseGrips += o.wrong;
    }
  }
  return found;
}

const trained = (points) => closedness(points, ASPECT, EYE) > 0;
const result = { objects: 8 * tests.length, hands: tests.length, lessonImages: examples.length, rightImageByImage: Number(accuracy(trained).toFixed(3)), before: judge(firstVersion), after: judge(newVersion) };
console.log(JSON.stringify(result, null, 1));
save(NAME, { limit: 'one 3D hand, filmed with four colours of skin and many arms and grips: no real hand has been filmed yet', ...result });
