// Makes measure/real-hands.json from the WISDM data set (51 people, a watch on the wrist of the main hand).
// Usage: node measure/real-hands-extract.js <folder "wisdm-dataset/raw/watch">
//
// Weiss, G. (2019). WISDM Smartphone and Smartwatch Activity and Biometrics Dataset. UCI Machine Learning
// Repository. https://doi.org/10.24432/C5HK59. Licence CC BY 4.0. We changed the data: see "turns" below.

import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const HZ = 20;
const SECONDS = 60;
const KEPT = { D: 'sitting', E: 'standing', H: 'eating soup', K: 'drinking from a cup', A: 'walking' };
const folder = process.argv[2];

// Lines are "person,activity,time in ns,x,y,z;".
function read(file) {
  const byActivity = {};
  let bad = 0;
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    const [, activity, ...rest] = line.replace(';', '').split(',');
    const [t, x, y, z] = rest.map(Number);
    if (rest.length !== 4 || ![t, x, y, z].every(Number.isFinite)) bad++;
    else (byActivity[activity] ??= []).push([t / 1e9, x, y, z]);
  }
  for (const rows of Object.values(byActivity)) rows.sort((a, b) => a[0] - b[0]);
  return { byActivity, bad };
}

// The longest part without a hole.
function longest(rows) {
  let best = [0, 0];
  for (let from = 0, i = 1; i <= rows.length; i++) {
    if (i < rows.length && rows[i][0] - rows[i - 1][0] < 0.2) continue;
    if (i - from > best[1] - best[0]) best = [from, i];
    from = i;
  }
  return rows.slice(...best);
}

// Value at each time of "times", by a straight line between two measures.
function at(rows, times) {
  let i = 0;
  return times.map((t) => {
    while (i < rows.length - 2 && rows[i + 1][0] < t) i++;
    const [a, b] = [rows[i], rows[i + 1]];
    const k = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0] || 1)));
    return [1, 2, 3].map((n) => a[n] + (b[n] - a[n]) * k);
  });
}

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => a.map((v) => v / (Math.hypot(...a) || 1));

// How fast the forearm turns, in degrees per second: to the side, up, and around itself.
// The forearm is the x axis of the watch. Gravity, smoothed over half a second, says where "up" is.
function turns(gyro, accel) {
  let up = accel[0];
  return gyro.map((w, i) => {
    up = up.map((v, n) => v + (accel[i][n] - v) / (HZ / 2));
    const f = [1, 0, 0];
    const u = unit(up);
    const across = unit(cross(f, u)); // to the side of the forearm, level with the floor
    const over = cross(across, f); // above the forearm
    return [dot(w, over), dot(w, across), w[0]].map((v) => (v * 180) / Math.PI);
  });
}

const people = [];
const left = [];
let badLines = 0;
for (const name of readdirSync(join(folder, 'gyro')).filter((f) => f.endsWith('.txt')).sort()) {
  const id = name.match(/data_(\d+)_/)[1];
  const gyro = read(join(folder, 'gyro', name));
  const accel = read(join(folder, 'accel', name.replace('gyro', 'accel')));
  badLines += gyro.bad + accel.bad;
  const person = {};
  for (const activity of Object.keys(KEPT)) {
    const g = longest(gyro.byActivity[activity] ?? []);
    const a = longest(accel.byActivity[activity] ?? []);
    const from = Math.max(g[0]?.[0] ?? Infinity, a[0]?.[0] ?? Infinity);
    const to = Math.min(g.at(-1)?.[0] ?? -Infinity, a.at(-1)?.[0] ?? -Infinity);
    if (!(to - from >= SECONDS)) {
      left.push(`${id} ${KEPT[activity]}: ${Math.max(0, to - from || 0).toFixed(0)} s`);
      continue;
    }
    const start = (from + to - SECONDS) / 2; // the middle: the start and the end are often another gesture
    const times = Array.from({ length: SECONDS * HZ }, (_, i) => start + i / HZ);
    const whole = turns(at(g, times), at(a, times));
    person[activity] = Buffer.from(Int16Array.from(whole.flat(), (v) => Math.round(v * 10)).buffer).toString('base64');
  }
  people.push(person);
}
writeFileSync('measure/real-hands.json', `${JSON.stringify({
  source: 'Weiss, G. (2019). WISDM Smartphone and Smartwatch Activity and Biometrics Dataset. https://doi.org/10.24432/C5HK59',
  licence: 'CC BY 4.0',
  changes: `${SECONDS} s from the middle of each activity, watch only, turned into degrees per second of the forearm (side, up, around itself), ${HZ} per second, stored as 16-bit integers of 0.1 in base64`,
  hz: HZ, seconds: SECONDS, activities: KEPT, people,
})}\n`);
console.log({ people: people.length, badLines, leftOut: left });
