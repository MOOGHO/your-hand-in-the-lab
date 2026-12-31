// Whole labs by camera: a filmed 3D hand, the real page, MediaPipe, the bench, the report.
// The robot student looks at the bench and at its own hand on the screen, like a student.

import { writeFile } from 'node:fs/promises';
import { launch, sleep, startServer } from './browser.js';
import { REPORT, SIXTY, answer } from './drive.js';
import { openStudio } from './film/studio.js';
import { save } from './score.js';

const LATER = (ms) => `{ const Eye = Worker; window.Worker = class extends Eye { set onmessage(f) { super.onmessage = (e) => { window.images = (window.images ?? 0) + 1; setTimeout(() => f(e), ${ms}); }; } }; }`;
// weak: the eye of a phone without a graphics card, which already knows its way. Small hand model, one hand only.
const WEAK = `if (location.origin !== "null") localStorage.eye = 2; { const Eye = Worker; window.Worker = class extends Eye { set onmessage(f) { super.onmessage = (e) => { if (e.data.ms) e.data.ms += 90; f(e); }; } }; }`;
const studio = await openStudio();
const server = await startServer();
const browser = await launch({ args: ['--ignore-gpu-blocklist', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : [])] });

// late: milliseconds added to each image, like the processor of a cheaper phone.
// two: the student shows two hands, and works with the one that is nearer to what it wants.
async function whole(lab, { plan = {}, look = {}, mobile = false, late = 0, two = false, weak = false } = {}) {
  const page = await browser.page('about:blank', { w: mobile ? 844 : 1280, h: mobile ? 390 : 720, mobile, before: `${SIXTY}; ${weak ? WEAK : ''}; ${LATER(late)}` });
  // The film comes from another address, only for this measure.
  await page.call('Page.setBypassCSP', { enabled: true });
  await page.call('Page.navigate', { url: `${server.url}/screen/?lang=en&lab=${lab}` });
  await page.until('window.labScreen?.frames > 5');
  await page.run(`import('${studio.url}/film.js').then(async ({ film }) => { window.film = await film(${JSON.stringify({ ...look, pair: two })}); })`);
  // Two hands wait side by side, and their forearms rise from the table. One hand alone points at the camera: the eye loses it more often.
  // The small model also loses it when it is open: the page asks for the fingers up.
  if (weak) await page.run('film.up = 25');
  if (two) await page.run('Object.assign(film, { x: 0.58, up: 25 }); Object.assign(film.left, { x: -0.58, up: 25 })');
  await page.run(`document.querySelector('#use-camera').click()`);
  const started = performance.now();
  await page.until(`labScreen.camera?.model?.step === 'close'`, 40000);
  await page.run('film.closed = 1; if (film.left) film.left.closed = 1');
  await page.until(`labScreen.camera.model.step === 'ready'`);
  const setting = performance.now() - started;
  await page.run('film.closed = 0; if (film.left) film.left.closed = 0');
  await sleep(700);
  await page.until('labScreen.camera.hands.slice(0, labScreen.camera.model.hands.length).every((h) => h.pose)');
  await page.run(`import('/shared/bot.js').then(({ Student }) => {
    const student = new Student(labScreen.bench, { seed: 3, reaction: 0.3, id: 5, looks: true, plan: ${JSON.stringify(plan)} });
    window.play = { student, wrong: { grab: 0, frames: 0 }, away: [], trace: [], fixes: [{ x: 0, y: 0 }, { x: 0, y: 0 }], used: [0, 0], tilts: [], lost: 0, aside: 0 };
    const { hands } = labScreen.camera.model;
    const start = performance.now();
    let steps = 0;
    // film.x = 1 is at 0.31 of the width of the image from its middle.
    const show = (which, move) => {
      const [{ zone }, fix, near] = [hands[which], play.fixes[which], 1 - play.aside];
      Object.assign(which ? film.left : film, { x: (zone.home + near * (((move.x + fix.x) / 44 - zone.from) / zone.span) * zone.reach) / 0.31, y: near * (move.y + fix.y - 23) / 21, roll: near * move.tilt / 1.35, closed: move.grab ? 1 : 0 });
    };
    window.images = 0;
    play.start = start;
    window.playing = setInterval(() => {
      const due = Math.floor((performance.now() - start) * 0.06) - steps;
      steps += due;
      // The hand of the screen does not follow any more: the student stops, and shows this hand in the middle of its side until it is seen again.
      const { at } = labScreen.camera.hands[student.id - 5];
      const lost = performance.now() - at > 600;
      if (lost) play.lost += due / 60;
      play.aside = Math.max(0, Math.min(1, play.aside + (lost ? due : -due) / 30));
      if (play.aside && play.last) return void show(student.id - 5, play.last);
      let move;
      for (let i = 0; i < due && !student.done; i++) move = student.next();
      if (!move) return;
      // An empty hand gives way to the other one when the student goes to the other side of the bench.
      if (hands.length > 1 && !move.grab && !play.last?.grab && Math.abs(move.x) > 3) student.id = move.x < 0 ? 6 : 5;
      const which = student.id - 5;
      const { pose } = labScreen.camera.hands[which];
      play.fix = play.fixes[which];
      const seen = { x: pose.x * 44, y: 23 + pose.y * 21 };
      // When it stops, the eyes bring the hand of the screen to the place that the student wants.
      const still = Math.abs(move.tilt) < 5 && move.x === play.last?.x && move.y === play.last?.y;
      play.still = still ? (play.still ?? 0) + 1 : 0;
      play.last = move;
      if (play.still > 12) for (const k of ['x', 'y']) play.fix[k] = Math.max(-12, Math.min(12, play.fix[k] + (move[k] - seen[k]) * 0.03));
      show(which, move);
      play.wrong.frames++;
      if (pose.grab !== move.grab) play.wrong.grab++;
      if (move.grab && !play.before) play.used[which]++;
      if (move.grab && !play.before) play.away.push(Math.hypot(move.x - seen.x, move.y - seen.y));
      play.before = move.grab;
      const held = labScreen.bench.hands.get(student.id)?.holds;
      play.trace.push([Math.round(performance.now() - start), move.x, move.y, move.tilt, move.grab, seen.x, seen.y, pose.tilt, pose.grab, held ?? '', labScreen.bench.items.get(held)?.volume ?? '', labScreen.camera.seen, play.fix.x, play.fix.y]);
      if (pose.grab && move.grab) play.tilts.push(Math.abs(pose.tilt - move.tilt));
    }, 16);
  })`);
  // The pictures of the documents: a hand pours from the bottle, on a PC with two hands and on a phone with one.
  if (process.argv.includes('--pictures') && !late && two !== mobile) {
    await page.until(`labScreen.bench.items.get('small').volume > 8`, 60000);
    await page.shot(`docs/images/camera-${mobile ? 'phone' : 'pc'}.png`);
  }
  await page.until('play.student.done', 170000);
  await page.run(`document.querySelector('#finish').click()`);
  if (lab.startsWith('titration')) await answer(page, plan);
  await page.until('labScreen.bench.finished');
  const report = await page.run(`(() => {
    clearInterval(playing);
    const at = (list, q) => { const s = [...list].sort((a, b) => a - b); return Number((s[Math.floor(q * s.length)] ?? 0).toFixed(1)); };
    const { taken_mL, added_mL, turn_mL } = labScreen.bench.finished.result;
    return { eye: labScreen.camera.way.now, taken_mL, added_mL, turn_mL, takenByEachHand: play.used, imagesPerSecond: Number((images / (performance.now() - play.start) * 1000).toFixed(1)), imageMs: { p50: at(labScreen.camera.times, 0.5), p95: at(labScreen.camera.times, 0.95) }, handLostSeconds: Number(play.lost.toFixed(1)), wrongGripPercent: Number((100 * play.wrong.grab / play.wrong.frames).toFixed(1)), graspErrorCm: { p50: at(play.away, 0.5), max: at(play.away, 0.999) }, tiltErrorDegrees: { p50: at(play.tilts, 0.5), p90: at(play.tilts, 0.9) } };
  })()`);
  Object.assign(report, await page.run(REPORT));
  const trace = process.argv.find((a) => a.startsWith('--trace='))?.slice(8);
  if (trace) await writeFile(trace, JSON.stringify(await page.run('play.trace')));
  await page.close();
  return { lab, plan, look, mobile, late, ...(weak && { weak }), hands: two ? 2 : 1, settingMs: Math.round(setting), ...report, errors: page.errors };
}

