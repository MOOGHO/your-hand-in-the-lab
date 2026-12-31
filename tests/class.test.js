import assert from 'node:assert/strict';
import { test } from 'node:test';
import { play } from '../shared/bot.js';
import { homeworkOf, sheetOf } from '../shared/advice.js';
import { LINKS, askedOf, classReport, flaskOf, pricesOf } from '../shared/class.js';
import { factOf } from '../shared/class-words.js';
import { checkLab } from '../shared/lab.js';
import { LABS } from '../shared/labs.js';

const lab = { type: 'titration', analyte: { product: 'HCl', c: 0.08, mL: 20 }, titrant: { product: 'NaOH', c: 0.1 }, tolerance_mL: 0.2 };
const right = { taken: 20, said: 20, added: 16, reading: 16, turn: 16, late: 0, found: 0.08, mistakes: [] };

// A robot plays a whole titration, then calculates with what it wrote down.
function robot(plan, { pupil = 1, of = lab, sums = 1, said = of.analyte.mL } = {}) {
  const { result, mistakes, bench } = play(of, { seed: pupil, plan });
  const reading = Math.round((bench.added() + (plan.misread_mL ?? 0)) * 20) / 20;
  const found = Number(((of.titrant.c * reading) / said).toPrecision(3)) * sums;
  return { pupil, taken: result.taken_mL, said, added: result.added_mL, reading, turn: result.turn_mL, late: result.late_mL, found, mistakes: mistakes.map((m) => m.code) };
}

test('the five links give back the whole error of the result, in every lab', () => {
  for (const { lab: of } of LABS.filter((l) => l.lab.type === 'titration')) {
    for (const plan of [{}, { wrongVolume_mL: -1 }, { extra_mL: 1.2 }, { misread_mL: 1 }, { wrongIndicator: true }, { noIndicator: true, extra_mL: 2 }, { wrongVolume_mL: -1, extra_mL: 0.8 }]) {
      const { share, total } = pricesOf(of, robot(plan, { of }));
      assert.ok(Math.abs(LINKS.reduce((p, k) => p * (1 + share[k]), 1) - (1 + total)) < 1e-9, JSON.stringify(plan));
    }
  }
});

test('each mistake goes to its own gesture, and a careful student is not accused', () => {
  const wrong = (...args) => pricesOf(lab, robot(...args)).wrong;
  assert.deepEqual(wrong({}), []);
  assert.deepEqual(wrong({ wrongVolume_mL: -1 }), ['pipette']);
  assert.deepEqual(wrong({ extra_mL: 1.2 }), ['tap']);
  assert.deepEqual(wrong({ missing_mL: 1.2 }), ['tap']);
  assert.deepEqual(wrong({ misread_mL: 1 }), ['reading']);
  assert.deepEqual(wrong({}, { sums: 2 }), ['sums']);
  assert.deepEqual(wrong({ noIndicator: true, extra_mL: 2 }), ['indicator']);
});

test('a volume that is not the one of the sheet is no mistake when the student wrote it down', () => {
  const r = robot({ wrongVolume_mL: -1 }, { said: 19 });
  assert.deepEqual(pricesOf(lab, r).wrong, []);
  assert.ok(Math.abs(pricesOf(lab, r).total) < 0.02);
});

test('the wrong indicator is not the fault of the hand on the tap', () => {
  // Methyl orange changes long before the end point of ethanoic acid: the student stops at the colour, and does it well.
  const vinegar = LABS.find((l) => l.id === 'titration-vinegar').lab;
  const early = { ...right, turn: 3, added: 3, reading: 3, found: 0.015 };
  assert.deepEqual(pricesOf(vinegar, early).wrong, ['indicator']);
});

test('two wrong gestures that hide each other are seen under a right result', () => {
  const p = pricesOf(lab, robot({ wrongVolume_mL: -1, extra_mL: 0.8 }));
  assert.ok(Math.abs(p.total) < 0.02);
  assert.equal(p.hidden, true);
  assert.deepEqual([...p.wrong].sort(), ['pipette', 'tap']);
  // A number copied from a neighbour after one wrong gesture hides nothing.
  assert.equal(pricesOf(lab, { ...right, added: 17, reading: 17, found: 0.08 }).hidden, false);
});

test('what the camera could not follow is not measured', () => {
  const late = { ...right, added: 16.6, reading: 16.6, found: 0.083 };
  assert.deepEqual(pricesOf(lab, late).wrong, ['tap']);
  const p = pricesOf(lab, { ...late, late: 0.7 });
  assert.deepEqual([p.wrong, p.unsure], [[], true]);
  assert.equal(pricesOf(lab, { ...right, found: null }), null);
});

test('the question is about the worst gesture, never about the calculation', () => {
  assert.deepEqual(askedOf(pricesOf(lab, robot({ wrongVolume_mL: -1 }))), { link: 'pipette', side: 'low' });
  assert.deepEqual(askedOf(pricesOf(lab, robot({ extra_mL: 1 }, { sums: 2 }))), { link: 'tap', side: 'high' });
  assert.deepEqual(askedOf(pricesOf(lab, robot({}, { sums: 2 }))), { link: 'other', side: 'high' });
});

