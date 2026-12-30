// The third way to play, for a jury without a phone: real mouse events on the phone page.
// Goggles, bottle, pour 30 mL into the small beaker with the wheel, let go.

import assert from 'node:assert/strict';
import { launch, sleep, startServer } from './browser.js';
import { SIXTY } from './drive.js';
import { save } from './score.js';

const server = await startServer();
const browser = await launch();
try {
  const screen = await browser.page(`${server.url}/screen/?lab=titration-hcl`, { before: SIXTY });
  await screen.until('window.labScreen?.frames > 5');
  const hand = await browser.page(await screen.run(`document.querySelector('#simulator').href`), { w: 900, h: 700 });
  await hand.until('window.handLine?.seat');
  const box = await hand.run(`(({ x, y, width, height }) => ({ x, y, width, height }))(document.querySelector('#pad').getBoundingClientRect())`);
  const at = (x, y) => ({ x: box.x + ((x / 44 + 1.1) / 2.2) * box.width, y: box.y + ((1.1 - (y - 23) / 21) / 2.2) * box.height });
  const mouse = (type, x, y, more = {}) => hand.call('Input.dispatchMouseEvent', { type, ...at(x, y), ...more });
  const click = async (x, y) => {
    await mouse('mouseMoved', x, y);
    await sleep(300);
    await mouse('mousePressed', x, y, { button: 'left', clickCount: 1 });
    await mouse('mouseReleased', x, y, { button: 'left', clickCount: 1 });
    await sleep(250);
  };
  const bench = (code) => screen.run(`(() => { const b = labScreen.bench; return ${code}; })()`);

  await click(-41, 2.5);
  await click(-41, 2.5);
  assert.equal(await bench('b.goggles'), true, 'goggles');
  await click(-31, 6.5);
  assert.equal(await bench('[...b.hands.values()][0].holds'), 'stock', 'bottle in hand');
  for (const [x, y] of [[-31, 26], [-29, 26], [-27, 26]]) await mouse('mouseMoved', x, y), await sleep(200);
  for (let i = 0; i < 200 && (await bench(`b.items.get('small').volume`)) < 30; i++) {
    if ((await bench('b.streams[0]?.rate ?? 0')) < 4) await mouse('mouseWheel', -27, 26, { deltaX: 0, deltaY: 100 });
    await sleep(60);
  }
  for (let i = 0; i < 45 && (await bench(`b.items.get('stock').tilt`)) > 1; i++) await mouse('mouseWheel', -27, 26, { deltaX: 0, deltaY: -100 }), await sleep(20);
  await click(-27, 26);
  await sleep(600);
  const result = await bench(`({ holds: [...b.hands.values()][0].holds, small_mL: +b.items.get('small').volume.toFixed(1), spilled_mL: +b.spilled.toFixed(2), events: b.events.map((e) => e.code) })`);
  console.log(result, [...screen.errors, ...hand.errors]);
  assert.equal(result.holds, null);
  assert.ok(result.small_mL >= 30 && result.spilled_mL < 0.5);
  save('mouse', { limit: 'mouse events sent by a program', ...result, errors: [...screen.errors, ...hand.errors] });
} finally {
  await browser.close();
  server.stop();
}
