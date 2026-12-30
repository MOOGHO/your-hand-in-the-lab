// The question: what if the AI itself were the chemistry engine?
// We ask it the pH of 30 mixtures and compare with the calculation, and we time both.

import { ask } from '../server/ai.js';
import { config } from '../server/config.js';
import { titrationPH } from '../shared/chem.js';
import { quantile, rate, save } from './score.js';

const setups = [
  { analyte: 'HCl', analyteC: 0.1, analyteV: 20, titrant: 'NaOH', titrantC: 0.1, words: '20 mL of hydrochloric acid 0.1 mol/L' },
  { analyte: 'CH3COOH', analyteC: 0.1, analyteV: 20, titrant: 'NaOH', titrantC: 0.1, words: '20 mL of ethanoic acid 0.1 mol/L (pKa 4.76)' },
  { analyte: 'HCl', analyteC: 0.04, analyteV: 15, titrant: 'NaOH', titrantC: 0.05, words: '15 mL of hydrochloric acid 0.04 mol/L' },
];
const volumes = [[0, 5, 10, 15, 19, 19.9, 20, 20.1, 21, 25], [0, 5, 10, 15, 19, 19.9, 20, 20.1, 21, 25], [0, 3, 6, 9, 11, 11.9, 12, 12.1, 13, 18]];

const rows = [];
for (const [i, setup] of setups.entries()) {
  for (const added of volumes[i]) {
    const t = performance.now();
    let exact;
    for (let k = 0; k < 1000; k++) exact = titrationPH(setup, added);
    const engineMs = (performance.now() - t) / 1000;
    let got = null;
    let ms = null;
    try {
      const r = await ask('ph', [i, added], {
        system: 'You are the chemistry engine of a virtual lab. Give the pH of the mixture at 25 °C. Return only JSON: {"pH": number}.',
        user: `${setup.words}, plus ${added} mL of sodium hydroxide ${setup.titrantC} mol/L.`,
        schema: { type: 'object', properties: { pH: { type: 'number' } }, required: ['pH'] },
        maxTokens: 40,
      });
      got = Number(r.answer.pH);
      ms = r.ms;
    } catch (e) {
      console.log(e.message);
    }
    rows.push({ setup: setup.words, added, exact: Number(exact.toFixed(2)), ai: got, gap: got === null ? null : Number(Math.abs(got - exact).toFixed(2)), ms, engineMs });
  }
}
const ok = rows.filter((r) => r.gap !== null);
const summary = {
  model: config.ai.model,
  within02: rate(ok.filter((r) => r.gap <= 0.2).length, rows.length),
  wrongByMoreThan1: rate(ok.filter((r) => r.gap > 1).length, rows.length),
  medianGap: quantile(ok.map((r) => r.gap), 0.5),
  worstGap: Math.max(...ok.map((r) => r.gap)),
  aiMedianMs: quantile(ok.map((r) => r.ms), 0.5),
  engineMicroseconds: Number((1000 * quantile(rows.map((r) => r.engineMs), 0.5)).toFixed(1)),
  frameBudgetMs: 16.7,
};
console.log(summary);
console.log(rows.map((r) => `${r.added}: ${r.exact} / ${r.ai}`).join('   '));
save('ai-alone', { summary, rows });
