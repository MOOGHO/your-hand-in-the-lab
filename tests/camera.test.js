import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { CameraHand, readHand } from '../shared/camera-hand.js';

const { images } = JSON.parse(readFileSync(new URL('camera-points.json', import.meta.url)));
const film = images.map(([t, trial, closed, roll, x, y, flat]) => ({ t, trial, closed: Boolean(closed), roll, x, y, points: flat && Array.from({ length: 21 }, (_, i) => flat.slice(i * 3, i * 3 + 3).map((v) => v / 1000)) }));
const setting = film.filter((i) => i.trial === -1);
const still = setting.findLast((i) => i.points && !i.closed).points;

function ready() {
  const hand = new CameraHand();
  for (const i of setting) hand.see(i.points, 4 / 3, i.t);
  return hand;
}

test('an open hand, then a closed hand, set the camera', () => {
  const hand = ready();
  assert.equal(hand.step, 'ready');
  assert.ok(hand.take < hand.release && hand.release < hand.opened);
});

test('three filmed gestures: one grab each, nothing falls when the wrist turns quickly', () => {
  const hand = ready();
  for (const trial of [6, 7, 11]) {
    const gesture = film.filter((f) => f.trial === trial);
    const turned = Math.max(...gesture.map((f) => f.roll));
    const errors = [];
    let changes = 0;
    let before = hand.state.grab;
    assert.equal(before, false);
    for (const i of gesture) {
      const state = hand.see(i.points, 4 / 3, i.t);
      if (hand.state.grab !== before) changes++;
      before = hand.state.grab;
      if (state?.grab) errors.push({ held: i.roll === turned, error: Math.abs(state.tilt - i.roll * 1.35) });
    }
    assert.equal(changes, 2, `gesture ${trial}`);
    const held = errors.filter((e) => e.held).map((e) => e.error).sort((a, b) => a - b);
    assert.ok(held[held.length >> 1] < 12, `gesture ${trial}: ${held} degrees while the wrist does not move`);
    assert.ok(Math.max(...errors.map((e) => e.error)) < 45, 'the hand is never seen upside down');
  }
});

test('the other hand and a phone held upright are read the same way', () => {
  const right = readHand(still, 4 / 3);
  const left = readHand(still.map(([x, y, z]) => [1 - x, y, z]), 4 / 3);
  assert.ok(Math.abs(left.x + right.x) < 1e-9 && Math.abs(left.roll + right.roll) < 1e-9 && Math.abs(left.open - right.open) < 1e-9);
  // The same hand, filmed by a camera of 480 x 640: x is 4/3 larger and 3/4 of the height is seen.
  const upright = readHand(still.map(([x, y, z]) => [0.5 + (x - 0.5) * (16 / 9), y, z * (16 / 9)]), 3 / 4);
  assert.ok(Math.abs(upright.roll - right.roll) < 1e-9 && Math.abs(upright.open - right.open) < 1e-9);
});

test('no hand: the hand of the screen stops; another hand far away does not keep the bottle', () => {
  const hand = ready();
  const gesture = film.filter((f) => f.trial === 11);
  const taken = gesture.findIndex((i) => (hand.see(i.points, 4 / 3, i.t), hand.state.grab));
  const { t, points } = gesture[taken];
  assert.equal(hand.see(null, 4 / 3, t + 40), null);
  assert.equal(hand.see(points, 4 / 3, t + 900).grab, true, 'the same hand comes back');
  const { x } = hand.state;
  hand.see(null, 4 / 3, t + 940);
  const away = points.map(([px, y, z]) => [px + (x > 0 ? 0.35 : -0.35), y, z]);
  assert.equal(hand.see(away, 4 / 3, t + 1700).grab, false);
});

test('a wrong angle seen while the hand travels does not leave the bottle halfway', () => {
  const hand = ready();
  const gesture = film.filter((f) => f.trial === 11);
  const taken = gesture.findIndex((i) => (hand.see(i.points, 4 / 3, i.t), hand.state.grab));
  const { t, points } = gesture[taken];
  // The same closed hand, turned around its palm and moved in the image.
  const at = (move, degrees) => {
    const [a, c, s] = [4 / 3, Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)];
    const [x0, y0] = [9, 13].reduce(([x, y], i) => [x + points[i][0] / 2, y + points[i][1] / 2], [0, 0]);
    return points.map(([x, y, z]) => [x0 + move + ((x - x0) * a * c - (y - y0) * s) / a, y0 + (x - x0) * a * s + (y - y0) * c, z]);
  };
  // A slow device sees 8 images per second.
  const side = readHand(points, 4 / 3).x > 0 ? 1 : -1;
  const seen = [[0, 0], [0, 0], [0, 0], [0.05, 0], [0.15, 12], [0.25, -12], [0.25, 50], [0.25, 50]].map(([move, degrees], i) => ({ ...hand.see(at(side * move, degrees), 4 / 3, t + 125 * (i + 1)) }));
  const real = readHand(at(side * 0.25, 50), 4 / 3).x;
  assert.ok(Math.abs(seen.at(-1).tilt) > 40, 'the wrist has turned');
  assert.ok(Math.abs(seen.at(-1).x - real) < 0.16, `the hand of the screen is ${(44 * Math.abs(seen.at(-1).x - real)).toFixed(0)} cm away`);
});
