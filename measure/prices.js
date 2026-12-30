// Is each gesture charged with its own error, and nothing else?
// Robot students with a trembling hand make known mistakes, alone or two at a time, on flasks of a class.
// Limit: the robot was written by the authors of the rules. No camera here: camera.js plays through the camera.

import { play } from '../shared/bot.js';
import { classReport, flaskOf, pricesOf } from '../shared/class.js';
import { LABS } from '../shared/labs.js';
import { rate, save } from './score.js';

const PLANS = [
  [{}, []],
  [{ wrongVolume_mL: -1 }, ['pipette']], [{ wrongVolume_mL: 1.2 }, ['pipette']],
  [{ wrongVolume_mL: -1, said: true }, []],
  [{ extra_mL: 1 }, ['tap']], [{ missing_mL: 1 }, ['tap']],
  [{ misread_mL: 1 }, ['reading']], [{ misread_mL: -1 }, ['reading']],
  [{ sums: 2 }, ['sums']],
  [{ noIndicator: true, extra_mL: 1.5 }, ['indicator']],
  [{ wrongVolume_mL: -1, extra_mL: 0.9 }, ['pipette', 'tap']], [{ extra_mL: 1, misread_mL: -1 }, ['reading', 'tap']], [{ wrongVolume_mL: 1, misread_mL: -1 }, ['pipette', 'reading']],
];
const rows = [];
for (const { id, lab } of LABS.filter((l) => l.lab.type === 'titration')) {
  for (let pupil = 1; pupil <= 12; pupil++) {
    const own = flaskOf(lab, 'ABCDEF', pupil, 1);
    for (const [{ sums = 1, said: honest, ...plan }, expected] of PLANS) {
      const { result, bench } = play(own, { seed: pupil * 97, reaction: 0.15 + 0.02 * pupil, tremor: (pupil - 1) / 11, plan });
      const said = honest ? Math.round(result.taken_mL * 5) / 5 : own.analyte.mL;
      const reading = Math.round((bench.added() + (plan.misread_mL ?? 0)) * 20) / 20;
      const prices = pricesOf(own, { taken: result.taken_mL, said, added: result.added_mL, reading, turn: result.turn_mL, late: result.late_mL, found: Number(((own.titrant.c * reading) / said).toPrecision(3)) * sums });
      rows.push({ id, pupil, plan: JSON.stringify({ ...plan, ...(sums > 1 && { sums }), ...(honest && { said }) }), expected: expected.join(' '), got: [...prices.wrong].sort().join(' '), unsure: prices.unsure, total: prices.total });
    }
  }
}
const missed = rows.filter((r) => r.got !== r.expected);
const count = (list) => rate(list.filter((r) => r.got === r.expected).length, list.length);
const careful = rows.filter((r) => !r.expected);
const two = rows.filter((r) => r.expected.includes(' '));

// How long a class of 40 waits for its report.
const lab = LABS[0].lab;
const forty = Array.from({ length: 40 }, (_, i) => ({ pupil: i + 1, taken: 20, said: 20, added: 17, reading: 17, turn: 16, late: 0, found: 0.085, mistakes: [], side: 'low' }));
const start = performance.now();
for (let i = 0; i < 100; i++) classReport(lab, 'ABCDEF', forty);

const summary = {
  titrations: rows.length, rightGestures: count(rows), carefulStudentsNotAccused: count(careful), twoMistakesAtOnce: count(two),
  twoMistakesUnderARightResult: rows.filter((r) => r.expected.includes(' ') && Math.abs(r.total) <= 0.02).length,
  notMeasured: rows.filter((r) => r.unsure).length, reportOf40StudentsMs: Number(((performance.now() - start) / 100).toFixed(1)),
};
console.log(summary);
if (missed.length) console.table(missed.slice(0, 12));
save('prices', { limit: 'robot students, no camera', summary, missed });
