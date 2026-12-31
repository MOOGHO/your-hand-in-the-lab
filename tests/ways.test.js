import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Way } from '../shared/ways.js';

// ms: the time of one image for each of the three ways. The first image after a change is long.
function choose(ms, options) {
  const way = new Way(options);
  const used = [way.now];
  for (let i = 0; i < 40 && !way.done; i++) if (way.see(way.times.length ? ms[way.now] : 2000)) used.push(way.now);
  return { now: way.now, weak: way.weak, used };
}

test('a good graphics card keeps the full model and never loads another one', () => {
  assert.deepEqual(choose([30, 25, 50]), { now: 0, weak: false, used: [0] });
});

test('a rather slow device keeps the full model, which loses fewer hands', () => {
  assert.deepEqual(choose([130, 95, 60]), { now: 0, weak: false, used: [0] });
});

test('a device with little memory begins with the small model', () => {
  assert.deepEqual(choose([30, 25, 50], { small: true }), { now: 1, weak: false, used: [1] });
});

test('without a graphics card, the processor is found, and the device is called weak only if it stays slow', () => {
  assert.deepEqual(choose([600, 400, 60]), { now: 2, weak: false, used: [0, 1, 2] });
  assert.deepEqual(choose([600, 400, 186]), { now: 2, weak: true, used: [0, 1, 2] });
});

test('a slow device goes straight to the way that it found the last time', () => {
  assert.deepEqual(choose([600, 400, 186], { known: 2 }), { now: 2, weak: true, used: [2] });
});

test('when the processor is slower than the card, the eye goes back to the card', () => {
  assert.deepEqual(choose([260, 110, 300]), { now: 1, weak: true, used: [0, 1, 2, 1] });
});
