import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HandTracker, OneEuro, upFromAngles, upFromGravity } from '../shared/gesture.js';
import { SIZE, decodePose, encodePose, isNewer } from '../shared/packet.js';

const near = (a, b, d) => assert.ok(Math.abs(a - b) <= d, `${a} should be ${b} +/- ${d}`);
const read = (tracker, angles, holding = false) => tracker.update(upFromAngles(angles), angles, holding);

test('turning the phone left and right moves the hand left and right', () => {
  const t = new HandTracker();
  assert.deepEqual(Object.values(read(t, { alpha: 200, beta: 10, gamma: 0 })).map((v) => Math.round(v * 1e6) / 1e6 + 0), [0, 0, 0]);
  near(read(t, { alpha: 187, beta: 10, gamma: 0 }).x, 0.5, 0.01);
  near(read(t, { alpha: 213, beta: 10, gamma: 0 }).x, -0.5, 0.01);
  near(read(t, { alpha: 200, beta: 20, gamma: 0 }).y, 0.5, 0.01);
});

test('the compass can cross north without a jump', () => {
  const t = new HandTracker();
  read(t, { alpha: 2, beta: 5, gamma: 0 });
  near(read(t, { alpha: 356, beta: 5, gamma: 0 }).x, 6 / 26, 0.01);
});

test('the tilt goes past 90 degrees without a jump', () => {
  const t = new HandTracker();
  read(t, { alpha: 0, beta: 0, gamma: 0 });
  let last = 0;
  for (let a = 0; a <= 140; a += 5) {
    // The browser keeps gamma under 90 and flips beta instead.
    const angles = a < 90 ? { alpha: 0, beta: 0, gamma: a } : { alpha: 180, beta: -180, gamma: a - 180 };
    const { tilt } = read(t, angles, true);
    near(tilt, a, 0.5);
    assert.ok(tilt >= last);
    last = tilt;
  }
});

test('the hand does not slide while it pours', () => {
  const t = new HandTracker();
  read(t, { alpha: 100, beta: 20, gamma: 0 });
  const before = read(t, { alpha: 95, beta: 22, gamma: 0 }, true);
  const during = read(t, { alpha: 70, beta: 40, gamma: 50 }, true);
  near(during.x, before.x, 1e-9);
  near(during.y, before.y, 1e-9);
});

test('without a gyroscope, gravity gives the tilt and the thumb gives the side', () => {
  const t = new HandTracker();
  t.update(upFromGravity({ x: 0, y: 1.7, z: 9.6 }), null, false);
  t.thumb = -0.4;
  const h = t.update(upFromGravity({ x: -6.9, y: 0, z: 6.9 }), null, false);
  near(h.x, -0.4, 1e-9);
  near(Math.abs(h.tilt), 45, 2);
  assert.equal(upFromGravity({ x: 0, y: 0, z: 0 }), null);
});

test('packets', () => {
  const pose = { seq: 65535, t: 1234.5, x: -0.75, y: 1.1, tilt: -123.4, grab: true, grabCount: 255 };
  const buffer = encodePose(pose);
  assert.equal(buffer.byteLength, SIZE);
  const back = decodePose(buffer);
  for (const k of ['x', 'y', 'tilt']) near(back[k], pose[k], 0.011);
  assert.deepEqual([back.seq, back.t, back.grab, back.grabCount], [65535, 1234.5, true, 255]);
  assert.equal(decodePose(new ArrayBuffer(3)), null);
  assert.equal(decodePose(new Uint8Array(20)), null);
  assert.ok(isNewer(0, 65535) && !isNewer(65535, 0) && isNewer(5, null) && !isNewer(5, 5));
});

test('the filter follows a jump and calms the noise', () => {
  const f = new OneEuro(1.2, 0.05);
  for (let i = 0; i < 60; i++) f.next(0, 1 / 60);
  for (let i = 0; i < 30; i++) f.next(40, 1 / 60);
  near(f.value, 40, 1);
});

test('a slow turn of the wrist does not carry the hand away', () => {
  const t = new HandTracker();
  const hold = (gamma, on = true) => read(t, { alpha: 100, beta: 10, gamma }, on);
  hold(0, false);
  let far = 0;
  for (let gamma = 0; gamma <= 110; gamma += 0.5) far = Math.max(far, Math.abs(hold(gamma).x) * 44);
  assert.ok(far < 3, `the hand slid by ${far.toFixed(1)} cm`);
  let jump = 0;
  let last = hold(110).x;
  for (let gamma = 110; gamma >= 0; gamma -= 0.5) {
    const { x } = hold(gamma);
    jump = Math.max(jump, Math.abs(x - last) * 44);
    last = x;
  }
  assert.ok(jump < 0.5, `one step moved the hand by ${jump.toFixed(1)} cm`);
  near(last, 0, 1e-9);
});
