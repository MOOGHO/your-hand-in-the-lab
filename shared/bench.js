// The bench: glassware, hands, pouring and the list of what the student did.
// Deterministic: the same gestures always give the same result. Lengths in cm, volumes in mL.
// In "contents", names that start with ~ are tracers: they count the mL that came from a bottle.

import { PRODUCTS, colourChange, equivalenceVolume, indicatorColour, indicatorFits, pH } from './chem.js';

const STEP = 1 / 120;
const DROP = 0.05;
// Seconds between the hand that closes and the tap that is closed on the screen. A slow camera makes it longer.
const LATE = 0.3;
const RAD = Math.PI / 180;
export const GRAB_DISTANCE = 13;
// Closing a hand moves it a little, and a camera sees it late. The object that stood out for STEADY seconds is still wanted MEMORY seconds later, up to MISSED cm away.
const STEADY = 0.15;
const MEMORY = 0.35;
const MISSED = 20;
// A hand that closes a little too soon still takes the first object that it reaches during this time, in seconds.
const SOON = 0.7;

// r and h: inside radius and height. lip: where the liquid leaves, from the centre. flow: fastest
// pouring speed in mL/s. grip: hand above the centre.
export const GLASS = {
  bottle: { r: 3.6, h: 13, lip: [1.7, 6.5], capacity: 250, flow: 26, mouth: 2, grab: true },
  pipette: { r: 0.4, h: 26, capacity: 25, mouth: 0.1, grab: true, grip: 9 },
  dropper: { r: 1.4, h: 7, lip: [0.2, 5.4], capacity: 30, mouth: 0.4, grab: true },
  wash: { r: 3.2, h: 13, lip: [4.2, 7.4], capacity: 500, flow: 12, mouth: 0.4, grab: true },
  goggles: { r: 4, h: 5, capacity: 0, mouth: 0, grab: true },
  small: { r: 2.9, h: 7, capacity: 100, mouth: 2.9 },
  flask: { r: 4.1, h: 12, capacity: 125, mouth: 2.2 },
  volumetric: { r: 3.4, h: 20, capacity: 108, mouth: 1.2 },
  waste: { r: 4.4, h: 9, capacity: 1000, mouth: 4.4 },
  burette: { r: 0.6, h: 30, capacity: 25, mouth: 0.6 },
};

const TINT = {
  CuSO4: { rgb: [38, 118, 214], k: 9 },
  KMnO4: { rgb: [122, 18, 112], k: 900 },
};
const WATER = [196, 222, 236, 0.22];

export const capacityOf = (item) => item.capacity ?? GLASS[item.kind].capacity;

// Tilt (degrees) from which the liquid reaches the lip of a straight glass.
export function spillAngle(glass, volume, capacity = glass.capacity) {
  if (volume <= 0) return 180;
  const level = Math.min(1, volume / capacity) * glass.h;
  const t = level >= glass.h / 2
    ? (glass.h - level) / glass.r
    : (glass.h * glass.h) / (4 * glass.r * level);
  return Math.atan(t) / RAD;
}

// Burette flow: drop by drop when the tap is barely open, 2.4 mL/s when it is fully open.
export function tapRate(open) {
  return open < 0.06 ? 0 : 0.04 * 60 ** ((open - 0.06) / 0.94);
}

export class Bench {
  #rest = 0;

  constructor(lab, { assist = true } = {}) {
    this.lab = lab;
    this.assist = assist;
    this.time = 0;
    this.items = new Map();
    this.hands = new Map();
    this.events = [];
    this.poured = {};
    this.spilled = 0;
    this.goggles = false;
    this.finished = null;
    this.streams = [];
    this.late = LATE;
    LAYOUT[lab.type](this, lab);
  }

  add(id, kind, x, y, extra = {}) {
    const item = { id, kind, home: { x, y }, x, y, tilt: 0, heldBy: null, volume: 0, contents: {}, drops: {}, spare: 0, ...extra };
    this.items.set(id, item);
    return item;
  }

