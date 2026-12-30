import assert from 'node:assert/strict';
import test from 'node:test';
import { labFromReaction, refuseReason } from '../server/coach.js';
import { parseJson } from '../server/ai.js';
import { concentrationOf, draftFrom, productOf, volumeOf } from '../server/sheet.js';
import { KNOWN } from '../shared/known.js';
import { needsTeacher } from '../shared/lab.js';
import { balance, dissociate, writeEquation } from '../shared/reaction.js';

test('the table of ions agrees with every bottle of the school list', () => {
  for (const k of KNOWN) for (const side of [k.a, k.b]) assert.deepEqual(dissociate(side.formula), side.ions, side.formula);
  assert.deepEqual(dissociate('Fe2(SO4)3'), [{ formula: 'Fe^3+', coef: 2 }, { formula: 'SO4^2-', coef: 3 }]);
  assert.deepEqual(dissociate('(NH4)2SO4'), [{ formula: 'NH4^+', coef: 2 }, { formula: 'SO4^2-', coef: 1 }]);
  for (const bad of ['NaCl2', 'C6H12O6', 'Fe3O4']) assert.equal(dissociate(bad), null, bad);
});

const answer = (over = {}) => ({
  a: 'CuSO4', b: 'NaOH', happens: true, effect: 'precipitate', colour: '#4696d6',
  reactants: [{ formula: 'Cu2+', coef: 1 }, { formula: 'OH-', coef: 2 }], products: [{ formula: 'Cu(OH)2', coef: 1 }], ...over,
});

test('a school reaction is accepted without a teacher, another one needs the teacher', () => {
  const known = labFromReaction(answer(), ['copper sulfate', 'soude']);
  assert.equal(known.known, true);
  const other = labFromReaction(answer({ a: 'MgCl2', reactants: [{ formula: 'Mg^2+', coef: 1 }, { formula: 'OH^-', coef: 2 }], products: [{ formula: 'Mg(OH)2', coef: 1 }] }), ['magnesium chloride', 'sodium hydroxide']);
  assert.deepEqual([other.known, needsTeacher(other.lab)], [false, true]);
});

test('false reactions of the AI are refused', () => {
  const refused = (over, names) => assert.equal(labFromReaction(answer(over), names).lab, null);
  refused({ products: [{ formula: 'CuOH', coef: 1 }] });
  refused({ reactants: [{ formula: 'Zn^2+', coef: 1 }, { formula: 'OH^-', coef: 2 }], products: [{ formula: 'Zn(OH)2', coef: 1 }] });
  refused({ happens: false });
  refused({ a: 'Unobtainium' }, ['x', 'y']);
  refused({ products: [{ formula: '<img src=x>', coef: 1 }] });
});

test('the sentence of the AI is refused when it has a number, a link or the opposite advice', () => {
  assert.equal(refuseReason('Past the end point, the base left in the flask makes the pH jump.', 'OVERSHOOT', 'en'), null);
  assert.ok(refuseReason('You poured 3 mL more than the end point of this lab.', 'OVERSHOOT', 'en'));
  assert.ok(refuseReason('Verse encore un peu pour bien voir la couleur changer.', 'OVERSHOOT', 'fr'));
  assert.ok(refuseReason('See https://example.org to understand this better.', 'SPILL', 'en'));
  assert.ok(refuseReason('Voici une phrase en français pour cet élève.', 'SPILL', 'ar'));
  assert.ok(refuseReason('Copper sulfate is toxic, so you must contain the spill.', 'SPILL', 'fr'));
  assert.equal(refuseReason('Le bas du ménisque donne le vrai volume versé dans la fiole.', 'MISREAD', 'fr'), null);
  // A short sentence without any small word is not a foreign sentence.
  assert.equal(refuseReason('Excess indicator changes titration results.', 'TOO_MUCH_INDICATOR', 'en'), null);
  assert.ok(refuseReason('Le liquide est dangereux pour la peau.', 'SPILL', 'en'));
  assert.ok(refuseReason('Il faut deux gouttes de plus dans la fiole.', 'NO_INDICATOR', 'fr'));
});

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
  assert.equal(draftFrom({ kind: 'other' }).lab, null);
});

test('text around the JSON of the AI', () => {
  assert.deepEqual(parseJson('Here: ```json\n{"a":1}\n```'), { a: 1 });
  assert.throws(() => parseJson('no'));
});

test('the code finds the coefficients', () => {
  const species = (s) => s.split(' ').map((formula) => ({ formula, coef: 1 }));
  const solve = (left, right) => {
    const found = balance({ reactants: species(left), products: species(right) });
    return found && writeEquation(found);
  };
  assert.equal(solve('H^+ CO3^2-', 'CO2 H2O'), '2 H^+ + CO3^2- = CO2 + H2O');
  assert.equal(solve('MnO4^- Fe^2+ H^+', 'Mn^2+ Fe^3+ H2O'), 'MnO4^- + 5 Fe^2+ + 8 H^+ = Mn^2+ + 5 Fe^3+ + 4 H2O');
  assert.equal(solve('Ca^2+ PO4^3-', 'Ca3(PO4)2'), '3 Ca^2+ + 2 PO4^3- = Ca3(PO4)2');
  assert.equal(solve('Cu^2+ OH^-', 'CuOH'), null);
  assert.equal(solve('Na^+', 'K^+'), null);
});

test('a reaction of the school list keeps the equation and the colour of the book', () => {
  const r = labFromReaction({ a: 'FeCl3', b: 'KSCN', happens: true, effect: 'precipitate', colour: '#00ff00', reactants: [{ formula: 'Fe^3+', coef: 1 }, { formula: 'SCN^-', coef: 1 }], products: [{ formula: '[Fe(SCN)]^2+', coef: 1 }] });
  assert.deepEqual([r.known, r.lab.effect.kind, r.lab.effect.rgb], [true, 'colour', [150, 14, 20]]);
});

test('a molecule that stays whole in water can react', () => {
  const r = labFromReaction({ a: 'CH3COOH', b: 'NaHCO3', happens: true, effect: 'gas', colour: '#000000', reactants: [{ formula: 'CH3COOH', coef: 1 }, { formula: 'HCO3^-', coef: 1 }], products: [{ formula: 'CO2', coef: 1 }, { formula: 'H2O', coef: 1 }, { formula: 'CH3COO^-', coef: 1 }] });
  assert.deepEqual(r.problems, []);
});
