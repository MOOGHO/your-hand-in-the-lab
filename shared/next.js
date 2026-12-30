// The next lab trains the mistake that comes back the most.
// The AI may propose one; this generator always has an answer.

import { mixLab } from './lab.js';
import { random } from './bot.js';

// Which kind of lab trains which mistake.
const TRAINS = {
  titration: ['OVERSHOOT', 'STOPPED_EARLY', 'FAST_NEAR_END', 'NO_INDICATOR', 'INDICATOR_LATE', 'TOO_MUCH_INDICATOR', 'WRONG_INDICATOR', 'MISREAD', 'MISREAD_SCALE', 'WRONG_RESULT'],
  dilution: ['WRONG_VOLUME', 'PIPETTE_IN_BOTTLE', 'OVER_LINE', 'UNDER_LINE'],
  mix: ['SPILL', 'NOT_MEASURED', 'NO_GOGGLES'],
};

// These mistakes happen in several labs: they are trained in the lab where they were made.
const COMMON = ['NO_GOGGLES', 'NOT_MEASURED', 'WRONG_VOLUME', 'PIPETTE_IN_BOTTLE', 'SPILL'];

export const typeFor = (code, previous) => (COMMON.includes(code) && previous)
  || (Object.keys(TRAINS).find((type) => TRAINS[type].includes(code)) ?? 'titration');

// A mistake that makes the result false is trained before a clumsy gesture.
const FALSE_RESULT = ['NOT_MEASURED', 'WRONG_VOLUME', 'NO_INDICATOR', 'WRONG_INDICATOR', 'OVERSHOOT', 'STOPPED_EARLY', 'MISREAD', 'MISREAD_SCALE', 'WRONG_RESULT', 'OVER_LINE', 'UNDER_LINE'];

// history: [{ code }], the most recent last. Recent mistakes count more.
export function focusOf(history) {
  const score = {};
  history.forEach(({ code }, i) => {
    score[code] = (score[code] || 0) + (1 + i / history.length) * (FALSE_RESULT.includes(code) ? 2 : 1);
  });
  return Object.entries(score).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

export function generateLab(history, seed = 1, previous) {
  const rnd = random(seed);
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  const focus = focusOf(history) ?? 'OVERSHOOT';
  const type = typeFor(focus, previous);
  let lab;
  if (type === 'dilution') {
    const final_mL = pick([50, 100]);
    const mL = pick([5, 10, 15, 20]);
    const [product, stock_c] = pick([['CuSO4', 0.5], ['CuSO4', 0.2], ['KMnO4', 0.01]]);
    lab = { type, product, stock_c, target_c: Number(((stock_c * mL) / final_mL).toPrecision(3)), final_mL };
  } else if (type === 'mix') {
    lab = mixLab(pick(['copper-hydroxide', 'iron3-hydroxide', 'silver-chloride', 'calcium-carbonate', 'carbon-dioxide']), { a: pick([6, 8, 12, 15]), b: pick([6, 8, 12, 15]) });
  } else {
    const [analyte, titrant] = focus === 'WRONG_INDICATOR' ? pick([['CH3COOH', 'NaOH'], ['NH3', 'HCl']]) : pick([['HCl', 'NaOH'], ['CH3COOH', 'NaOH'], ['NaOH', 'HCl']]);
    const mL = pick([10, 15, 20]);
    const c = pick([0.05, 0.1]);
    const eq = pick([8, 12, 14, 16, 18]);
    lab = { type, analyte: { product: analyte, c: Number(((c * eq) / mL).toPrecision(3)), mL }, titrant: { product: titrant, c }, tolerance_mL: 0.2 };
  }
  return { ...lab, focus };
}