  log(code, facts = {}, { once = true } = {}) {
    if (once && this.events.some((e) => e.code === code)) return;
    this.events.push({ t: Number(this.time.toFixed(2)), code, ...facts });
  }

  has(code) {
    return this.events.some((e) => e.code === code);
  }

  // hands: [{ id, x, y, tilt (degrees, right is positive), grab, grabCount, stale }]
  step(dt, hands) {
    // Every phone went silent: the world waits, so nobody is blamed for a lost network.
    if (hands.length && hands.every((h) => h.stale)) {
      this.streams = [];
      return;
    }
    this.#rest += Math.min(dt, 0.25);
    while (this.#rest >= STEP) {
      this.#rest -= STEP;
      this.#tick(hands);
    }
  }

  #tick(hands) {
    this.time += STEP;
    this.streams = [];
    const present = new Set();
    for (const input of hands) {
      present.add(input.id);
      let hand = this.hands.get(input.id);
      if (!hand) this.hands.set(input.id, (hand = { id: input.id, holds: null, grab: false, grabCount: input.grabCount }));
      if (input.stale) {
        this.#freeze(hand);
        continue;
      }
      Object.assign(hand, { x: input.x, y: input.y, tilt: input.tilt });
      // A quick release and grab can fall between two packets: the counter reveals it.
      if (hand.grab && input.grab && input.grabCount !== hand.grabCount) this.#release(hand);
      if (input.grab && (!hand.grab || input.grabCount !== hand.grabCount)) hand.trying = this.#take(hand) ? 0 : this.time + SOON;
      else if (input.grab && this.time < hand.trying && this.#take(hand)) hand.trying = 0;
      if (!input.grab) this.#aimAt(hand);
      if (!input.grab && hand.grab) this.#release(hand);
      hand.grab = input.grab;
      hand.grabCount = input.grabCount;
      if (hand.holds) this.#move(hand);
    }
    for (const [id, hand] of this.hands) {
      if (present.has(id)) continue;
      this.#freeze(hand);
      this.#release(hand);
      this.hands.delete(id);
    }
    for (const item of this.items.values()) {
      if (!item.heldBy && !item.fixed) this.#goHome(item);
    }
    if (this.items.has('burette')) this.#drip();
  }

  // The closest object that a free hand would take.
  reach(hand) {
    let best = null;
    let distance = GRAB_DISTANCE;
    for (const item of this.items.values()) {
      const d = this.#away(item, hand);
      if (d < distance) [best, distance] = [item, d];
    }
    return best;
  }

