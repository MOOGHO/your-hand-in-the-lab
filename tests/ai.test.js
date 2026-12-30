import assert from 'node:assert/strict';
import test from 'node:test';
import { parseJson } from '../server/ai.js';
import { concentrationOf, draftFrom, productOf, volumeOf } from '../server/sheet.js';

test('units of the sheets', () => {
  for (const [raw, product, value] of [['0,10 mol/L', 'HCl', 0.1], ['8,0 × 10⁻² mol·L⁻¹', 'HCl', 0.08], ['1,0.10-2 mol.L-1', 'KMnO4', 0.01], ['100 mmol/L', 'CuSO4', 0.1], ['4,0 g/L', 'NaOH', 0.1], ['٠,١٠ mol/L', 'HCl', 0.1], ['0.05 M', 'H2SO4', 0.05], ['environ 0,10 mol/L', 'HCl', 0.1]]) {
    assert.equal(concentrationOf(raw, product), value, raw);
  }
  for (const raw of ['0,10', '10 %', 'inconnue', null]) assert.equal(concentrationOf(raw, 'HCl'), null, String(raw));
  assert.deepEqual(['20,0 mL', '15.0 cm³', '0,25 L', '10 cL', '20'].map(volumeOf), [20, 15, 250, 100, null]);
  assert.deepEqual(['chlorure de fer(III)', "solution d'acide chlorhydrique", 'hydroxyde de sodium', 'eau'].map(productOf), ['FeCl3', 'HCl', 'NaOH', null]);
});

test('a value that is not printed stays empty', () => {
  const { lab, missing } = draftFrom({ kind: 'titration', analyte_name: 'soude', analyte_concentration: null, analyte_volume: '10,0 mL', titrant_name: 'acide chlorhydrique', titrant_concentration: '0,10 mol/L' });
  assert.equal(lab.analyte.c, null);
  assert.deepEqual(missing, ['analyte_concentration']);
  for (const kind of ['other', 'dilution', 'mix']) assert.equal(draftFrom({ kind }).lab, null);
});

test('text around the JSON of the AI', () => {
  assert.deepEqual(parseJson('Here: ```json\n{"a":1}\n```'), { a: 1 });
  assert.throws(() => parseJson('no'));
});
