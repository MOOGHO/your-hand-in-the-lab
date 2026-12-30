// Do the real movements of 51 people disturb the lab more than our imitated trembling?
// Data: measure/real-hands.json, made by real-hands-extract.js from the WISDM data set (CC BY 4.0).
//
// The robot decides where to go. The movements of a real forearm are added to the direction and to the
// wrist of its phone. Then everything passes through the code of the application: angles of the phone,
// HandTracker, filter of the screen, bench. The robot never looks at its hand, so it never corrects it.
//
// A pupil who sees the hand drift brings it back. We do not know how fast, so there are three measures:
// only what is faster than 2, 1 or 0.5 turns per second is added. The slower the limit, the harder the test,
// and the more it also counts wanted gestures, for example the spoon that goes to the mouth.
// Limits: the watch is on the wrist, so the movements of the wrist joint are missing, and 20 measures per
// second hide what is faster than 10 Hz. These people were not trying to pour, and did not hold our phone.

import { readFileSync } from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { Bench } from '../shared/bench.js';
import { Student } from '../shared/bot.js';
import { HandTracker, OneEuro, toBench, upFromAngles } from '../shared/gesture.js';
import { firstLabs } from '../server/store.js';
import { quantile, save } from './score.js';

const WORKERS = 6;
const CUTS = [2, 1, 0.5];
const PLAYED = ['D', 'E', 'H', 'K'];
const data = JSON.parse(readFileSync('measure/real-hands.json', 'utf8'));
const labs = firstLabs();

// Angles without their slow part: the average of a sliding window is removed.
function fast(angle, cut) {
  const half = Math.round((0.443 * data.hz) / cut / 2); // this window halves the power at "cut"
  const sum = [0];
  for (const v of angle) sum.push(sum.at(-1) + v);
  return angle.map((v, i) => {
    const [a, b] = [Math.max(0, i - half), Math.min(angle.length, i + half + 1)];
    return v - (sum[b] - sum[a]) / (b - a);
  });
}

// From speeds to the shake in degrees: to the side, up, around the forearm.
function shakeOf(text, cut) {
  const bytes = Buffer.from(text, 'base64');
  const speed = new Int16Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
  return [0, 1, 2].map((n) => {
    let angle = 0;
    const path = [];
    for (let i = n; i < speed.length; i += 3) path.push((angle += speed[i] / 10 / data.hz));
    return fast(path, cut);
  });
}

// Reads the shake 60 times per second. Goes forward then backward, so that the end of the minute does not jump.
function reader(shake, offset) {
  const n = shake[0].length;
  const read = (list, j) => list[Math.floor(j / n) % 2 ? n - 1 - (j % n) : j % n];
  return (frame) => {
    const at = offset + (frame * data.hz) / 60;
    const i = Math.floor(at);
    return shake.map((list) => read(list, i) + (read(list, i + 1) - read(list, i)) * (at - i));
  };
}

// One lab, with the code of the application between the hand and the bench.
function playThrough(lab, shake, options = {}) {
  const bench = new Bench(lab);
  const student = new Student(bench, { seed: 1, reaction: 0.3, ...options });
  const tracker = new HandTracker();
  const see = (alpha, beta, gamma, grab) => tracker.update(upFromAngles({ beta, gamma }), { alpha, beta, gamma }, grab);
  see(100, 10, 0, false); // "centre"
  const [fx, fy, ft] = [new OneEuro(1.6, 0.3), new OneEuro(1.6, 0.3), new OneEuro(1.6, 0.08)];
  for (let frame = 0; frame < 400 * 60 && !student.done; frame++) {
    const move = student.next();
    const [side, up, turn] = shake ? shake(frame) : [0, 0, 0];
    const p = see(100 - (move.x / 44) * 26 - side, 10 + ((move.y - 23) / 21) * 20 + up, move.tilt + turn, move.grab);
    const { x, y } = toBench(p.x, p.y);
    bench.step(1 / 60, [{ ...move, x: fx.next(x, 1 / 60), y: fy.next(y, 1 / 60), tilt: ft.next(p.tilt, 1 / 60) }]);
  }
  const reading = lab.type === 'titration' ? Math.round(bench.added() * 20) / 20 : undefined;
  const { mistakes } = bench.finish({ reading });
  return { good: student.done && !mistakes.length, codes: mistakes.map((m) => m.code) };
}

