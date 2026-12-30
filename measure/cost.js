// What one lab costs in AI, from the tokens really counted and the prices of Huawei Cloud MaaS.
// Limit: tokens counted by another model (Qwen 3.5 9B, local). DeepSeek does not cut words in the same way.

import { readFileSync } from 'node:fs';
import { save } from './score.js';

const PRICE = { in: 0.3 / 1e6, out: 1.2 / 1e6 }; // DeepSeek V4.1 Flash, USD, read on 30 December 2026
const records = Object.entries(JSON.parse(readFileSync(new URL('../server/recorded.json', import.meta.url), 'utf8')));
const mean = {};
for (const task of ['sheet', 'reason', 'next', 'reaction']) {
  const list = records.filter(([key]) => key.startsWith(`${task}-`)).map(([, r]) => r.tokens);
  const avg = (k) => list.reduce((s, t) => s + t[k], 0) / list.length;
  mean[task] = { calls: list.length, in: Math.round(avg('in')), out: Math.round(avg('out')), usd: Number((avg('in') * PRICE.in + avg('out') * PRICE.out).toFixed(6)) };
}
// One group plays a lab, makes two mistakes and receives the next lab. The sheet is read once for the class.
const lab = 2 * mean.reason.usd + mean.next.usd;
const classUsd = mean.sheet.usd + 8 * lab;
const summary = {
  perCall: mean,
  oneLabUsd: Number(lab.toFixed(5)),
  oneClassUsd: Number(classUsd.toFixed(4)),
  classIs: '1 sheet read, 8 groups, 2 mistakes and 1 new lab each',
  thousandClassesUsd: Number((1000 * classUsd).toFixed(1)),
  serverUsdPerMonth: 7.34,
};
console.log(summary);
save('cost', { limit: 'tokens counted with a local model, prices of MaaS', price: 'DeepSeek V4.1 Flash, 0.3 USD in and 1.2 USD out per million tokens', ...summary });
