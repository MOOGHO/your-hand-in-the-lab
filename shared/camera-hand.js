// From the 21 points that the camera sees on a hand to the hand on the bench.
// Points: 0 is the wrist, 4 the end of the thumb, 5 9 13 17 the knuckles, 8 12 16 20 the ends of the fingers.
// x and y go from 0 to 1 in the image, z has the scale of x. Nothing here is an image.

import { Anchor } from './gesture.js';
import { closedness } from './grip.js';

const D = Math.PI / 180;
// A comfortable wrist turns by 80 degrees, and an empty cylinder is at 110.
const GAIN = 1.35;
// Share of the height of the image, above and under its middle, that covers the bench.
const HEIGHT = 0.31;
// home: where the hand rests, in shares of the width of the image from its middle. reach: how far it moves from there.
// from and span: the part of the bench that it covers, in shares of half the bench.
// One hand crosses the image to reach both ends of the bench. Each of two hands keeps its side: it stays in the image, and the arms never cross.
const ALONE = { home: 0, reach: 0.27, from: 0, span: 1 };
const oneOfTwo = (side) => ({ side, home: 0.18 * side, reach: 0.17, from: 0.25 * side, span: 0.75 });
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
// Somebody who shows one hand may still be raising the other.
const PATIENCE_MS = 2500;
const limit = (v, max) => Math.max(-max, Math.min(max, v));
const middle = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];
// Where the palm is, from -0.5 to 0.5. The camera faces the student: its left is the right of the student.
const palmOf = (points) => [0, 1].map((i) => 0.5 - (points[5][i] + points[9][i] + points[13][i] + points[17][i]) / 4);

// What one image says. "shut" is above 0 for a closed hand, and under 0 for an open one.
export function readHand(points, aspect, zone = ALONE, eye) {
  const [across, up] = palmOf(points);
  return {
    x: zone.from + zone.span * limit((across - zone.home) / zone.reach, 1.15),
    y: limit(up / HEIGHT, 1.15),
    // The line of the knuckles is vertical when the hand holds a bottle upright.
    roll: Math.atan2((points[17][0] - points[5][0]) * aspect, points[17][1] - points[5][1]) / D,
    shut: closedness(points, aspect, eye),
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

  constructor(zone = ALONE, eye) {
    this.eye = eye;
    this.zone = { ...zone };
    this.place = zone.home;
  }

  // One image. "points" is null when no hand is seen. Returns the state, or null before the end of the setting.
  see(points, aspect, now) {
    if (!points) {
      this.#count = 0;
      this.#gone ??= now;
      if (now - this.#gone > GONE_MS) {
        this.#seen = [];
        this.place = this.zone.home;
      }
      return null;
    }
    [this.place] = palmOf(points);
    const hand = readHand(points, aspect, this.zone, this.eye);
    if (this.state.grab && now - (this.#gone ?? now) > GONE_MS && Math.hypot(hand.x - this.#last.x, hand.y - this.#last.y) > FAR) {
      this.#closed = true;
      this.state.grab = false;
    }
    this.#gone = null;
    this.#last = hand;
    if (this.step !== 'ready') return void this.#learn(hand);
    this.#hold(hand.shut > (this.#closed ? this.release : this.take), now);
    if (Math.abs(hand.roll) < WRIST) this.#roll = hand.roll;
    const { grab } = this.state;
    if (!grab || now - this.since < SETTLE_MS) this.zero = this.#roll;
    const tilt = grab ? limit((this.#roll - this.zero) * GAIN, 150) : 0;
    Object.assign(this.state, this.#anchor.at(hand, tilt, grab), { tilt });
    return this.state;
  }

  // Ten images that agree, for each of the two steps. The limit is then put between the two hands of this student.
  #learn({ shut }) {
    this.#seen = [...this.#seen, shut].slice(-10);
    const wanted = this.step === 'close';
    if (this.#seen.length < 10 || this.#seen.filter((v) => v > 0 === wanted).length < 9) return;
    const usual = middle(this.#seen);
    this.#seen = [];
    if (!wanted) {
      this.opened = usual;
      if (this.zone.side) this.zone.home = this.zone.side * Math.max(0.14, Math.min(0.24, this.place * this.zone.side));
      this.step = 'close';
      return;
    }
    const between = limit((this.opened + usual) / 2, 1.5);
    this.take = between + 0.5;
    this.release = between - 0.5;
    this.step = 'ready';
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

// The hands of one person: the two hands, or a single one when only one is shown.
export class CameraHands {
  // The right hand first, then the left one.
  hands = [];
  #pairs = 0;
  #since = null;
  #most;

  // most: 1 on a device that is too slow for two hands. The other hand is then not waited for. eye: see closedness.
  constructor({ most = 2, eye } = {}) {
    this.#most = most;
    this.eye = eye;
  }

  // The setting goes on when every hand has done it.
  get step() {
    return ['open', 'close'].find((step) => !this.hands.length || this.hands.some((h) => h.step === step)) ?? 'ready';
  }

  // found: the points of each hand in the image. Returns the state of each hand, null when it is not seen.
  see(found, aspect, now) {
    // From the left to the right of the student. Two hands at the same place are one hand seen twice.
    const seen = found.map((points) => ({ points, place: palmOf(points) })).sort((a, b) => a.place[0] - b.place[0])
      .filter(({ place }, i, all) => !i || Math.hypot(place[0] - all[i - 1].place[0], place[1] - all[i - 1].place[1]) > 0.08);
    if (this.step !== 'ready') this.#choose(seen.length, now);
    const own = this.#share(seen);
    this.hands.forEach((hand, i) => (hand.points = own[i]?.points ?? null));
    const waiting = this.#most > 1 && this.hands.length === 1 && this.step === 'open' && now - this.#since < PATIENCE_MS;
    return waiting ? [null] : this.hands.map((hand) => hand.see(hand.points, aspect, now));
  }

  #choose(count, now) {
    this.#pairs = count > 1 ? this.#pairs + 1 : 0;
    if (count > 1) this.#since = now;
    if (this.#pairs > 2 && this.hands.length < 2) this.hands = [new CameraHand(oneOfTwo(1), this.eye), new CameraHand(oneOfTwo(-1), this.eye)];
    else if (count === 1 && (!this.hands.length || (this.hands.length === 2 && now - this.#since > PATIENCE_MS))) {
      this.hands = [new CameraHand(undefined, this.eye)];
      this.#since = now;
    }
  }

  #share(seen) {
    const [right, left] = this.hands;
    if (seen.length > 1 && left) return [seen.at(-1), seen[0]];
    if (!seen.length || !right) return [];
    const near = (hand) => [...seen].sort((a, b) => Math.abs(a.place[0] - hand.place) - Math.abs(b.place[0] - hand.place))[0];
    if (!left) return [near(right)];
    const [only] = seen;
    return Math.abs(only.place[0] - right.place) < Math.abs(only.place[0] - left.place) ? [only, null] : [null, only];
  }
}