  // Infinity for what nobody can take now.
  #away(item, { x, y }) {
    if (item.heldBy || item.hidden || !(GLASS[item.kind]?.grab || item.kind === 'tap')) return Infinity;
    return Math.hypot(item.x - x, (item.y + (GLASS[item.kind]?.grip ?? 0) - y) * 0.7);
  }

  // Follows which object stands out for an open hand, and since when.
  #aimAt(hand) {
    const near = this.reach(hand);
    if (near === hand.near) return;
    if (hand.near && this.time - hand.since >= STEADY) hand.before = { item: hand.near, until: this.time + MEMORY };
    Object.assign(hand, { near, since: this.time });
  }

  #wanted(hand) {
    const near = this.reach(hand);
    const { before } = hand;
    const steady = near && near === hand.near && this.time - hand.since >= STEADY;
    if (!steady && before && this.time < before.until && this.#away(before.item, hand) < MISSED) return before.item;
    return near;
  }

  // True when something was taken.
  #take(hand) {
    if (this.finished || hand.holds) return false;
    const item = this.#wanted(hand);
    if (!item) return false;
    if (item.kind === 'goggles') {
      this.goggles = true;
      item.hidden = true;
      this.log('GOGGLES');
      return true;
    }
    item.heldBy = hand.id;
    hand.holds = item.id;
    hand.startTilt = hand.tilt;
    hand.startOpen = item.open || 0;
    this.log('TAKE', { item: item.id }, { once: false });
    return true;
  }

  #release(hand) {
    if (!hand.holds) return;
    Object.assign(this.items.get(hand.holds), { heldBy: null, inside: null });
    hand.holds = null;
  }

  // The phone is silent: nothing flows from its hand, and its tap closes.
  #freeze(hand) {
    if (!hand.holds) return;
    const item = this.items.get(hand.holds);
    if (item.kind === 'tap') {
      item.open = 0;
      hand.startOpen = 0;
      hand.startTilt = hand.tilt;
    }
    item.tilt = 0;
  }

  #goHome(item) {
    const k = 1 - Math.exp(-STEP * 9);
    item.x += (item.home.x - item.x) * k;
    item.y += (item.home.y - item.y) * k;
    item.tilt += (0 - item.tilt) * (1 - Math.exp(-STEP * 22));
  }

  #move(hand) {
    const item = this.items.get(hand.holds);
    if (item.kind === 'tap') {
      // Like a real tap: it follows the wrist and stays where it is left.
      const turn = hand.tilt - hand.startTilt;
      const dead = Math.sign(turn) * Math.max(0, Math.abs(turn) - 4);
      item.open = Math.max(0, Math.min(1, hand.startOpen + dead / 80));
      item.tilt = item.open * 90;
      return;
    }
    const glass = GLASS[item.kind];
    item.tilt = Math.max(-150, Math.min(150, hand.tilt));
    item.x = hand.x;
    item.y = Math.max(glass.h / 2, hand.y - (glass.grip ?? 0));
    if (item.kind === 'pipette') return this.#pipette(item, glass);
    const target = this.#aim(item, glass);
    if (target && this.assist) {
      const lip = lipOf(item);
      const mouth = mouthOf(target);
      const k = smooth((Math.abs(item.tilt) - 12) / 22);
      item.x += (mouth.x - lip.x) * k;
      item.y += Math.max(0, mouth.y + 1.5 - lip.y) * k;
    }
    if (item.kind === 'dropper') this.#indicator(item, target);
    else this.#pour(item, glass, target);
  }

  // The glass that will receive the liquid. It is chosen where the lip will be when the liquid starts to flow,
  // and it is kept until the hand stands up again: a small slide does not send the end of the bottle next door.
  #aim(item, glass) {
    if (!this.assist) return this.#under(item, lipOf(item).x);
    const starts = item.kind === 'dropper' ? 60 : item.kind === 'wash' ? 35 : spillAngle(glass, item.volume);
    const tilt = Math.max(Math.abs(item.tilt), starts) * (item.tilt < 0 ? -1 : 1);
    if (Math.abs(item.tilt) < 12) item.aim = null;
    const target = this.#under(item, lipOf({ ...item, tilt }).x, { keep: item.aim });
    if (Math.abs(item.tilt) >= 12) item.aim = target?.id ?? null;
    return target;
  }

  // The open glass under a point. The one to keep has an advantage of 4 cm.
  #under(item, x, { source = false, keep = null } = {}) {
    let best = null;
    let distance = this.assist ? 9 : 2.5;
    for (const other of this.items.values()) {
      if (other === item || other.hidden || !(other.receives || (source && other.kind === 'bottle'))) continue;
      const d = Math.abs(other.x - x) - (other.id === keep ? 4 : 0);
      if (d < distance) [best, distance] = [other, d];
    }
    return best;
  }

  // Dip it to fill it, lift it when the liquid reaches the mark, turn the wrist to empty it.
  #pipette(item, glass) {
    const tip = item.y - glass.h / 2;
    // It cannot cross the wall of a glass: once dipped, it leaves by the top, even if the hand slides next door.
    const inside = this.items.get(item.inside);
    if (inside && tip >= mouthOf(inside).y) item.inside = null;
    const near = item.inside ? inside : this.#under(item, item.x, { source: true });
    if (near && tip >= mouthOf(near).y) item.over = near.id;
    // A bottle is closed on its sides: the pipette must first be above its neck.
    const target = near?.kind === 'bottle' && item.over !== near.id ? null : near;
    const valve = Math.abs(item.tilt);
    item.tilt = Math.sign(item.tilt) * Math.min(14, valve / 5);
    if (target && this.assist) item.x += (target.x - item.x) * 0.85;
    item.dipped = false;
    if (target && target.volume > 0 && valve < 20) {
      const surface = target.y - GLASS[target.kind].h / 2 + (target.volume / capacityOf(target)) * GLASS[target.kind].h;
      if (tip < surface) {
        item.dipped = true;
        item.inside = target.id;
        const slow = Math.abs(item.volume - item.mark) < 1.2 ? 0.6 : 5;
        const amount = Math.min(slow * STEP, target.volume, glass.capacity - item.volume);
        if (amount <= 0) return;
        this.#handle();
        if (target.kind === 'bottle') this.log('PIPETTE_IN_BOTTLE');
        this.#transfer(target, item, amount);
        return;
      }
    }
    if (valve <= 20 || item.volume <= 0) return;
    const amount = Math.min(item.volume, (valve > 45 ? 9 : 0.6) * STEP);
    this.streams.push({ from: item.id, to: target?.id ?? null, rate: amount / STEP });
    if (target) this.#transfer(item, target, amount);
    else this.#spill(this.#remove(item, amount).amount, item);
  }

  #indicator(item, target) {
    if (Math.abs(item.tilt) < 60) {
      item.wait = 0.15;
      return;
    }
    item.wait = (item.wait ?? 0.15) - STEP;
    if (item.wait > 0 || item.volume < DROP) return;
    item.wait = 0.5;
    item.volume -= DROP;
    this.streams.push({ from: item.id, to: target?.id ?? null, drop: true });
    if (!target) return this.#spill(DROP, item);
    target.drops[item.indicator] = (target.drops[item.indicator] || 0) + 1;
    target.volume += DROP;
    this.log('INDICATOR', { indicator: item.indicator, into: target.id, titrant_mL: this.added() }, { once: false });
  }

  #pour(item, glass, target) {
    if (!glass.flow) return;
    const tilt = Math.abs(item.tilt);
    const start = item.kind === 'wash' ? 35 : spillAngle(glass, item.volume);
    if (tilt <= start || item.volume <= 0) return;
    this.#handle();
    const rate = glass.flow * Math.min(1, (tilt - start) / 45) ** 1.4;
    const amount = Math.min(item.volume, rate * STEP);
    this.streams.push({ from: item.id, to: target?.id ?? null, rate });
    if (target) this.#transfer(item, target, amount);
    else this.#spill(this.#remove(item, amount).amount, item);
  }

  #handle() {
    if (!this.goggles) this.log('NO_GOGGLES');
  }

  #remove(item, amount) {
    const share = Math.min(1, amount / item.volume);
    const part = {};
    for (const [name, mmol] of Object.entries(item.contents)) {
      part[name] = mmol * share;
      item.contents[name] = mmol - part[name];
    }
    item.volume = Math.max(0, item.volume - amount);
    return { amount, part };
  }

  #transfer(item, target, wanted) {
    const room = capacityOf(target) - target.volume;
    const { amount, part } = this.#remove(item, wanted);
    const kept = Math.max(0, Math.min(amount, room));
    for (const [name, mmol] of Object.entries(part)) {
      target.contents[name] = (target.contents[name] || 0) + (mmol * kept) / amount;
    }
    target.volume += kept;
    const key = `${item.id}>${target.id}`;
    this.poured[key] = (this.poured[key] || 0) + kept;
    if (amount - kept > 1e-9) this.#spill(amount - kept, item);
  }

  #spill(amount, item) {
    this.spilled += amount;
    if (this.spilled > 0.5) this.log('SPILL', { from: item.id });
  }

  // Under 0.6 mL/s the liquid leaves the burette as drops of 0.05 mL.
  #drip() {
    const burette = this.items.get('burette');
    const flask = this.items.get('flask');
    const rate = burette.volume > 0 ? tapRate(this.items.get('tap').open) : 0;
    burette.rate = rate;
    burette.past = [...(burette.past ?? []), this.added()].slice(-Math.round(this.late / STEP));
    if (rate === 0) return;
    this.#handle();
    this.log('TAP_OPEN');
    burette.spare += rate * STEP;
    const drops = rate < 0.6;
    const part = Math.min(burette.volume, drops ? (burette.spare >= DROP ? DROP : 0) : burette.spare);
    if (part > 0) {
      burette.spare -= part;
      this.#transfer(burette, flask, part);
    }
    this.streams.push({ from: 'burette', to: 'flask', rate, dripping: drops, drop: drops && part > 0 });
    const left = this.equivalence() - this.added();
    if (left < 1 && left > 0 && !drops) this.log('FAST_NEAR_END');
    if (left < -this.lab.tolerance_mL) this.log('OVERSHOOT');
    burette.late = this.added() - burette.past[0];
  }

  // Titrant that already left the burette.
  added() {
    const burette = this.items.get('burette');
    return burette ? GLASS.burette.capacity - burette.volume : 0;
  }

  // Volume needed for what is really in the flask, not for what the sheet asked.
  equivalence() {
    const { analyte, titrant } = this.lab;
    const mmol = this.items.get('flask').contents[analyte.product] || 0;
    return equivalenceVolume({
      analyte: analyte.product, analyteC: mmol, analyteV: 1, titrant: titrant.product, titrantC: titrant.c,
    });
  }

  // Volume at which the indicator of the flask changes colour. Null when there is nothing to see.
  colourChange() {
    const flask = this.items.get('flask');
    const [indicator] = Object.entries(flask.drops).sort((a, b) => b[1] - a[1])[0] ?? [];
    const { analyte, titrant } = this.lab;
    const mmol = flask.contents[analyte.product] || 0;
    if (!indicator || !mmol) return null;
    return colourChange(indicator, { analyte: analyte.product, analyteC: mmol, analyteV: 1, titrant: titrant.product, titrantC: titrant.c, water: flask.volume - this.added() - 1 });
  }

  pH(id) {
    const item = this.items.get(id);
    return pH(item.contents, item.volume);
  }

  colour(id) {
    const item = this.items.get(id);
    const [indicator] = Object.entries(item.drops).sort((a, b) => b[1] - a[1])[0] ?? [];
    if (indicator && item.volume > 1) {
      const [r, g, b, a] = indicatorColour(indicator, this.pH(id));
      return mixOver([r, g, b, a * Math.min(1, item.drops[indicator] / 3)]);
    }
    for (const [name, tint] of Object.entries(TINT)) {
      const mmol = item.contents[name];
      if (mmol > 0 && item.volume > 0) return mixOver([...tint.rgb, 0.85 * (1 - Math.exp((-tint.k * mmol) / item.volume))]);
    }
    return item.tint ?? WATER;
  }

  // Where the titrant falls, there is too much of it for a moment: the indicator already shows its last colour there.
  // The stirrer mixes this cloud at once at the beginning, and more and more slowly near the colour change. Null when nothing can be seen.
  cloud() {
    const flask = this.items.get('flask');
    const change = this.colourChange();
    if (change === null) return null;
    const [indicator] = Object.entries(flask.drops).sort((a, b) => b[1] - a[1])[0];
    const last = PRODUCTS[this.lab.titrant.product].role === 'base' ? 14 : 0;
    return { colour: indicatorColour(indicator, last), seconds: 0.25 + 1.75 * Math.exp(-Math.max(0, change - this.added()) / 0.8) };
  }

  // What the student wrote: the volume taken and the volume read on the burette, in mL, then the concentration in mol/L.
  finish(written) {
    this.finished ??= assess(this, written);
    return this.finished;
  }
}