test('every fact can be written in three languages, without a hole', () => {
  for (const plan of [{}, { wrongVolume_mL: -1 }, { extra_mL: 1 }, { missing_mL: 1 }, { misread_mL: 1 }, { noIndicator: true, extra_mL: 2 }, { wrongIndicator: true }]) {
    const r = robot(plan);
    const prices = pricesOf(lab, r);
    for (const link of [...LINKS, 'other']) for (const lang of ['en', 'fr', 'ar']) {
      const text = factOf(link, prices, r, lang);
      assert.ok(text.length > 20 && !/[{}]|undefined|NaN|null/.test(text), `${link} ${lang}: ${text}`);
    }
  }
});

test('each student has a flask that can be played, never the one of the teacher or of the first time', () => {
  for (const { lab: of } of LABS.filter((l) => l.lab.type === 'titration')) {
    const flasks = new Set();
    for (let pupil = 1; pupil <= 40; pupil++) for (const turn of [1, 2]) {
      const own = flaskOf(of, 'ABCDEF', pupil, turn);
      assert.deepEqual(checkLab(own), []);
      assert.notEqual(own.analyte.c, of.analyte.c);
      assert.deepEqual(own, flaskOf(of, 'ABCDEF', pupil, turn));
      flasks.add(own.analyte.c);
      if (turn === 2) assert.notEqual(own.analyte.c, flaskOf(of, 'ABCDEF', pupil, 1).analyte.c);
    }
    assert.ok(flasks.size > 60, `${flasks.size} different flasks for 80 titrations`);
  }
});

test('the report starts with the gesture that spoiled the most results, and says what changed the second time', () => {
  const plans = [{}, { extra_mL: 1 }, { extra_mL: 1.4 }, { wrongVolume_mL: -1 }, { extra_mL: 0.8, wrongVolume_mL: -1 }, { noGoggles: true }];
  const first = plans.map((plan, i) => ({ ...robot(plan, { pupil: i + 1, of: flaskOf(lab, 'ABCDEF', i + 1, 1) }), side: i === 2 ? 'low' : 'high', idea: i === 2 ? 'dilution' : null }));
  const again = [robot({}, { pupil: 2, of: flaskOf(lab, 'ABCDEF', 2, 2) }), robot({ extra_mL: 1 }, { pupil: 3, of: flaskOf(lab, 'ABCDEF', 3, 2) })];
  const report = classReport(lab, 'ABCDEF', [...first, ...again]);
  assert.deepEqual(report.links.map((l) => [l.link, l.pupils]), [['tap', [2, 3, 5]], ['pipette', [4, 5]]]);
  assert.deepEqual(report.hidden, [5]);
  // Student 4 took too little and says "too high"; student 5 is asked about the larger of the two gestures.
  assert.ok(report.notions.find((x) => x.link === 'effect').pupils.includes(4));
  assert.deepEqual(report.notions.find((x) => x.link === 'safety').pupils, [6]);
  assert.deepEqual(report.ideas, [{ idea: 'dilution', pupils: [3] }]);
  assert.deepEqual([report.measured, report.again.pupils, report.again.had, report.again.corrected], [6, 2, 2, 1]);
  assert.ok(report.again.before > report.again.after);
  assert.equal(classReport(lab, 'ABCDEF', []).pupils.length, 0);
});

test('the sheet of a student names each wrong gesture, gives advice, and has no hole in three languages', () => {
  const plans = [{}, { extra_mL: 1 }, { missing_mL: 1 }, { wrongVolume_mL: -1 }, { extra_mL: 0.8, wrongVolume_mL: -1 }, { misread_mL: 1 }, { noIndicator: true, extra_mL: 2 }, { noGoggles: true, spill_mL: 3 }];
  const results = plans.map((plan, i) => ({ ...robot(plan, { pupil: i + 1, of: flaskOf(lab, 'ABCDEF', i + 1, 1) }), side: 'same', why: 'x', idea: 'dilution' }));
  const { pupils } = classReport(lab, 'ABCDEF', results);
  for (const p of pupils) for (const lang of ['en', 'fr', 'ar']) {
    const sheet = sheetOf(p, lang);
    assert.deepEqual(sheet.wrong.map((x) => x.link), p.prices.wrong);
    assert.equal(sheet.right.length + sheet.wrong.length, LINKS.length);
    const texts = [...sheet.wrong.flatMap((x) => [x.name, x.fact, x.effect, x.advice]), ...sheet.asides.flatMap((x) => [x.name, x.advice]), sheet.reason.advice, sheet.good ?? 'good'];
    for (const text of texts) assert.ok(text.length > 3 && !/[{}]|undefined|NaN|null/.test(text), `${p.pupil} ${lang}: ${text}`);
  }
  assert.ok(sheetOf(pupils[0], 'en').good && !sheetOf(pupils[1], 'en').good);
  assert.deepEqual(sheetOf(pupils[7], 'en').asides.map((x) => x.code).sort(), ['NO_GOGGLES', 'SPILL']);
  // The homework is about the heaviest mistake, with the volume of this student.
  assert.deepEqual([1, 3, 5].map((i) => homeworkOf(pupils[i], 1).kind), ['tap', 'pipette', 'reading']);
  assert.ok(Math.abs(homeworkOf(pupils[1], 1).facts.extra_mL - 1) < 0.1);
  assert.equal(sheetOf({ ...pupils[0], prices: null }, 'en'), null);
});
