import assert from 'node:assert/strict';
import { test } from 'node:test';
import { classReport, flaskOf } from '../shared/class.js';
import { KINDS_OF_EXERCISE, exercise, hides, sheetFor } from '../shared/exercises.js';

test('no exercise lets a false idea find the right answer', () => {
  for (const kind of KINDS_OF_EXERCISE) for (let seed = 1; seed <= 300; seed++) {
    const e = exercise(kind, seed);
    assert.equal(hides(e), null, `${kind} ${seed} ${JSON.stringify(e)}`);
  }
});

test('an exercise that rewards a false idea is refused', () => {
  // 20 mL of acid and 20 mL of base: "the volumes are always equal" would be right.
  assert.equal(hides({ right: 0.1, ideas: { equalVolumes: 0.1, upsideDown: 0.1 } }), 'right = equalVolumes');
  assert.equal(hides({ right: 0.08, ideas: { a: 0.1, b: 0.101 } }), 'a = b');
});

test('the sheet of a class uses its weakest gestures and its own volumes', () => {
  const lab = { type: 'titration', analyte: { product: 'HCl', c: 0.08, mL: 20 }, titrant: { product: 'NaOH', c: 0.1 }, tolerance_mL: 0.2 };
  const late = (pupil, extra, misread = 0) => {
    const turn = flaskOf(lab, 'ABCDEF', pupil, 1).analyte.c * 200;
    const reading = turn + extra + misread;
    return { pupil, taken: 20, said: 20, turn, late: 0, added: turn + extra, reading, found: (0.1 * reading) / 20, mistakes: [] };
  };
  const report = classReport(lab, 'ABCDEF', [late(1, 1), late(2, 1.4), late(3, 1.4), late(4, 0, 1)]);
  const sheet = sheetFor(report, 7);
  assert.deepEqual(sheet.map((e) => e.kind), ['tap', 'reading']);
  assert.equal(sheet[0].facts.extra_mL, 1.4);
});
