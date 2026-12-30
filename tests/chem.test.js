import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { equivalenceVolume, indicatorColour, indicatorFits, pH, titrationPH } from '../shared/chem.js';
import { checkReaction, parseFormula, react } from '../shared/reaction.js';

const near = (a, b, d) => assert.ok(Math.abs(a - b) <= d, `${a} should be ${b} +/- ${d}`);
const setup = (analyte, titrant) => ({ analyte, analyteC: 0.1, analyteV: 20, titrant, titrantC: 0.1 });

test('one drop at the end of a strong titration', () => {
  near(titrationPH(setup('HCl', 'NaOH'), 19.95), 3.9, 0.01);
  near(titrationPH(setup('HCl', 'NaOH'), 20), 7, 1e-6);
  near(titrationPH(setup('HCl', 'NaOH'), 20.05), 10.1, 0.01);
});

test('half-equivalence of ethanoic acid gives its pKa', () => near(titrationPH(setup('CH3COOH', 'NaOH'), 10), 4.76, 0.01));

test('pure water, empty glass', () => {
  near(pH({}, 50), 7, 1e-9);
  assert.ok(Number.isNaN(pH({ HCl: 1 }, 0)));
});

test('diprotic acids need twice the base', () => {
  assert.equal(equivalenceVolume(setup('H2SO4', 'NaOH')), 40);
  assert.equal(equivalenceVolume(setup('H2C2O4', 'NaOH')), 40);
  assert.ok(Number.isNaN(equivalenceVolume(setup('HCl', 'CH3COOH'))));
});

test('the indicator must match the titration', () => {
  assert.ok(indicatorFits('bromothymolBlue', setup('HCl', 'NaOH')));
  assert.ok(indicatorFits('phenolphthalein', setup('CH3COOH', 'NaOH')));
  assert.ok(!indicatorFits('methylOrange', setup('CH3COOH', 'NaOH')));
  assert.ok(indicatorFits('methylOrange', setup('NH3', 'HCl')));
  assert.ok(!indicatorFits('phenolphthalein', setup('NH3', 'HCl')));
  for (const i of ['methylOrange', 'bromothymolBlue', 'phenolphthalein']) assert.ok(!indicatorFits(i, setup('CH3COOH', 'NH3')));
});

test('indicator colours', () => {
  assert.equal(indicatorColour('phenolphthalein', 7)[3], 0);
  assert.deepEqual(indicatorColour('bromothymolBlue', 3).slice(0, 3), [242, 210, 27]);
  assert.deepEqual(indicatorColour('bromothymolBlue', 12).slice(0, 3), [31, 95, 191]);
});

test('our pH agrees with the independent table', () => {
  const { cases } = JSON.parse(readFileSync(new URL('./reference-ph.json', import.meta.url)));
  const acids = { null: 'HCl', 4.76: 'CH3COOH' };
  const bases = { null: 'NaOH', 9.25: 'NH3' };
  assert.ok(cases.length >= 30);
  let worst = 0;
  for (const c of cases) {
    const contents = {};
    let volume = 0;
    for (const [side, table, key] of [['acid', acids, 'pKa'], ['base', bases, 'pKaConj']]) {
      const s = c[side];
      if (!s) continue;
      volume += s.V;
      if (s.C > 0 && s.V > 0) contents[table[String(s[key] ?? null)]] = s.C * s.V;
    }
    const gap = Math.abs(pH(contents, volume) - c.pH);
    worst = Math.max(worst, gap);
    assert.ok(gap <= 0.01, `${c.name}: ${pH(contents, volume)} instead of ${c.pH}`);
  }
  console.log(`${cases.length} cases, largest gap ${worst.toExponential(1)} pH unit`);
});

test('formulas and charges', () => {
  assert.deepEqual(parseFormula('[Cu(NH3)4]^2+'), { atoms: { Cu: 1, N: 4, H: 12 }, charge: 2 });
  assert.deepEqual(parseFormula('SO₄²⁻'), { atoms: { S: 1, O: 4 }, charge: -2 });
  assert.deepEqual(parseFormula('OH-'), { atoms: { O: 1, H: 1 }, charge: -1 });
  assert.deepEqual(parseFormula('Cu2+'), { atoms: { Cu: 1 }, charge: 2 });
  assert.deepEqual(parseFormula('CuSO4'), { atoms: { Cu: 1, S: 1, O: 4 }, charge: 0 });
  for (const bad of ['SO42-', 'Xx2', 'h2o', '', '(OH', '2H']) assert.throws(() => parseFormula(bad), undefined, bad);
});

const f = (formula, coef = 1) => ({ formula, coef });
test('a reaction that loses an atom or a charge is refused', () => {
  assert.deepEqual(checkReaction({ reactants: [f('Cu^2+'), f('OH-', 2)], products: [f('Cu(OH)2')] }), []);
  assert.deepEqual(checkReaction({ reactants: [f('Cu^2+'), f('OH-')], products: [f('Cu(OH)2')] }).length, 3);
  assert.deepEqual(checkReaction({ reactants: [f('Ag+'), f('Cl-')], products: [f('AgCl')] }), []);
  assert.equal(checkReaction({ reactants: [f('Fe^3+')], products: [f('Fe^2+')] }).length, 1);
  assert.deepEqual(checkReaction({ reactants: [f('H2O')], products: [f('H2O')] }), ['nothing changes']);
});

test('the limiting reactant stops the reaction and mass is conserved', () => {
  const amounts = { 'Cu^2+': 1, 'OH-': 1 };
  near(react(amounts, { reactants: [f('Cu^2+'), f('OH-', 2)], products: [f('Cu(OH)2')] }), 0.5, 1e-12);
  assert.deepEqual(amounts, { 'Cu^2+': 0.5, 'OH-': 0, 'Cu(OH)2': 0.5 });
});
