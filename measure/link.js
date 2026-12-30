// The line between the phone and the screen: round trip on each path, and what happens when the direct path dies.
// Round trip = sent by the phone page, drawn by the screen page, acknowledged. One clock only: the phone's.
// Limit: both pages run on the same PC. The Wi-Fi of a school is not in these numbers.

import { launch, sleep, startServer } from './browser.js';
import { openPair } from './drive.js';
import { save } from './score.js';

const server = await startServer();
const browser = await launch();
const seconds = 8;
const out = {};
const wave = `window.wave = setInterval(() => { const s = performance.now() / 1000; dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 100 + 15 * Math.sin(s * 2), beta: 10 + 10 * Math.sin(s * 3), gamma: 20 * Math.sin(s) })); }, 1000 / 60)`;
const round = (o) => o && Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'number' ? Number(v.toFixed(1)) : v]));
// The longest silence seen by the screen between two new poses, over the time of a test.
const watch = `(() => { window.gaps = []; let last = null; let at = performance.now(); clearInterval(window.w); window.w = setInterval(() => { const h = [...labScreen.line.hands.values()][0]; if (!h) return; if (h.seq !== last) { const now = performance.now(); if (last !== null) window.gaps.push(now - at); last = h.seq; at = now; } }, 2); })()`;

async function path(name, phone, spoil) {
  const { screen, hand } = await openPair(browser, server, { phone });
  await hand.run(wave);
  if (!phone) await hand.until(`handLine.path === 'direct'`);
  if (spoil) await hand.run(spoil);
  await sleep(800);
  await hand.run('handLine.trips.length = 0');
  await screen.run(watch);
  await sleep(seconds * 1000);
  const gaps = (await screen.run('window.gaps')).sort((a, b) => a - b);
  out[name] = { roundTripMs: round(await hand.run('handLine.delay()')), posesPerSecond: Math.round(gaps.length / seconds), longestSilenceMs: Math.round(gaps.at(-1)), path: await hand.run('handLine.path'), errors: [...screen.errors, ...hand.errors] };
  return { screen, hand };
}

// Packets are lost at random in both directions.
const lose = (p) => `(() => { const c = handLine.channel; const send = c.send.bind(c); c.send = (d) => Math.random() < ${p} || send(d); const got = c.onmessage; c.onmessage = (e) => Math.random() < ${p} || got(e); })()`;

try {
  const direct = await path('direct', '');
  await path('relay', '?relay');
  await path('direct, 10 % lost', '', lose(0.1));
  await path('direct, 30 % lost', '', lose(0.3));

  // The direct path dies without a word, then comes back.
  const { screen, hand } = direct;
  const cuts = [];
  for (let i = 0; i < 5; i++) {
    await hand.until(`handLine.path === 'direct'`);
    await sleep(300);
    await screen.run(watch);
    await hand.run(`(() => { const c = handLine.channel; const send = c.send.bind(c); window.heal = () => (c.send = send); c.send = () => {}; })()`);
    await sleep(1300);
    const gaps = await screen.run('window.gaps');
    cuts.push({ silenceMs: Math.round(Math.max(...gaps)), path: await hand.run('handLine.path') });
    await hand.run('heal()');
  }
  out.directPathDies = cuts;

  // The server line dies for a moment: the direct path must continue.
  await hand.until(`handLine.path === 'direct'`);
  await screen.run(watch);
  await hand.run('handLine.socket.close()');
  await sleep(2500);
  out.serverLineDies = { longestSilenceMs: Math.round(Math.max(...(await screen.run('window.gaps')))), seatAfter: await hand.run('handLine.seat'), handsOnScreen: await screen.run('labScreen.line.hands.size') };
} finally {
  await browser.close();
  server.stop();
}
console.log(JSON.stringify(out, null, 1));
save('link', { limit: 'phone page and screen page on the same PC, screen at 60 images per second, imitated sensors', ...out });
