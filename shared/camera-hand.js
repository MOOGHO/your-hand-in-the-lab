// From the 21 points that the camera sees on a hand to the hand on the bench.
// Points: 0 is the wrist, 4 the end of the thumb, 5 9 13 17 the knuckles, 8 12 16 20 the ends of the fingers.
// x and y go from 0 to 1 in the image, z has the scale of x. Nothing here is an image.

import { Anchor } from './gesture.js';

const D = Math.PI / 180;
const FINGERS = [[5, 8], [9, 12], [13, 16], [17, 20]];
// A comfortable wrist turns by 80 degrees, and an empty cylinder is at 110.
const GAIN = 1.35;
// Share of the image, on each side of its centre, that covers the bench.
const REACH = 0.31;
// No wrist turns farther with the thumb up at the start: the eye has seen the hand upside down.
const WRIST = 110;
const SETTLE_MS = 250;
// A wrist that turns quickly looks open for one or two images. A hand that pours must stay open this long to let go.
const PROOF_MS = 200;
// A hand that comes back after this time, and farther than this share of half the bench, is another hand.
const GONE_MS = 600;
const FAR = 0.45;
// A wrong angle during a quick movement froze the hand halfway. Turning the wrist moves the palm less than this: 7 cm of bench.
const LEASH = 0.15;
const limit = (v, max) => Math.max(-max, Math.min(max, v));
const middle = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];

// What one image says. The camera faces the student: its left is the right of the student.
// "open" goes from 0.5 for a fist to 3 for a flat hand.
export function readHand(points, aspect) {
  const p = points.map(([x, y, z]) => [(0.5 - x) * aspect, 0.5 - y, z * aspect]);
  const far = (a, b) => Math.hypot(...p[a].map((v, i) => v - p[b][i]));
  const stretch = FINGERS.reduce((sum, [knuckle, end]) => sum + far(end, 0) / far(knuckle, 0), 0) / 4;
  const palm = [0, 1].map((i) => (p[5][i] + p[9][i] + p[13][i] + p[17][i]) / 4);
  return {
    x: limit(palm[0] / (REACH * aspect), 1.15),
    y: limit(palm[1] / REACH, 1.15),
    // The line of the knuckles is vertical when the hand holds a bottle upright.
    roll: Math.atan2(p[5][0] - p[17][0], p[5][1] - p[17][1]) / D,
    open: stretch + (0.85 * far(4, 8)) / far(5, 17),
  };
}

// Every hand and every camera are different: the student first shows an open hand, then closes it.
export class CameraHand {
  step = 'open';
  state = { x: 0, y: 0, tilt: 0, grab: false, grabCount: 0 };
  #seen = [];
  #anchor = new Anchor(LEASH);
  #count = 0;
  #first = 0;
  #gone = null;
  #last = null;
  #closed = true;
  #roll = 0;

  // One image. "points" is null when no hand is seen. Returns the state, or null before the end of the setting.
  see(points, aspect, now) {
    if (!points) {
      this.#seen = [];
      this.#count = 0;
      this.#gone ??= now;
      return null;
    }
    const hand = readHand(points, aspect);
    if (this.state.grab && now - (this.#gone ?? now) > GONE_MS && Math.hypot(hand.x - this.#last.x, hand.y - this.#last.y) > FAR) {
      this.#closed = true;
      this.state.grab = false;
    }
    this.#gone = null;
    this.#last = hand;
    this.#seen.push(hand.open);
    if (this.#seen.length > 10) this.#seen.shift();
    if (this.step !== 'ready') return void this.#learn();
    this.#hold(hand.open < (this.#closed ? this.release : this.take), now);
    if (Math.abs(hand.roll) < WRIST) this.#roll = hand.roll;
    const { grab } = this.state;
    if (!grab || now - this.since < SETTLE_MS) this.zero = this.#roll;
    const tilt = grab ? limit((this.#roll - this.zero) * GAIN, 150) : 0;
    Object.assign(this.state, this.#anchor.at(hand, tilt, grab), { tilt });
    return this.state;
  }

  #learn() {
    if (this.#seen.length < 10 || Math.max(...this.#seen) - Math.min(...this.#seen) > 0.45) return;
    const open = middle(this.#seen);
    if (this.step === 'open' && open > 2.2) {
      this.opened = open;
      this.step = 'close';
      this.#seen = [];
    } else if (this.step === 'close' && open < this.opened - 0.45) {
      this.take = open + (this.opened - open) * 0.4;
      this.release = open + (this.opened - open) * 0.65;
      this.step = 'ready';
    }
  }

  // Two images must agree: one wrong image never drops a bottle.
  #hold(closed, now) {
    if (closed === this.#closed) return void (this.#count = 0);
    if (++this.#count === 1) this.#first = now;
    if (this.#count < 2 || (!closed && Math.abs(this.state.tilt) > 12 && now - this.#first < PROOF_MS)) return;
    this.#count = 0;
    this.#closed = closed;
    this.state.grab = closed;
    if (!closed) return;
    this.state.grabCount = (this.state.grabCount + 1) & 0xff;
    this.since = now;
  }
}
