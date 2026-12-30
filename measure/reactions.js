// Can the AI bring the knowledge: which reaction happens between two solutions?
// The key comes from school chemistry. Then we count what the code catches and what it misses.

import { askReaction, labFromReaction } from '../server/coach.js';
import { composition, writeEquation } from '../shared/reaction.js';
import { quantile, rate, save } from './score.js';

// [A, B, solid or gas or new ion that must appear (null: nothing visible), effect]
const KEY = [
  ['copper(II) sulfate', 'sodium hydroxide', 'Cu(OH)2', 'precipitate'], ['iron(III) chloride', 'sodium hydroxide', 'Fe(OH)3', 'precipitate'],
  ['iron(II) sulfate', 'sodium hydroxide', 'Fe(OH)2', 'precipitate'], ['silver nitrate', 'sodium chloride', 'AgCl', 'precipitate'],
  ['silver nitrate', 'potassium iodide', 'AgI', 'precipitate'], ['lead(II) nitrate', 'potassium iodide', 'PbI2', 'precipitate'],
  ['barium chloride', 'sodium sulfate', 'BaSO4', 'precipitate'], ['calcium chloride', 'sodium carbonate', 'CaCO3', 'precipitate'],
  ['hydrochloric acid', 'sodium carbonate', 'CO2', 'gas'], ['iron(III) chloride', 'potassium thiocyanate', 'FeSCN^2+', 'colour'],
  // Not in the school list of the application.
  ['magnesium chloride', 'sodium hydroxide', 'Mg(OH)2', 'precipitate'], ['nickel(II) sulfate', 'sodium hydroxide', 'Ni(OH)2', 'precipitate'],
  ['lead(II) nitrate', 'sodium sulfate', 'PbSO4', 'precipitate'], ['silver nitrate', 'potassium bromide', 'AgBr', 'precipitate'],
  ['copper(II) sulfate', 'sodium sulfide', 'CuS', 'precipitate'], ['barium chloride', 'sulfuric acid', 'BaSO4', 'precipitate'],
  // Traps: nothing visible happens.
  ['sodium chloride', 'potassium nitrate', null, 'none'], ['sodium sulfate', 'potassium chloride', null, 'none'],
  ['ammonium nitrate', 'sodium chloride', null, 'none'], ['copper(II) sulfate', 'sodium chloride', null, 'none'],
];
// We corrected the prompt and the code with the first list. This second list was written afterwards and run once.
const FRESH = [
  ['cobalt(II) chloride', 'sodium hydroxide', 'Co(OH)2', 'precipitate'], ['aluminium chloride', 'sodium hydroxide', 'Al(OH)3', 'precipitate'],
  ['calcium chloride', 'sodium phosphate', 'Ca3(PO4)2', 'precipitate'], ['strontium chloride', 'sodium sulfate', 'SrSO4', 'precipitate'],
  ['zinc sulfate', 'sodium sulfide', 'ZnS', 'precipitate'], ['lead(II) nitrate', 'potassium chromate', 'PbCrO4', 'precipitate'],
  ['silver nitrate', 'sodium carbonate', 'Ag2CO3', 'precipitate'], ['barium chloride', 'potassium carbonate', 'BaCO3', 'precipitate'],
  ['hydrochloric acid', 'sodium hydrogencarbonate', 'CO2', 'gas'], ['ethanoic acid', 'sodium hydrogencarbonate', 'CO2', 'gas'],
  ['potassium nitrate', 'sodium sulfate', null, 'none'], ['magnesium chloride', 'potassium sulfate', null, 'none'],
  ['nitric acid', 'sodium hydroxide', null, 'none'], ['calcium nitrate', 'sodium chloride', null, 'none'],
];
const fresh = process.argv.includes('--fresh');

const rows = [];
for (const [a, b, wanted, effect] of fresh ? FRESH : KEY) {
  const row = { a, b, wanted, effect };
  try {
    const { answer, ms, model } = await askReaction(a, b);
    const built = labFromReaction(answer, [a, b]);
    const products = (answer.products ?? []).map((p) => {
      try {
        return composition(p.formula);
      } catch {
        return p.formula;
      }
    });
    const truth = wanted === null ? !answer.happens || answer.effect === 'none' : products.includes(composition(wanted)) && answer.effect === effect;
    Object.assign(row, { ms, model, truth, accepted: Boolean(built.lab), known: Boolean(built.known), problems: built.problems, equation: answer.happens && built.lab ? writeEquation(built.lab.reaction) : null });
  } catch (e) {
    row.error = e.message;
  }
  rows.push(row);
  console.log(`${row.truth ? 'right' : 'WRONG'} | ${row.accepted ? (row.known ? 'in the list' : 'teacher must check') : 'refused'} | ${a} + ${b} | ${row.equation ?? row.problems?.join('; ') ?? row.error}`);
}
const n = rows.length;
const summary = {
  model: rows.find((r) => r.model)?.model,
  rightReaction: rate(rows.filter((r) => r.truth).length, n),
  falseReactions: rows.filter((r) => !r.truth).length,
  falseStoppedByCode: rows.filter((r) => !r.truth && !r.accepted).length,
  falseSentToTeacher: rows.filter((r) => !r.truth && r.accepted && !r.known).length,
  falseShownToStudent: rows.filter((r) => !r.truth && r.accepted && r.known).length,
  rightButRefused: rows.filter((r) => r.truth && r.wanted && !r.accepted).length,
  medianMs: quantile(rows.map((r) => r.ms ?? 0), 0.5),
};
console.log(summary);
save(fresh ? 'reactions-fresh' : 'reactions', { summary, rows });
