// What makes a lab playable. The form of a teacher and the photo of a sheet pass the same checks.

import { INDICATORS, PRODUCTS, equivalenceVolume, indicatorFits } from './chem.js';

export const COLOURED = ['CuSO4', 'KMnO4'];

const between = (x, low, high) => typeof x === 'number' && Number.isFinite(x) && x >= low && x <= high;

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
  } else problems.push('unknown type of lab');
  return problems;
}
