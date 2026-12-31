import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Bench, GLASS, assess, spillAngle } from '../shared/bench.js';
import { canBeFinished, play, Student } from '../shared/bot.js';
import { checkLab } from '../shared/lab.js';
import { LABS } from '../shared/labs.js';

const TITRATION = { type: 'titration', analyte: { product: 'HCl', c: 0.1, mL: 20 }, titrant: { product: 'NaOH', c: 0.1 }, tolerance_mL: 0.2 };
const DILUTION = { type: 'dilution', product: 'CuSO4', stock_c: 0.5, target_c: 0.05, final_mL: 100 };
const codes = (report) => report.mistakes.map((m) => m.code);

test('a full glass spills sooner than an almost empty one', () => {
  const g = GLASS.small;
  assert.ok(spillAngle(g, 24) < spillAngle(g, 12) && spillAngle(g, 12) < spillAngle(g, 2));
  assert.ok(Math.abs(spillAngle(g, 12.5) - spillAngle(g, 12.4999)) < 0.01);
  assert.equal(spillAngle(g, 0), 180);
});

test('a careful student makes no mistake', () => {
  for (const { id, lab } of LABS) assert.deepEqual([checkLab(lab), codes(play(lab)), canBeFinished(lab)], [[], [], true], id);
});

test('each mistake made on purpose is named', () => {
  const cases = [
    [TITRATION, { noGoggles: true }, 'NO_GOGGLES'], [TITRATION, { extra_mL: 1.5 }, 'OVERSHOOT'], [TITRATION, { missing_mL: 2 }, 'STOPPED_EARLY'],
    [TITRATION, { noIndicator: true }, 'NO_INDICATOR'], [TITRATION, { lateIndicator: true }, 'INDICATOR_LATE'], [TITRATION, { drops: 9 }, 'TOO_MUCH_INDICATOR'],
    [TITRATION, { wrongVolume_mL: -3 }, 'WRONG_VOLUME'], [TITRATION, { direct: true }, 'NOT_MEASURED'], [TITRATION, { fromBottle: true }, 'PIPETTE_IN_BOTTLE'],
    [TITRATION, { spill_mL: 3 }, 'SPILL'], [TITRATION, { misread_mL: 0.15 }, 'MISREAD'], [TITRATION, { misread_mL: 0.5 }, 'MISREAD_SCALE'], [TITRATION, { found: 0.2 }, 'WRONG_RESULT'],
    [{ ...TITRATION, analyte: { product: 'CH3COOH', c: 0.1, mL: 20 } }, { wrongIndicator: true }, 'WRONG_INDICATOR'],
    [DILUTION, { extra_mL: 3 }, 'OVER_LINE'], [DILUTION, { missing_mL: 4 }, 'UNDER_LINE'], [DILUTION, { spill_mL: 3 }, 'SPILL'],
  ];
  for (const [lab, plan, code] of cases) assert.ok(codes(play(lab, { plan })).includes(code), `${JSON.stringify(plan)} should give ${code}, got ${codes(play(lab, { plan }))}`);
});

test('the calculated concentration is checked with the reading of the student', () => {
  // Two protons: 10 mL of H2SO4 and 20 mL of NaOH 0.1 mol/L give 0.1 mol/L.
  const lab = { ...TITRATION, analyte: { product: 'H2SO4', c: 0.1, mL: 10 } };
  assert.ok(!codes(play(lab, { plan: { found: 0.1 } })).includes('WRONG_RESULT'));
  assert.ok(codes(play(lab, { plan: { found: 0.2 } })).includes('WRONG_RESULT'));
});

test('a volume that the student wrote down is not a wrong volume', () => {
  const { bench } = play(TITRATION, { plan: { wrongVolume_mL: -1 } });
  assert.ok(codes(assess(bench)).includes('WRONG_VOLUME'));
  assert.ok(!codes(assess(bench, { said: 19 })).includes('WRONG_VOLUME'));
});

test('the bench remembers what fell while a fast hand was closing the tap', () => {
  const careful = play(TITRATION).result;
  const fast = play(TITRATION, { plan: { fast: true, extra_mL: 1 } }).result;
  assert.ok(careful.late_mL < 0.1, `careful: ${careful.late_mL}`);
  assert.ok(fast.late_mL > careful.late_mL, `fast: ${fast.late_mL}`);
  assert.ok(Math.abs(careful.turn_mL - careful.equivalence_mL) < 0.05);
  assert.equal(play(TITRATION, { plan: { noIndicator: true } }).result.turn_mL, null);
});

test('no liquid appears or disappears', () => {
  for (const [lab, plan] of [[TITRATION, { spill_mL: 3 }], [DILUTION, { extra_mL: 3 }]]) {
    const total = (bench) => [...bench.items.values()].reduce((s, i) => s + i.volume, 0) + bench.spilled;
    assert.ok(Math.abs(total(new Bench(lab)) - total(play(lab, { plan }).bench)) < 1e-6);
  }
});