const only = process.argv.find((a) => a.startsWith('--lab='))?.slice(6);
const mistakes = { wrongVolume_mL: -1, extra_mL: 1.2 };
const play = (list) => Promise.all(list.map((args) => whole(...args).catch((e) => ({ lab: args[0], plan: {}, ...args[1], failed: e.message }))));
let plays;
try {
  // Two at a time, and a pair of hands alone: more films on one PC would slow each other down.
  if (only) plays = await play([[only, { mobile: process.argv.includes('--mobile'), two: process.argv.includes('--two'), weak: process.argv.includes('--weak'), plan: process.argv.includes('--mistakes') ? mistakes : {}, late: Number(process.argv.find((a) => a.startsWith('--late='))?.slice(7) ?? 0) }]]);
  else plays = [...await play([['titration-hcl', { two: true }]]), ...await play([['titration-ammonia', { two: true, plan: mistakes }]]), ...await play([['titration-hcl', { two: true, late: 60 }]]), ...await play([['titration-hcl'], ['titration-ammonia', { mobile: true, plan: mistakes }]]), ...await play([['titration-vinegar', { mobile: true, late: 60 }], ['titration-hcl', { mobile: true, late: 60, plan: mistakes }]]), ...await play([['titration-hcl', { mobile: true, weak: true, late: 35 }]]), ...await play([['titration-ammonia', { mobile: true, weak: true, late: 35, plan: mistakes }]])];
} finally {
  await browser.close();
  server.stop();
  studio.close();
}
console.log(JSON.stringify(plays, null, 1));
if (!only) save('camera', { limit: 'a filmed 3D hand on a plain background, driven by the robot student: no real hand, no real phone', plays });
