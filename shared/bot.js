// A robot student. It plays through the same door as a phone: a position, a tilt and a grab.
// It reacts late and its hand trembles. It is used to check that a lab can be finished,
// and to measure the application.

import { Bench, GLASS, capacityOf, lipOf, spillAngle } from './bench.js';
import { INDICATORS, PRODUCTS, bestIndicator, indicatorFits } from './chem.js';

const FRAME = 1 / 60;

export function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Student {
  // plan: mistakes made on purpose, for example { noGoggles: true, extra_mL: 2 }
  // looks: it closes its hand when it sees the right object light up, and waits to see it taken, then put down. A camera is late, a button is not.
  constructor(bench, { seed = 1, reaction = 0.25, tremor = 0, plan = {}, id = 1, looks = false } = {}) {
    Object.assign(this, { bench, reaction, tremor, plan, id, looks, x: 0, y: 24, tilt: 0, grab: false, grabCount: 0 });
    this.rnd = random(seed);
    this.shake = { x: 0, y: 0, tilt: 0 };
    this.past = [];
    this.script = this.#play();
    this.done = false;
  }

  // One frame: returns what the phone would send.
  next() {
    if (!this.done) this.done = Boolean(this.script.next().done);
    for (const [key, size] of [['x', 0.5], ['y', 0.5], ['tilt', 1.2]]) {
      const noise = (this.rnd() + this.rnd() + this.rnd() - 1.5) * size * this.tremor;
      this.shake[key] = this.shake[key] * 0.92 + noise;
    }
    return {
      id: this.id,
      x: this.x + this.shake.x,
      y: this.y + this.shake.y,
      tilt: this.tilt + this.shake.tilt,
      grab: this.grab,
      grabCount: this.grabCount,
    };
  }

  // What the eyes see now is what was on the screen "reaction" seconds ago.
  *#watch(read, until, limit = 40) {
    const seen = [];
    const late = Math.round(this.reaction / FRAME);
    for (let i = 0; i < limit / FRAME; i++) {
      seen.push(read());
      if (seen.length > late && until(seen[seen.length - 1 - late])) return true;
      yield;
    }
    return false;
  }

  *#wait(seconds) {
    for (let i = 0; i < seconds / FRAME; i++) yield;
  }

  *#go(to, seconds = 0.6) {
    const from = { x: this.x, y: this.y, tilt: this.tilt };
    const n = Math.max(1, Math.round(seconds / FRAME));
    for (let i = 1; i <= n; i++) {
      const k = (1 - Math.cos((Math.PI * i) / n)) / 2;
      for (const key of Object.keys(to)) this[key] = from[key] + (to[key] - from[key]) * k;
      yield;
    }
  }

  *#take(id) {
    const item = this.bench.items.get(id);
    yield* this.#go({ x: item.home.x, y: item.home.y + (GLASS[item.kind]?.grip ?? 0), tilt: 0 });
    yield* this.#wait(0.1);
    if (this.looks) {
      yield* this.#watch(() => this.bench.reach(this.bench.hands.get(this.id) ?? this), (near) => near === item, 4);
      yield* this.#wait(0.3);
    }
    this.grab = true;
    this.grabCount++;
    yield* this.#wait(0.15);
    if (!this.looks) return;
    yield* this.#watch(() => item.heldBy || item.hidden, Boolean, 4);
    yield* this.#wait(0.3);
  }

  *#drop() {
    this.grab = false;
    yield* this.#wait(0.4);
    if (this.looks) yield* this.#watch(() => this.bench.hands.get(this.id)?.grab, (held) => !held, 4);
  }

  // Pours until "read()" reaches "goal": quickly at first, then slowly.
  *#pour(id, into, read, goal, { slow = 3 } = {}) {
    const item = this.bench.items.get(id);
    const to = this.bench.items.get(into);
    yield* this.#take(id);
    yield* this.#go({ y: 26 }, 0.5);
    // The eyes put the lip, and not the middle of the bottle, above the glass.
    const starts = item.kind === 'wash' ? 35 : spillAngle(GLASS[item.kind], item.volume);
    yield* this.#go({ x: to.x - lipOf({ kind: item.kind, x: 0, y: 0, tilt: starts }).x }, 0.6);
    for (let i = 0; i < 60 / FRAME; i++) {
      const left = goal - (this.past.push(read()), this.past[Math.max(0, this.past.length - 1 - Math.round(this.reaction / FRAME))]);
      if (left <= 0.12) break;
      const wanted = Math.min(8, Math.max(0.25, left / slow * 2));
      const flowing = this.bench.streams.find((s) => s.from === item.id)?.rate ?? 0;
      this.tilt = Math.max(0, Math.min(120, this.tilt + (flowing < wanted ? 14 : -40) * FRAME));
      yield;
    }
    this.past = [];
    yield* this.#go({ tilt: 0 }, 0.15);
    yield* this.#wait(0.3);
    yield* this.#drop();
  }

  *#pipette(from, into, goal) {
    const { bench } = this;
    const pipette = bench.items.get('pipette');
    const source = bench.items.get(from);
    const base = source.y - GLASS[source.kind].h / 2;
    yield* this.#take('pipette');
    yield* this.#go({ y: 38 }, 0.4);
    yield* this.#go({ x: source.x }, 0.6);
    yield* this.#go({ y: base + 0.6 + 22 }, 0.5);
    yield* this.#watch(() => pipette.volume, (v) => v >= goal - 0.6 * this.reaction);
    yield* this.#go({ y: 40 }, 0.25);
    yield* this.#go({ x: bench.items.get(into).x }, 0.8);
    yield* this.#go({ tilt: 70 }, 0.3);
    yield* this.#watch(() => pipette.volume, (v) => v <= 0);
    yield* this.#go({ tilt: 0 }, 0.3);
    yield* this.#drop();
  }

  *#play() {
    const { bench, plan } = this;
    const { lab } = bench;
    yield* this.#wait(0.3);
    if (!plan.noGoggles) {
      yield* this.#take('goggles');
      yield* this.#drop();
    }
    if (plan.spill_mL) {
      const id = lab.type === 'mix' ? 'bottleA' : 'stock';
      yield* this.#take(id);
      yield* this.#go({ x: -14, y: 30 }, 0.6);
      bench.assist = false;
      const before = bench.spilled;
      yield* this.#go({ x: 20, tilt: 40 }, 0.6);
      for (let i = 0; i < 900 && bench.spilled - before < plan.spill_mL; i++) {
        this.tilt = Math.min(110, this.tilt + 0.5);
        yield;
      }
      yield* this.#go({ tilt: 0 }, 0.2);
      bench.assist = true;
      yield* this.#drop();
    }
    if (lab.type === 'titration') yield* this.#titration();
    if (lab.type === 'dilution') yield* this.#dilution();
    if (lab.type === 'mix') yield* this.#mix();
    yield* this.#wait(0.5);
  }

  *#titration() {
    const { bench, plan } = this;
    const { lab } = bench;
    const take = lab.analyte.mL + (plan.wrongVolume_mL ?? 0);
    const small = bench.items.get('small');
    if (plan.direct) {
      const flask = bench.items.get('flask');
      yield* this.#pour('stock', 'flask', () => flask.volume, take);
    } else {
      yield* this.#pour('stock', 'small', () => small.volume, 45, { slow: 5 });
      yield* this.#pipette(plan.fromBottle ? 'stock' : 'small', 'flask', take);
    }
    const setup = { analyte: lab.analyte.product, analyteC: lab.analyte.c, analyteV: lab.analyte.mL, titrant: lab.titrant.product, titrantC: lab.titrant.c };
    const all = Object.keys(INDICATORS);
    const right = bestIndicator(setup) ?? all[0];
    const wrong = all.find((i) => !indicatorFits(i, setup));
    const indicator = plan.wrongIndicator && wrong ? wrong : right;
    if (!plan.noIndicator && !plan.lateIndicator) yield* this.#indicator(indicator, plan.drops ?? 3);

    const goal = bench.equivalence() + (plan.extra_mL ?? 0) - (plan.missing_mL ?? 0);
    yield* this.#take('tap');
    const tap = bench.items.get('tap');
    const turn = (open) => 4 + open * 80;
    yield* this.#go({ tilt: turn(0.85) }, 0.4);
    if (plan.lateIndicator) {
      yield* this.#watch(() => bench.added(), (v) => v >= goal * 0.4);
      yield* this.#go({ tilt: 0 }, 0.3);
      yield* this.#drop();
      yield* this.#indicator(indicator, 3);
      yield* this.#take('tap');
      yield* this.#go({ tilt: turn(0.8) }, 0.4);
    }
    const margin = plan.fast ? 0.6 : 2.6;
    yield* this.#watch(() => bench.added(), (v) => v >= goal - margin);
    if (!plan.fast) {
      yield* this.#go({ tilt: turn(0.4) }, 0.25);
      yield* this.#watch(() => bench.added(), (v) => v >= goal - 0.45);
      yield* this.#go({ tilt: turn(0.2) }, 0.2);
    }
    // Without a plan, the student stops on the colour, exactly like in a real lab.
    const free = !plan.extra_mL && !plan.missing_mL && !plan.noIndicator && !plan.wrongIndicator;
    if (free) {
      const rising = PRODUCTS[lab.titrant.product].role === 'base';
      const stop = INDICATORS[indicator].stop[rising ? 'base' : 'acid'];
      yield* this.#watch(() => bench.pH('flask'), (x) => (rising ? x >= stop : x <= stop));
    } else yield* this.#watch(() => bench.added(), (v) => v >= goal - 0.03);
    yield* this.#go({ tilt: 0 }, 0.12);
    if (tap.open > 0) yield* this.#go({ tilt: -20 }, 0.12);
    yield* this.#wait(0.2);
    yield* this.#go({ tilt: 0 }, 0.1);
    yield* this.#drop();
  }

  *#indicator(id, drops) {
    const { bench } = this;
    const flask = bench.items.get('flask');
    yield* this.#take(id);
    yield* this.#go({ y: 27 }, 0.4);
    yield* this.#go({ x: flask.x - 5 }, 0.5);
    yield* this.#go({ tilt: 80 }, 0.3);
    yield* this.#watch(() => flask.drops[id] ?? 0, (n) => n >= drops, 20);
    yield* this.#go({ tilt: 0 }, 0.15);
    yield* this.#drop();
  }

  *#dilution() {
    const { bench, plan } = this;
    const { lab } = bench;
    const flask = bench.items.get('volumetric');
    const take = (lab.target_c * lab.final_mL) / lab.stock_c + (plan.wrongVolume_mL ?? 0);
    const small = bench.items.get('small');
    if (plan.direct) yield* this.#pour('stock', 'volumetric', () => flask.volume, take);
    else {
      yield* this.#pour('stock', 'small', () => small.volume, Math.max(35, take + 12), { slow: 5 });
      yield* this.#pipette(plan.fromBottle ? 'stock' : 'small', 'volumetric', take);
    }
    const line = Math.min(capacityOf(flask) - 0.2, lab.final_mL + (plan.extra_mL ?? 0) - (plan.missing_mL ?? 0));
    yield* this.#pour('water', 'volumetric', () => flask.volume, line);
  }

  *#mix() {
    const { bench, plan } = this;
    const { lab } = bench;
    const beaker = bench.items.get('beaker');
    for (const side of ['a', 'b']) {
      const S = side.toUpperCase();
      const goal = lab[side].mL + (side === 'a' ? plan.wrongVolume_mL ?? 0 : 0);
      if (plan.direct) {
        const before = beaker.volume;
        yield* this.#pour(`bottle${S}`, 'beaker', () => beaker.volume - before, goal);
        continue;
      }
      const cylinder = bench.items.get(`cylinder${S}`);
      yield* this.#pour(`bottle${S}`, `cylinder${S}`, () => cylinder.volume, goal);
      yield* this.#take(`cylinder${S}`);
      yield* this.#go({ y: 24 }, 0.4);
      yield* this.#go({ x: beaker.x - 9 }, 0.5);
      yield* this.#go({ tilt: 118 }, 1);
      yield* this.#watch(() => cylinder.volume, (v) => v <= 0.01, 12);
      yield* this.#go({ tilt: 0 }, 0.3);
      yield* this.#drop();
    }
  }
}

// Plays a whole lab and returns the report.
export function play(lab, options = {}) {
  const bench = new Bench(lab);
  const student = new Student(bench, options);
  for (let i = 0; i < 400 / FRAME && !student.done; i++) bench.step(FRAME, [student.next()]);
  const reading = lab.type === 'titration' ? Math.round((bench.added() + (options.plan?.misread_mL ?? 0)) * 20) / 20 : undefined;
  return { ...bench.finish({ reading, found: options.plan?.found }), done: student.done, bench };
}

// The last check of a new lab: a careful robot must be able to finish it without any mistake.
export function canBeFinished(lab) {
  const report = play(lab, { reaction: 0.15 });
  return report.done && report.mistakes.length === 0;
}