export function lipOf(item, { lip: [r, h] } = GLASS[item.kind]) {
  const a = Math.abs(item.tilt) * RAD;
  const s = item.tilt < 0 ? -1 : 1;
  return {
    x: item.x + s * (r * Math.cos(a) + h * Math.sin(a)),
    y: item.y + h * Math.cos(a) - r * Math.sin(a),
  };
}

const mouthOf = (item) => ({ x: item.x, y: item.y + GLASS[item.kind].h / 2 });

const smooth = (t) => {
  const k = Math.max(0, Math.min(1, t));
  return k * k * (3 - 2 * k);
};

function mixOver([r, g, b, a]) {
  const k = a / (a + WATER[3] * (1 - a) || 1);
  return [r, g, b].map((v, i) => Math.round(v * k + WATER[i] * (1 - k))).concat(Number(Math.max(WATER[3], a).toFixed(3)));
}

const LAYOUT = {
  titration(bench, { analyte, titrant }) {
    bench.add('goggles', 'goggles', -41, 2.5);
    bench.add('stock', 'bottle', -31, 6.5, { volume: 200, contents: { [analyte.product]: analyte.c * 200, '~a': 200 }, product: analyte.product });
    bench.add('small', 'small', -20, 3.5, { receives: true, fixed: true });
    bench.add('pipette', 'pipette', -11, 16, { mark: analyte.mL });
    bench.add('methylOrange', 'dropper', -4, 3.5, { volume: 20, indicator: 'methylOrange', tint: [226, 96, 30, 0.8] });
    bench.add('bromothymolBlue', 'dropper', 1, 3.5, { volume: 20, indicator: 'bromothymolBlue', tint: [52, 120, 88, 0.8] });
    bench.add('phenolphthalein', 'dropper', 6, 3.5, { volume: 20, indicator: 'phenolphthalein', tint: [232, 236, 240, 0.4] });
    bench.add('flask', 'flask', 19, 8.5, { receives: true, fixed: true });
    bench.add('burette', 'burette', 19, 39, { volume: 25, contents: { [titrant.product]: titrant.c * 25 }, fixed: true, product: titrant.product });
    bench.add('tap', 'tap', 19, 22, { open: 0, fixed: true });
    bench.add('waste', 'waste', 37, 4.5, { receives: true, fixed: true });
  },
  dilution(bench, { product, stock_c, target_c, final_mL }) {
    bench.add('goggles', 'goggles', -41, 2.5);
    bench.add('stock', 'bottle', -31, 6.5, { volume: 200, contents: { [product]: stock_c * 200, '~a': 200 }, product });
    bench.add('small', 'small', -20, 3.5, { receives: true, fixed: true });
    bench.add('pipette', 'pipette', -11, 16, { mark: (target_c * final_mL) / stock_c });
    bench.add('volumetric', 'volumetric', 6, 10, { receives: true, fixed: true, capacity: final_mL * 1.08 });
    bench.add('water', 'wash', 21, 6.5, { volume: 400 });
    bench.add('waste', 'waste', 37, 4.5, { receives: true, fixed: true });
  },
};