test('the result does not depend on the frame rate', () => {
  const volume = (fps) => {
    const bench = new Bench(TITRATION);
    const hand = (tilt) => [{ id: 1, x: 19, y: 22, tilt, grab: true, grabCount: 1 }];
    bench.step(0.1, hand(0));
    for (let i = 0; i < 5 * fps; i++) bench.step(1 / fps, hand(60));
    return bench.added();
  };
  assert.ok(volume(60) > 1);
  assert.ok(Math.abs(volume(60) - volume(20)) < 0.1);
});

test('a silent phone stops the liquid and closes the tap', () => {
  const bench = new Bench(TITRATION);
  const hand = (extra) => ({ id: 1, x: 19, y: 22, tilt: 0, grab: true, grabCount: 1, ...extra });
  const other = { id: 2, x: -40, y: 40, tilt: 0, grab: false, grabCount: 0 };
  bench.step(0.1, [hand(), other]);
  bench.step(0.2, [hand({ tilt: 80 }), other]);
  const before = bench.added();
  assert.ok(before > 0);
  for (let i = 0; i < 60; i++) bench.step(1 / 60, [hand({ tilt: 80, stale: true }), other]);
  assert.ok(bench.added() - before < 0.06);
  assert.equal(bench.items.get('tap').open, 0);
  const paused = bench.time;
  bench.step(1, [hand({ stale: true })]);
  assert.equal(bench.time, paused);
});

test('a pipette inside a glass does not cross its wall', () => {
  const bench = new Bench(TITRATION);
  bench.items.get('small').volume = 60;
  bench.items.get('small').contents = { HCl: 6, '~a': 60 };
  // The pipette is held 9 cm above its centre: its point is 22 cm under the hand.
  const hold = (x, y, seconds) => {
    for (let i = 0; i < seconds * 60; i++) bench.step(1 / 60, [{ id: 1, x, y, tilt: 0, grab: true, grabCount: 1 }]);
  };
  hold(-11, 25, 0.1);
  hold(-20, 38, 0.1);
  hold(-20, 22.6, 1);
  const pipette = bench.items.get('pipette');
  assert.ok(pipette.volume > 3);
  hold(-29, 22.6, 1); // the hand slides next to the bottle, without going up
  assert.ok(!bench.has('PIPETTE_IN_BOTTLE'));
  assert.ok(pipette.x > -23);
  hold(-31, 40, 0.2); // it leaves by the top, then really goes into the bottle
  hold(-31, 26, 0.5);
  assert.ok(bench.has('PIPETTE_IN_BOTTLE'));
});

// A pupil with goggles, 45 mL in the small beaker, and a pipette moved from point to point: [x, y, tilt, seconds].
function withPipette(lab, path) {
  const bench = new Bench(lab);
  bench.goggles = true;
  const product = lab.product ?? lab.analyte.product;
  Object.assign(bench.items.get('small'), { volume: 45, contents: { [product]: 45 * (lab.stock_c ?? lab.analyte.c), '~a': 45 } });
  const hand = { id: 1, x: -11, y: 25, tilt: 0, grab: true, grabCount: 1 };
  bench.step(0.1, [hand]);
  for (const [x, y, tilt, seconds] of path) {
    const from = { ...hand };
    const n = Math.round(seconds * 60);
    for (let i = 1; i <= n; i++) {
      const k = Math.min(1, i / 20);
      Object.assign(hand, { x: from.x + (x - from.x) * k, y: from.y + (y - from.y) * k, tilt: from.tilt + (tilt - from.tilt) * k });
      bench.step(1 / 60, [{ ...hand }]);
    }
  }
  return bench;
}

test('a pipette never enters a bottle through its side', () => {
  // The hand slides by 7 cm in the beaker, then goes up: the liquid of the bottle is higher than the rim of the beaker.
  const bench = withPipette(TITRATION, [[-20, 38, 0, 0.5], [-20, 22.6, 0, 3], [-27, 22.6, 0, 0.5], [-27, 40, 0, 0.6]]);
  assert.ok(bench.items.get('pipette').volume > 8);
  assert.ok(!bench.has('PIPETTE_IN_BOTTLE') && !bench.poured['stock>pipette']);
});

test('two hands cannot hold the same object', () => {
  const bench = new Bench(TITRATION);
  const at = (id) => ({ id, x: -31, y: 7, tilt: 0, grab: true, grabCount: 1 });
  bench.step(0.1, [at(1), at(2)]);
  assert.equal(bench.hands.get(1).holds, 'stock');
  assert.notEqual(bench.hands.get(2).holds, 'stock');
});

