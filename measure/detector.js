// Does the bench see the right mistake, and only that one?
// Robot students with a trembling hand and slow eyes play the ten first labs.
// Limit: the robot was written by the authors of the rules. This checks the application, not real students.

import { play } from '../shared/bot.js';
import { firstLabs } from '../server/store.js';
import { rate, save } from './score.js';

const SEEDS = 6;
const PLANS = {
  titration: {
    NO_GOGGLES: { noGoggles: true }, PIPETTE_IN_BOTTLE: { fromBottle: true }, NOT_MEASURED: { direct: true }, WRONG_VOLUME: { wrongVolume_mL: -2 },
    NO_INDICATOR: { noIndicator: true }, WRONG_INDICATOR: { wrongIndicator: true }, INDICATOR_LATE: { lateIndicator: true }, TOO_MUCH_INDICATOR: { drops: 12 },
    OVERSHOOT: { extra_mL: 1.2 }, STOPPED_EARLY: { missing_mL: 1.5 }, MISREAD: { misread_mL: 0.15 }, MISREAD_SCALE: { misread_mL: 1 }, WRONG_RESULT: { found: 0.01 }, SPILL: { spill_mL: 4 },
  },
  dilution: { NO_GOGGLES: { noGoggles: true }, PIPETTE_IN_BOTTLE: { fromBottle: true }, NOT_MEASURED: { direct: true }, WRONG_VOLUME: { wrongVolume_mL: 2 }, OVER_LINE: { extra_mL: 3 }, UNDER_LINE: { missing_mL: 4 } },
  mix: { NO_GOGGLES: { noGoggles: true }, NOT_MEASURED: { direct: true }, WRONG_VOLUME: { wrongVolume_mL: 3 }, SPILL: { spill_mL: 4 } },
};

const labs = firstLabs();
const seen = {};
const careful = {};
const missed = [];
let extra = 0;
let total = 0;
for (const { id, lab } of labs) {
  for (let seed = 1; seed <= SEEDS; seed++) {
    // Reaction 0.15 to 0.4 s, tremor 0 to 1.
    const student = { seed: seed * 97, reaction: 0.15 + 0.05 * (seed - 1), tremor: (seed - 1) / (SEEDS - 1) };
    const clean = play(lab, student);
    const key = `tremor ${student.tremor.toFixed(1)}, reaction ${student.reaction.toFixed(2)} s`;
    careful[key] ??= { plays: 0, withoutMistake: 0, codes: {} };
    careful[key].plays++;
    if (clean.done && !clean.mistakes.length) careful[key].withoutMistake++;
    for (const m of clean.mistakes) careful[key].codes[m.code] = (careful[key].codes[m.code] ?? 0) + 1;
    for (const [code, plan] of Object.entries(PLANS[lab.type])) {
      if (code === 'WRONG_INDICATOR' && id.includes('hcl')) continue; // every indicator fits a strong acid and a strong base
      const { mistakes } = play(lab, { ...student, plan });
      seen[code] ??= { made: 0, seen: 0 };
      seen[code].made++;
      total++;
      if (mistakes.some((m) => m.code === code)) seen[code].seen++;
      else missed.push({ id, code, seed, got: mistakes.map((m) => m.code) });
      if (mistakes.length > 1) extra++;
    }
  }
}
// Where does it break? Much stronger trembling than a normal hand (1.0 is 0.6 cm and 1.5 degrees).
const breaking = {};
for (const tremor of [2, 3, 4, 6]) {
  let good = 0;
  let plays = 0;
  const codes = {};
  for (const { lab } of labs) {
    for (let seed = 1; seed <= 3; seed++) {
      const r = play(lab, { seed: seed * 31, reaction: 0.3, tremor });
      plays++;
      if (r.done && !r.mistakes.length) good++;
      for (const m of r.mistakes) codes[m.code] = (codes[m.code] ?? 0) + 1;
    }
  }
  breaking[`tremor ${tremor}`] = `${good}/${plays} without mistake ${JSON.stringify(codes)}`;
}

const made = Object.values(seen).reduce((s, x) => s + x.made, 0);
const found = Object.values(seen).reduce((s, x) => s + x.seen, 0);
const summary = {
  mistakesMadeOnPurpose: made,
  found: rate(found, made),
  carefulPlays: Object.fromEntries(Object.entries(careful).map(([k, v]) => [k, `${v.withoutMistake}/${v.plays} without mistake ${JSON.stringify(v.codes)}`])),
  strongTrembling: breaking,
  playsWithASecondMistake: `${extra}/${total}`,
};
console.log(summary);
console.table(seen);
if (missed.length) console.log('missed', missed.slice(0, 8));
save('detector', { summary, seen, missed });