if (!isMainThread) {
  const out = [];
  for (const { who, code, cut } of workerData) {
    const shake = shakeOf(data.people[who][code], cut);
    labs.forEach(({ id, lab }, k) => out.push({ who, code, cut, id, ...playThrough(lab, reader(shake, Math.floor((k * shake[0].length) / labs.length))) }));
  }
  parentPort.postMessage(out);
} else {
  const spread = (list) => Math.sqrt(list.reduce((s, v) => s + v * v, 0) / list.length);
  const round = (v, n = 2) => Number(v.toFixed(n));
  const count = (plays) => {
    // No interval here: the ten labs of one person look alike, so the plays are not independent.
    const codes = {};
    for (const p of plays) for (const c of p.codes) codes[c] = (codes[c] ?? 0) + 1;
    const good = plays.filter((p) => p.good).length;
    return { withoutMistake: `${good}/${plays.length} (${((100 * good) / plays.length).toFixed(1)} %)`, codes };
  };

  // The same path without any shake, then with the imitated trembling of the robot.
  const control = count(labs.map(({ lab }) => playThrough(lab)));
  const imitated = Object.fromEntries([1, 2, 3, 4, 6].map((tremor) => [tremor, count(labs.flatMap(({ lab }) => [1, 2, 3].map((s) => playThrough(lab, null, { tremor, seed: s * 31 }))))]));

  // How large are the movements? The trembling of the robot is measured in the same way.
  const size = {};
  for (const cut of CUTS) {
    const still = new Student({ lab: {} }, { seed: 5, tremor: 1 });
    still.done = true;
    const path = [[], [], []];
    for (let i = 0; i < 60 * 600; i++) {
      const p = still.next();
      if (i % 3 === 0) [(p.x * 26) / 44, ((p.y - 24) * 20) / 21, p.tilt].forEach((v, n) => path[n].push(v));
    }
    const rows = (size[cut] = { robot: path.map((a) => round(spread(fast(a, cut)))) });
    for (const [code, name] of Object.entries(data.activities)) {
      const hands = data.people.filter((p) => p[code]).map((p) => shakeOf(p[code], cut).map(spread));
      rows[name] = [0, 1, 2].map((n) => round(quantile(hands.map((h) => h[n]), 0.5)));
    }
  }

  const jobs = CUTS.flatMap((cut) => PLAYED.flatMap((code) => data.people.flatMap((p, who) => (p[code] ? [{ who, code, cut }] : []))));
  const all = (await Promise.all(Array.from({ length: WORKERS }, (_, w) => new Promise((ok, no) => {
    new Worker(new URL(import.meta.url), { workerData: jobs.filter((_, i) => i % WORKERS === w) }).on('message', ok).on('error', no);
  })))).flat();

  const plays = {};
  for (const cut of CUTS) {
    (plays[cut] ??= {}).all = count(all.filter((p) => p.cut === cut));
    for (const code of PLAYED) {
      const mine = all.filter((p) => p.cut === cut && p.code === code);
      const people = [...new Set(mine.map((p) => p.who))].map((who) => mine.filter((p) => p.who === who && p.good).length);
      plays[cut][data.activities[code]] = { ...count(mine), people: people.length, peopleWithTenGoodLabs: people.filter((n) => n === labs.length).length, medianGoodLabs: quantile(people, 0.5) };
    }
  }
  console.log('control', control, 'imitated', imitated);
  for (const cut of CUTS) {
    console.log(`faster than ${cut} Hz: side, up, turn in degrees, median of the people`, size[cut]);
    console.log(plays[cut]);
  }
  save('real-hands', { source: data.source, licence: data.licence, people: data.people.length, labs: labs.length, control, imitated, sizeInDegrees: size, plays });
}
