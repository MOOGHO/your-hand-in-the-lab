// The engine against an independent table: tests/reference-ph.json was computed in Python, by bisection,
// from the constants only, by someone who had not read the engine.

import { readFileSync } from 'node:fs';
import { pH } from '../shared/chem.js';
import { save } from './score.js';

const { cases } = JSON.parse(readFileSync(new URL('../tests/reference-ph.json', import.meta.url), 'utf8'));
const NAMES = { acid: { null: 'HCl', 4.76: 'CH3COOH' }, base: { null: 'NaOH', 9.25: 'NH3' } };
let largest = 0;
for (const c of cases) {
  const contents = {};
  for (const [side, key] of [['acid', 'pKa'], ['base', 'pKaConj']]) {
    if (c[side]?.C > 0 && c[side].V > 0) contents[NAMES[side][String(c[side][key] ?? null)]] = c[side].C * c[side].V;
  }
  largest = Math.max(largest, Math.abs(pH(contents, (c.acid?.V ?? 0) + (c.base?.V ?? 0)) - c.pH));
}
console.log(`${cases.length} cases, largest gap ${largest.toExponential(1)}`);
save('ph', { cases: cases.length, largestGap: largest.toExponential(1) });
