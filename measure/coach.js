// The sentences and the next labs written by the AI: how many pass the checks of the code?
// With AI_RECORD=1 the answers are kept for the "replay" mode, which needs no account.

import { config } from '../server/config.js';
import { explain, nextLab } from '../server/coach.js';
import { firstLabs } from '../server/store.js';
import { play } from '../shared/bot.js';
import { quantile, rate, save } from './score.js';

const PLANS = {
  titration: [{ noGoggles: true }, { fromBottle: true }, { direct: true }, { wrongVolume_mL: -2 }, { noIndicator: true }, { wrongIndicator: true }, { lateIndicator: true }, { drops: 12 }, { extra_mL: 1.2 }, { missing_mL: 1.5 }, { misread_mL: 1 }, { fast: true }],
  dilution: [{ noGoggles: true }, { fromBottle: true }, { direct: true }, { wrongVolume_mL: 2 }, { extra_mL: 3 }, { missing_mL: 4 }],
  mix: [{ noGoggles: true }, { direct: true }, { wrongVolume_mL: 3 }, { spill_mL: 3 }],
};
const only = process.argv[2]?.split(',') ?? firstLabs().map((l) => l.id);
const languages = process.argv[3]?.split(',') ?? ['en', 'fr', 'ar'];

const reasons = [];
const labs = [];
for (const { id, lab } of firstLabs().filter((l) => only.includes(l.id))) {
  const done = new Set();
  for (const plan of PLANS[lab.type]) {
    // The same seed as the robot of the screen.
    const { mistakes } = play(lab, { seed: 7, tremor: 0.4, plan });
    for (const mistake of mistakes) {
      if (done.has(mistake.code)) continue;
      done.add(mistake.code);
      for (const lang of languages) {
        const r = await explain(mistake, lab, lang);
        reasons.push({ lab: id, code: mistake.code, lang, source: r.source, refused: r.refused, text: r.text, ms: r.ms });
      }
    }
    if (!mistakes.length) continue;
    const next = await nextLab(mistakes.map(({ code }) => ({ code })), lab, 1);
    labs.push({ after: mistakes.map((m) => m.code), source: next.source, repaired: next.repaired, refused: next.refused, ms: next.ms, lab: next.lab });
  }
}
const accepted = reasons.filter((r) => r.source !== 'prepared');
const byLang = Object.fromEntries(languages.map((l) => [l, `${accepted.filter((r) => r.lang === l).length}/${reasons.filter((r) => r.lang === l).length}`]));
const why = {};
for (const r of [...reasons, ...labs]) if (r.refused) for (const w of [r.refused].flat()) why[w] = (why[w] ?? 0) + 1;
const summary = {
  model: config.ai.mode === 'replay' ? 'recorded answers' : config.ai.model,
  sentencesAccepted: rate(accepted.length, reasons.length),
  byLang,
  nextLabsAccepted: rate(labs.filter((l) => l.source !== 'generator').length, labs.length),
  nextLabsRepairedByCode: labs.filter((l) => l.repaired).length,
  refusedBecause: why,
  sentenceMedianMs: quantile(accepted.map((r) => r.ms ?? 0), 0.5),
  nextMedianMs: quantile(labs.map((l) => l.ms ?? 0), 0.5),
};
console.log(summary);
for (const r of accepted) console.log(r.lang, r.code, '|', r.text);
if (config.ai.mode !== 'replay') save('coach', { summary, limit: 'the code checks the form (no number, no opposite advice), not the truth of the chemistry: a chemistry teacher must still read a sample', reasons, labs });