const round = (x, n = 2) => Number(x.toFixed(n));

// Compares what is on the bench with what the lab asked. Each mistake carries its facts:
// the sentence shown to the student may use these numbers and no others.
export function assess(bench, { said, reading, found } = {}) {
  const { lab } = bench;
  const mistakes = [];
  const add = (code, facts = {}) => mistakes.push({ code, ...facts });
  let result = {};

  if (bench.has('NO_GOGGLES')) add('NO_GOGGLES');

  if (lab.type === 'titration') {
    const flask = bench.items.get('flask');
    const taken = flask.contents['~a'] || 0;
    const added = bench.added();
    const expected = bench.equivalence();
    const drops = bench.events.filter((e) => e.code === 'INDICATOR' && e.into === 'flask');
    if ((bench.poured['stock>flask'] || 0) > 0.5) add('NOT_MEASURED');
    if (bench.has('PIPETTE_IN_BOTTLE')) add('PIPETTE_IN_BOTTLE');
    // A student who saw the volume and wrote it made no mistake.
    const counted = Number.isFinite(said) ? said : lab.analyte.mL;
    if (Math.abs(taken - counted) > 0.3) add('WRONG_VOLUME', { expected_mL: round(counted, 1), measured_mL: round(taken, 1) });
    if (!drops.length) add('NO_INDICATOR');
    else {
      const used = drops[0].indicator;
      const setup = { analyte: lab.analyte.product, analyteC: lab.analyte.c, analyteV: lab.analyte.mL, titrant: lab.titrant.product, titrantC: lab.titrant.c };
      if (!indicatorFits(used, setup)) add('WRONG_INDICATOR', { indicator: used });
      if (drops[0].titrant_mL > 0) add('INDICATOR_LATE');
      if (drops.length > 6) add('TOO_MUCH_INDICATOR', { drops: drops.length });
    }
    if (taken > 0.5) {
      const gap = added - expected;
      const facts = { expected_mL: round(expected), poured_mL: round(added) };
      if (gap > lab.tolerance_mL) add('OVERSHOOT', { ...facts, extra_mL: round(gap) });
      if (gap < -lab.tolerance_mL) add('STOPPED_EARLY', { ...facts, missing_mL: round(-gap) });
    }
    if (bench.has('FAST_NEAR_END')) add('FAST_NEAR_END');
    if (Number.isFinite(reading) && Math.abs(reading - added) > 0.1) add(Math.abs(reading - added) > 0.25 ? 'MISREAD_SCALE' : 'MISREAD', { read_mL: round(reading), poured_mL: round(added) });
    if (Number.isFinite(reading) && Number.isFinite(found)) {
      // Only the calculation is checked here, with the volumes that the student wrote.
      const right = (lab.analyte.c * reading) / equivalenceVolume({ analyte: lab.analyte.product, analyteC: lab.analyte.c, analyteV: counted, titrant: lab.titrant.product, titrantC: lab.titrant.c });
      if (Math.abs(found - right) > 0.05 * right) add('WRONG_RESULT', { found_c: found, right_c: Number(right.toPrecision(3)) });
    }
    result = { taken_mL: round(taken), added_mL: round(added), equivalence_mL: round(expected), turn_mL: bench.colourChange() === null ? null : round(bench.colourChange()), late_mL: round(bench.items.get('burette').late ?? 0), pH: round(bench.pH('flask')) };
  }

  if (lab.type === 'dilution') {
    const flask = bench.items.get('volumetric');
    const wanted = (lab.target_c * lab.final_mL) / lab.stock_c;
    const taken = flask.contents['~a'] || 0;
    if ((bench.poured['stock>volumetric'] || 0) > 0.5) add('NOT_MEASURED');
    if (bench.has('PIPETTE_IN_BOTTLE')) add('PIPETTE_IN_BOTTLE');
    if (Math.abs(taken - wanted) > 0.3) add('WRONG_VOLUME', { expected_mL: round(wanted, 1), measured_mL: round(taken, 1) });
    const gap = flask.volume - lab.final_mL;
    const facts = { expected_mL: lab.final_mL, poured_mL: round(flask.volume, 1) };
    if (gap > 0.6) add('OVER_LINE', { ...facts, extra_mL: round(gap, 1) });
    if (gap < -0.6) add('UNDER_LINE', { ...facts, missing_mL: round(-gap, 1) });
    const c = flask.volume > 0 ? (flask.contents[lab.product] || 0) / flask.volume : 0;
    result = { taken_mL: round(taken), final_mL: round(flask.volume), c: Number(c.toPrecision(3)) };
  }

  if (bench.spilled > 0.5) add('SPILL', { spilled_mL: round(bench.spilled, 1) });
  return { mistakes, result, seconds: Math.round(bench.time) };
}
