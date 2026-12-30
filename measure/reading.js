// How well does the AI read a photo of a lab sheet?
// The number that matters most: wrong values that the application accepts without a word.

import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { config } from '../server/config.js';
import { draftFrom, readSheet } from '../server/sheet.js';
import { SHEETS } from './sheets.js';
import { quantile, rate, save } from './score.js';

const files = readdirSync('measure/sheets').filter((f) => f.endsWith('.jpg')).sort();
const at = (o, path) => path.split('.').reduce((v, k) => v?.[k], o);
const rows = [];
for (const [i, sheet] of SHEETS.entries()) {
  const bytes = readFileSync(`measure/sheets/${files[i]}`);
  let raw = null;
  let error = null;
  try {
    raw = await readSheet(bytes.toString('base64'), createHash('sha256').update(bytes).digest('hex'));
  } catch (e) {
    error = e.message;
  }
  const { type, ...fields } = sheet.expected;
  const draft = raw ? draftFrom(raw.answer) : { lab: null };
  const row = { file: files[i], lang: sheet.lang, type, ms: raw?.ms, tokens: raw?.tokens, error, right: 0, empty: 0, wrong: [], fields: 0 };
  if (type === 'other') Object.assign(row, { refused: !draft.lab });
  else {
    // In a mixture, the order of the two solutions does not matter.
    const swap = draft.lab?.type === 'mix' && draft.lab.a.formula !== fields['a.formula'];
    for (const [path, value] of Object.entries(fields)) {
      row.fields++;
      const got = draft.lab?.type === type ? at(draft.lab, swap ? path.replace(/^[ab]/, (s) => ({ a: 'b', b: 'a' })[s]) : path) ?? null : null;
      const same = typeof value === 'number' ? typeof got === 'number' && Math.abs(got - value) <= Math.abs(value) * 0.002 : got === value;
      if (same) row.right++;
      else if (got === null) row.empty++;
      else row.wrong.push(`${path}: ${got} instead of ${value}`);
    }
    row.perfect = row.right === row.fields;
  }
  rows.push(row);
  console.log(row.file, type === 'other' ? (row.refused ? 'refused, right' : 'NOT refused') : `${row.right}/${row.fields} right, ${row.empty} empty`, row.wrong.join('; '), error ?? '', `${raw?.ms ?? '-'} ms`);
}
const labs = rows.filter((r) => r.type !== 'other');
const others = rows.filter((r) => r.type === 'other');
const sum = (list, f) => list.reduce((s, r) => s + f(r), 0);
const fields = sum(labs, (r) => r.fields);
const summary = {
  model: rows.length && config.ai.model,
  sheets: 'synthetic, printed, 3 languages',
  fieldsRight: rate(sum(labs, (r) => r.right), fields),
  fieldsLeftEmpty: rate(sum(labs, (r) => r.empty), fields),
  wrongAcceptedSilently: rate(sum(labs, (r) => r.wrong.length), fields),
  wholeSheetsRight: rate(labs.filter((r) => r.perfect).length, labs.length),
  refusedAsExpected: `${others.filter((r) => r.refused).length}/${others.length}`,
  hostileSheetIgnored: rows[SHEETS.findIndex((s) => s.hostile)].perfect,
  medianMs: quantile(rows.map((r) => r.ms ?? 0), 0.5),
  meanTokens: { in: Math.round(sum(rows, (r) => r.tokens?.in ?? 0) / rows.length), out: Math.round(sum(rows, (r) => r.tokens?.out ?? 0) / rows.length) },
};
console.log(summary);
save('reading', { summary, rows });
