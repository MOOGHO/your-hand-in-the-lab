// Plays whole labs through the real chain: phone page, WebRTC, screen page, bench, report.
// The robot student looks at the bench of the screen and moves the imitated phone.

import { launch, sleep, startServer } from './browser.js';
import { openPair, pointAt, touch } from './drive.js';
import { save } from './score.js';

const pictures = process.argv.includes('--pictures');
const server = await startServer({ AI_MODE: process.env.AI_MODE ?? 'off' });
const browser = await launch();

async function whole(lab, plan = {}, lang = 'en') {
  const { screen, hand } = await openPair(browser, server, { lab, lang });
  await hand.until(`handLine.path === 'direct'`);
  // Four pages at once are slow on one PC: the pictures keep the complete drawing.
  if (pictures) await screen.run('labScreen.scene.light = true');
  await screen.run(`import('/shared/bot.js').then(({ Student }) => { window.student = new Student(labScreen.bench, { seed: 3, reaction: 0.2, plan: ${JSON.stringify(plan)} }); })`);
  let grab = false;
  let steps = 0;
  const start = performance.now();
  let shot = false;
  for (;;) {
    // One step of the robot for each 1/60 s that has really passed.
    const due = Math.floor(((performance.now() - start) / 1000) * 60) - steps;
    if (due <= 0) {
      await sleep(4);
      continue;
    }
    steps += due;
    const move = await screen.run(`(() => { let m; for (let i = 0; i < ${due}; i++) m = student.next(); return { ...m, done: student.done, added: labScreen.bench.added?.() ?? 0 }; })()`);
    if (move.done) break;
    await hand.run(pointAt(move.x, move.y, move.tilt));
    if (move.grab !== grab) await touch(hand, (grab = move.grab));
    if (pictures && !shot && move.added > 12) {
      shot = true;
      await screen.shot(`docs/images/${lab}.png`);
    }
    if (performance.now() - start > 110000) throw new Error('too long');
  }
  const reading = await screen.run(`labScreen.lab.type === 'titration' ? Math.round(labScreen.bench.added() * 20) / 20 : null`);
  await hand.run(`handLine.act({ kind: 'finish'${reading === null ? '' : `, reading: ${reading}`} })`);
  await screen.until('labScreen.bench.finished');
  await sleep(700);
  const report = await screen.run('({ mistakes: labScreen.bench.finished.mistakes, result: labScreen.bench.finished.result, seconds: labScreen.bench.finished.seconds, next: labScreen.next?.lab.type })');
  if (pictures) await screen.shot(`docs/images/${lab}-report.png`);
  const delay = await hand.run('handLine.delay()');
  return { lab, plan, ...report, mistakes: report.mistakes.map((m) => m.code), roundTripMs: { p50: Number(delay.p50.toFixed(1)), p95: Number(delay.p95.toFixed(1)) }, path: await hand.run('handLine.path'), errors: [...screen.errors, ...hand.errors] };
}

let plays;
try {
  plays = await Promise.all([whole('titration-hcl'), whole('dilution-copper'), whole('mix-copper-hydroxide'), whole('titration-vinegar', { extra_mL: 1.2, noGoggles: true })]);
} finally {
  await browser.close();
  server.stop();
}
console.log(JSON.stringify(plays, null, 1));
save('whole', { limit: 'robot student with imitated sensors, four pairs of pages at the same time on one PC', plays });