test('labs that cannot be played are refused', () => {
  const bad = (change) => checkLab({ ...TITRATION, ...change }).length > 0;
  assert.deepEqual(checkLab(TITRATION), []);
  assert.ok(bad({ titrant: { product: 'HCl', c: 0.1 } }));
  assert.ok(bad({ titrant: { product: 'NH3', c: 0.1 }, analyte: { product: 'CH3COOH', c: 0.1, mL: 20 } }));
  assert.ok(bad({ analyte: { product: 'H2SO4', c: 0.1, mL: 20 } }), 'needs 40 mL, the burette holds 25');
  assert.deepEqual(checkLab({ ...TITRATION, analyte: { product: 'H2SO4', c: 0.1, mL: 10 } }), []);
  assert.ok(bad({ analyte: { product: 'HCl', c: '0.1', mL: 20 } }));
  assert.ok(checkLab({ ...DILUTION, product: 'H2SO4' }).length);
  assert.ok(checkLab({ ...DILUTION, target_c: 0.6 }).length);
  assert.ok(checkLab(null).length && checkLab({ type: 'explosion' }).length);
});

test('a hand that slides by 2 cm still pours into the right glass', () => {
  for (const [name, lab] of Object.entries({ TITRATION, DILUTION })) {
    for (const slide of [-2, -1, 1, 2]) {
      const bench = new Bench(lab);
      const student = new Student(bench, { reaction: 0.2 });
      for (let i = 0; i < 24000 && !student.done; i++) {
        const move = student.next();
        bench.step(1 / 60, [{ ...move, x: move.x + slide }]);
      }
      assert.ok(student.done, `${name}, ${slide} cm: not finished`);
      assert.ok(bench.spilled < 0.5, `${name}, ${slide} cm: ${bench.spilled.toFixed(1)} mL spilled`);
    }
  }
});

test('a camera that answers late widens what is not charged to the student', () => {
  const closing = (late) => {
    const bench = new Bench(TITRATION);
    if (late) bench.late = late;
    const student = new Student(bench, { plan: { extra_mL: 1, fast: true } });
    while (!student.done) bench.step(1 / 60, [student.next()]);
    return bench.finish({}).result.late_mL;
  };
  assert.ok(closing(0.6) > 1.5 * closing(), `${closing(0.6)} and ${closing()}`);
});

// Plays [seconds, x, y, closed?] steps with one hand, and gives what it holds at the end.
function holds(steps, bench = new Bench(TITRATION)) {
  let closed = false;
  let grabCount = 0;
  for (const [seconds, x, y, grab] of steps) {
    if (grab && !closed) grabCount++;
    closed = Boolean(grab);
    for (let i = 0; i < seconds * 60; i++) bench.step(1 / 60, [{ id: 5, x, y, tilt: 0, grab: closed, grabCount }]);
  }
  return bench.hands.get(5).holds;
}

test('a hand that closes too soon, or slides while it closes, still takes what it wanted', () => {
  // The bulb of the pipette is at (-11, 25).
  assert.equal(holds([[0.5, -11, 25], [0.2, -11, 25, true]]), 'pipette');
  assert.equal(holds([[0.5, 12, 40], [0.3, 12, 40, true], [0.2, -11, 25, true]]), 'pipette', 'closed 0.3 s too soon');
  assert.equal(holds([[0.5, -11, 25], [0.1, -26, 28], [0.2, -26, 28, true]]), 'pipette', 'slid by 15 cm at the last moment');
  // Two droppers are 5 cm apart: the one that stood out before the slide is the one that is wanted.
  assert.equal(holds([[0.5, 1, 3.5], [0.1, 5, 3.5], [0.2, 5, 3.5, true]]), 'bromothymolBlue');
  assert.equal(holds([[0.5, 1, 3.5], [0.4, 5, 3.5], [0.2, 5, 3.5, true]]), 'phenolphthalein', 'a real choice is respected');
});

test('a closed hand does not collect everything on its way', () => {
  assert.equal(holds([[0.5, 12, 40], [1, 12, 40, true], [0.5, -11, 25, true]]), null, 'closed for a long time');
  assert.equal(holds([[0.5, -11, 25], [0.1, 25, 40], [0.2, 25, 40, true]]), null, 'too far from what it saw');
});

test('two hands work at the same time, and cannot take the same object', () => {
  const bench = new Bench(TITRATION);
  const both = (grab, x = -31) => { for (let i = 0; i < 30; i++) bench.step(1 / 60, [{ id: 5, x: -11, y: 25, tilt: 0, grab, grabCount: Number(grab) }, { id: 6, x, y: 6, tilt: 0, grab, grabCount: Number(grab) }]); };
  both(false);
  both(true);
  assert.deepEqual([5, 6].map((id) => bench.hands.get(id).holds), ['pipette', 'stock']);
  const other = new Bench(TITRATION);
  for (const grab of [false, true]) for (let i = 0; i < 30; i++) other.step(1 / 60, [5, 6].map((id) => ({ id, x: -11, y: 25, tilt: 0, grab, grabCount: Number(grab) })));
  assert.deepEqual([5, 6].map((id) => other.hands.get(id).holds), ['pipette', null]);
});
