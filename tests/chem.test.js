import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { colourChange, equivalenceVolume, indicatorColour, indicatorFits, pH, titrationPH } from '../shared/chem.js';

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

test('the colour changes where the eye sees it, before or after the end point', () => {
  // Right indicator: less than one drop away from the end point.
  near(colourChange('bromothymolBlue', setup('HCl', 'NaOH')), 20, 0.05);
  near(colourChange('phenolphthalein', setup('CH3COOH', 'NaOH')), 20, 0.05);
  near(colourChange('methylOrange', setup('NH3', 'HCl')), 20, 0.1);
  // Wrong indicator: methyl orange changes long before the end point of ethanoic acid.
  assert.ok(colourChange('methylOrange', setup('CH3COOH', 'NaOH')) < 10);
});
