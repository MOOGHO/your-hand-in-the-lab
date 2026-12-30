// Exercises on paper, for what a class did not understand.
// Each known false idea is also calculated. An exercise is kept only if every false idea gives another answer:
// then a wrong answer tells the teacher which idea is behind it.

import { random } from './bot.js';
import { INDICATORS, PRODUCTS, bestIndicator, equivalenceVolume, titrationPH } from './chem.js';

const near = (x, n = 3) => Number(x.toPrecision(n));
const pick = (rnd, list) => list[Math.floor(rnd() * list.length)];
const middle = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];

// An acid or a base in the flask, the other in the burette, one proton for one proton.
function flask(rnd) {
  const [analyte, titrant] = pick(rnd, [['HCl', 'NaOH'], ['CH3COOH', 'NaOH'], ['HNO3', 'KOH'], ['NH3', 'HCl']]);
  const mL = pick(rnd, [10, 15, 20, 25]);
  const titrantC = pick(rnd, [0.05, 0.08, 0.1, 0.12]);
  const asked = pick(rnd, [8, 9, 11, 12, 13, 14, 16, 17, 18]);
  return { analyte, titrant, mL, titrantC, asked, c: near((titrantC * asked) / mL) };
}

// "seen" are volumes in mL that the students of the class really took or poured.
const KINDS = {
  sums(rnd) {
    const { analyte, titrant, mL, titrantC, asked } = flask(rnd);
    return {
      facts: { analyte, titrant, taken_mL: mL, titrant_c: titrantC, poured_mL: asked }, unit: 'mol/L',
      right: (titrantC * asked) / mL,
      ideas: { equalVolumes: titrantC, upsideDown: (titrantC * mL) / asked, amount: (titrantC * asked) / 1000 },
    };
  },
  tap(rnd, seen) {
    const { analyte, titrant, asked, c } = flask(rnd);
    const extra = seen.length ? Math.min(3, Math.max(0.6, near(middle(seen), 2))) : pick(rnd, [0.8, 1.2, 1.6]);
    return {
      facts: { analyte, titrant, true_c: c, needed_mL: asked, extra_mL: extra }, unit: 'mol/L',
      right: (c * (asked + extra)) / asked,
      ideas: { otherSide: (c * asked) / (asked + extra), noEffect: c },
    };
  },
  pipette(rnd, seen) {
    const { analyte, titrant, mL, c } = flask(rnd);
    const missing = seen.length ? Math.min(4, Math.max(0.8, near(middle(seen), 2))) : pick(rnd, [1, 1.5, 2]);
    return {
      facts: { analyte, titrant, true_c: c, asked_mL: mL, taken_mL: near(mL - missing) }, unit: 'mol/L',
      right: (c * (mL - missing)) / mL,
      ideas: { otherSide: (c * mL) / (mL - missing), noEffect: c },
    };
  },
  reading(rnd) {
    const poured = 6 + Math.floor(rnd() * 12) + pick(rnd, [0.2, 0.3, 0.4, 0.6, 0.7, 0.8]);
    return {
      facts: { poured_mL: near(poured) }, unit: 'mL', drawing: 'burette',
      right: poured,
      // Counted from the number under the liquid, or what is left in the burette.
      ideas: { fromBelow: Math.ceil(poured) + (poured % 1), whatIsLeft: 25 - poured },
    };
  },
  indicator(rnd) {
    const f = flask(rnd);
    const setup = { analyte: f.analyte, analyteC: f.c, analyteV: f.mL, titrant: f.titrant, titrantC: f.titrantC };
    return {
      facts: { analyte: f.analyte, titrant: f.titrant, end_pH: Number(titrationPH(setup, equivalenceVolume(setup)).toFixed(1)) }, choices: Object.keys(INDICATORS),
      right: bestIndicator(setup),
      ideas: { always7: 'bromothymolBlue', sameSide: f.analyte && PRODUCTS[f.analyte].role === 'acid' ? 'methylOrange' : 'phenolphthalein' },
    };
  },
};
export const KINDS_OF_EXERCISE = Object.keys(KINDS);

// Two answers that a teacher can tell apart on a sheet of paper.
const differ = (a, b) => (typeof a === 'string' ? a !== b : Math.abs(a - b) > 0.04 * Math.max(Math.abs(a), Math.abs(b)));

// Why an exercise is refused, or null.
export function hides({ right, ideas }) {
  const answers = [['right', right], ...Object.entries(ideas)];
  for (const [i, [name, answer]] of answers.entries()) {
    const same = answers.slice(i + 1).find(([, other]) => !differ(answer, other));
    if (same) return `${name} = ${same[0]}`;
  }
  return null;
}

export function exercise(kind, seed, seen = []) {
  const rnd = random(seed);
  for (let refused = 0; refused < 500; refused++) {
    const made = KINDS[kind](rnd, seen);
    const show = (v) => (typeof v === 'number' ? near(v) : v);
    // Compared as they are printed.
    Object.assign(made, { right: show(made.right), ideas: Object.fromEntries(Object.entries(made.ideas).map(([k, v]) => [k, show(v)])) });
    if (!hides(made)) return { kind, ...made, refused };
  }
  throw new Error(`no exercise shows the false ideas: ${kind}`);
}

// The sheet of a class: its two weakest gestures, with the volumes that the class really made.
export function sheetFor(report, seed) {
  const kinds = report.links.map((l) => l.link).slice(0, 2);
  const gaps = {
    tap: (p) => Math.abs(p.added - p.prices.signal),
    pipette: (p) => Math.abs(p.taken - p.said),
  };
  return (kinds.length ? kinds : ['tap', 'sums']).map((kind, i) => exercise(kind, seed + i, gaps[kind] ? report.pupils.filter((p) => p.prices?.wrong.includes(kind)).map(gaps[kind]) : []));
}
