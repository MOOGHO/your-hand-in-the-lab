// What makes a lab playable. Labs come from a teacher, from a scanned sheet or from the AI:
// the same checks apply to all of them.

import { INDICATORS, PRODUCTS, equivalenceVolume, indicatorFits } from './chem.js';
import { KNOWN } from './known.js';
import { checkReaction, writeEquation } from './reaction.js';

export const COLOURED = ['CuSO4', 'KMnO4'];

const between = (x, low, high) => typeof x === 'number' && Number.isFinite(x) && x >= low && x <= high;

export function isKnownReaction(lab) {
  return KNOWN.some((k) => writeEquation(k.reaction) === writeEquation(lab.reaction)
    && ((k.a.formula === lab.a.formula && k.b.formula === lab.b.formula) || (k.a.formula === lab.b.formula && k.b.formula === lab.a.formula)));
}

// CO3^2- first takes one H+ and gives HCO3^-: the gas needs a second one. Then the water keeps up to 0.034 mol/L of CO2.
function dissolvedCO2({ a, b, reaction }) {
  const mmol = (formula) => [a, b].reduce((sum, s) => sum + s.c * s.mL * (s.ions.find((i) => i.formula === formula)?.coef ?? 0), 0);
  const isBase = ({ formula }) => ['CO3^2-', 'HCO3^-'].includes(formula);
  const base = reaction.reactants.find(isBase)?.formula;
  const acid = mmol(reaction.reactants.find((r) => !isBase(r))?.formula);
  return Math.min(mmol(base), acid - (base === 'CO3^2-' ? mmol(base) : 0)) / (a.mL + b.mL);
}

// Returns the list of problems, empty when the lab can be played.
export function checkLab(lab) {
  const problems = [];
  const need = (ok, text) => ok || problems.push(text);
  if (!lab || typeof lab !== 'object') return ['no lab'];

  if (lab.type === 'titration') {
    const { analyte, titrant } = lab;
    const a = PRODUCTS[analyte?.product];
    const t = PRODUCTS[titrant?.product];
    if (!a || !t) return ['unknown product'];
    need(a.role !== t.role, 'an acid must meet a base');
    need(!(a.family && t.family), 'weak with weak: no indicator shows the end');
    need(between(analyte.c, 0.005, 1), 'analyte concentration outside 0.005 to 1 mol/L');
    need(between(titrant.c, 0.005, 1), 'titrant concentration outside 0.005 to 1 mol/L');
    need(between(analyte.mL, 5, 25), 'analyte volume outside 5 to 25 mL');
    need(between(lab.tolerance_mL, 0.05, 1), 'tolerance outside 0.05 to 1 mL');
    if (problems.length) return problems;
    const setup = { analyte: analyte.product, analyteC: analyte.c, analyteV: analyte.mL, titrant: titrant.product, titrantC: titrant.c };
    const eq = equivalenceVolume(setup);
    need(between(eq, 5, 22), `the end point needs ${eq.toFixed(1)} mL, outside 5 to 22 mL of the burette`);
    need(Object.keys(INDICATORS).some((i) => indicatorFits(i, setup)), 'no indicator shows the end point');
  } else if (lab.type === 'dilution') {
    need(COLOURED.includes(lab.product), 'only coloured, safe solutions are diluted here');
    need(between(lab.stock_c, 1e-4, 1), 'stock concentration outside 0.0001 to 1 mol/L');
    need(between(lab.target_c, 1e-6, lab.stock_c * 0.9), 'the target must be more dilute than the stock');
    need([50, 100, 200, 250].includes(lab.final_mL), 'the flask must be 50, 100, 200 or 250 mL');
    const taken = (lab.target_c * lab.final_mL) / lab.stock_c;
    need(between(taken, 2, 25), `the pipette must take ${taken.toFixed(1)} mL, outside 2 to 25 mL`);
  } else if (lab.type === 'mix') {
    for (const side of [lab.a, lab.b]) {
      if (!side?.formula || !Array.isArray(side.ions)) return ['a solution is incomplete'];
      need(between(side.c, 0.005, 1), `concentration of ${side.formula} outside 0.005 to 1 mol/L`);
      need(between(side.mL, 3, 22), `volume of ${side.formula} outside 3 to 22 mL`);
      // CH3COOH and NH3 stay whole in water.
      const whole = side.ions.length === 1 && side.ions[0].formula === side.formula;
      const parts = whole ? [] : checkReaction({ reactants: [{ formula: side.formula, coef: 1 }], products: side.ions });
      need(!parts.length, `${side.formula} does not give these ions (${parts.join(', ')})`);
    }
    if (!lab.reaction) return [...problems, 'no reaction'];
    const wrong = checkReaction(lab.reaction);
    need(!wrong.length, `the equation is not balanced (${wrong.join(', ')})`);
    const present = new Set([...lab.a.ions, ...lab.b.ions].map((i) => i.formula));
    for (const { formula } of lab.reaction.reactants ?? []) need(present.has(formula), `${formula} is in neither solution`);
    need(['precipitate', 'gas', 'colour'].includes(lab.effect?.kind), 'unknown effect');
    need(!lab.reaction.products?.some((p) => p.formula === 'CO2') || dissolvedCO2(lab) > 0.04, 'no bubble: more acid is needed, or less water');
  } else problems.push('unknown type of lab');
  return problems;
}

// True when a teacher must read the lab before a student plays it.
export const needsTeacher = (lab) => Boolean(lab.scanned) || (lab.type === 'mix' && !isKnownReaction(lab));

export function mixLab(id, { cA, cB, a = 10, b = 10 } = {}) {
  const k = KNOWN.find((r) => r.id === id);
  if (!k) return null;
  cA ??= k.c[0];
  cB ??= k.c[1];
  return { type: 'mix', known: id, a: { ...k.a, c: cA, mL: a }, b: { ...k.b, c: cB, mL: b }, reaction: k.reaction, effect: k.effect };
}
