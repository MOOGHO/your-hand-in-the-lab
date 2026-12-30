// Whole labs by camera: a filmed 3D hand, the real page, MediaPipe, the bench, the report.
// The robot student looks at the bench and at its own hand on the screen, like a student.

import { writeFile } from 'node:fs/promises';
import { launch, sleep, startServer } from './browser.js';
import { SIXTY } from './drive.js';
import { openStudio } from './film/studio.js';
import { save } from './score.js';

const studio = await openStudio();
const server = await startServer();
const browser = await launch({ args: ['--ignore-gpu-blocklist', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : [])] });

async function whole(lab, { plan = {}, look = {}, mobile = false } = {}) {
  const page = await browser.page('about:blank', { w: mobile ? 844 : 1280, h: mobile ? 390 : 720, mobile, before: SIXTY });
  // The film comes from another address, only for this measure.
  await page.call('Page.setBypassCSP', { enabled: true });
  await page.call('Page.navigate', { url: `${server.url}/screen/?lang=en&lab=${lab}` });
  await page.until('window.labScreen?.frames > 5');
  await page.run(`import('${studio.url}/film.js').then(async ({ film }) => { window.film = await film(${JSON.stringify(look)}); })`);
  await page.run(`document.querySelector('#use-camera').click()`);
  const started = performance.now();
  await page.until(`labScreen.camera?.model?.step === 'close'`, 40000);
  await page.run('film.closed = 1');
  await page.until(`labScreen.camera.model.step === 'ready'`);
  const setting = performance.now() - started;
  await page.run('film.closed = 0');
  await sleep(700);
  await page.run(`import('/shared/bot.js').then(({ Student }) => {
    const student = new Student(labScreen.bench, { seed: 3, reaction: 0.3, id: 5, looks: true, plan: ${JSON.stringify(plan)} });
    window.play = { student, wrong: { grab: 0, frames: 0 }, away: [], trace: [], fix: { x: 0, y: 0 }, tilts: [] };
    const start = performance.now();
    let steps = 0;
    window.playing = setInterval(() => {
      const due = Math.floor((performance.now() - start) * 0.06) - steps;
      let move;
      for (let i = 0; i < due && !student.done; i++) move = student.next();
      steps += due;
      if (!move) return;
      const { pose } = labScreen.camera.hand;
      const seen = { x: pose.x * 44, y: 23 + pose.y * 21 };
      // When it stops, the eyes bring the hand of the screen to the place that the student wants.
      const still = Math.abs(move.tilt) < 5 && move.x === play.last?.x && move.y === play.last?.y;
      play.still = still ? (play.still ?? 0) + 1 : 0;
      play.last = move;
      if (play.still > 12) for (const k of ['x', 'y']) play.fix[k] = Math.max(-12, Math.min(12, play.fix[k] + (move[k] - seen[k]) * 0.03));
      Object.assign(film, { x: (move.x + play.fix.x) / 44, y: (move.y + play.fix.y - 23) / 21, roll: move.tilt / 1.35, closed: move.grab ? 1 : 0 });
      play.wrong.frames++;
      if (pose.grab !== move.grab) play.wrong.grab++;
      if (move.grab && !play.before) play.away.push(Math.hypot(move.x - seen.x, move.y - seen.y));
      play.before = move.grab;
      const held = labScreen.bench.hands.get(5)?.holds;
      play.trace.push([Math.round(performance.now() - start), move.x, move.y, move.tilt, move.grab, seen.x, seen.y, pose.tilt, pose.grab, held ?? '', labScreen.bench.items.get(held)?.volume ?? '', labScreen.camera.seen, play.fix.x, play.fix.y]);
      if (pose.grab && move.grab) play.tilts.push(Math.abs(pose.tilt - move.tilt));
    }, 16);
  })`);
  await page.until('play.student.done', 170000);
  const reading = await page.run(`labScreen.lab.type === 'titration' ? Math.round(labScreen.bench.added() * 20) / 20 : null`);
  if (process.argv.includes('--pictures')) await page.shot(`docs/images/camera-${mobile ? 'phone' : 'pc'}.png`);
  await page.run(reading === null ? `document.querySelector('#finish').click()` : `document.querySelector('#finish').click(); document.querySelector('#reading').value = '${reading}'; document.querySelector('#ask button').click()`);
  await page.until('labScreen.bench.finished');
  const report = await page.run(`(() => {
    clearInterval(playing);
    const at = (list, q) => { const s = [...list].sort((a, b) => a - b); return Number((s[Math.floor(q * s.length)] ?? 0).toFixed(1)); };
    const { mistakes, result, seconds } = labScreen.bench.finished;
    return { mistakes: mistakes.map((m) => m.code), result, seconds, imageMs: { p50: at(labScreen.camera.times, 0.5), p95: at(labScreen.camera.times, 0.95) }, wrongGripPercent: Number((100 * play.wrong.grab / play.wrong.frames).toFixed(1)), graspErrorCm: { p50: at(play.away, 0.5), max: at(play.away, 0.999) }, tiltErrorDegrees: { p50: at(play.tilts, 0.5), p90: at(play.tilts, 0.9) } };
  })()`);
  const trace = process.argv.find((a) => a.startsWith('--trace='))?.slice(8);
  if (trace) await writeFile(trace, JSON.stringify(await page.run('play.trace')));
  await page.close();
  return { lab, plan, look, mobile, settingMs: Math.round(setting), ...report, errors: page.errors };
}

const only = process.argv.find((a) => a.startsWith('--lab='))?.slice(6);
let plays;
try {
  plays = await Promise.all((only ? [[only]] : [['titration-hcl'], ['mix-copper-hydroxide', { mobile: true }]]).map((args) => whole(...args).catch((e) => ({ lab: args[0], failed: e.message }))));
} finally {
  await browser.close();
  server.stop();
  studio.close();
}
console.log(JSON.stringify(plays, null, 1));
if (!only) save('camera', { limit: 'a filmed 3D hand on a plain background, driven by the robot student: no real hand, no real phone', plays });
