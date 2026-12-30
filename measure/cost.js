// What the AI costs for one class, from the tokens really counted and the prices of Huawei Cloud MaaS.
// Limit: tokens counted by another model (Qwen 3.5 9B, local). DeepSeek does not cut words in the same way.

import { readFileSync } from 'node:fs';
import { save } from './score.js';

const PRICE = { in: 0.3 / 1e6, out: 1.2 / 1e6 }; // DeepSeek V4.1 Flash, USD, read on 30 December 2026
const usd = (name) => {
  const { summary } = JSON.parse(readFileSync(new URL(`./results/${name}.json`, import.meta.url), 'utf8'));
  return { ...summary.meanTokens, usd: Number((summary.meanTokens.in * PRICE.in + summary.meanTokens.out * PRICE.out).toFixed(6)) };
};
const perCall = { sheet: usd('reading'), why: usd('why') };
const classUsd = perCall.sheet.usd + 40 * perCall.why.usd;
const summary = { perCall, classIs: '1 sheet read, 40 pupils, one sentence each', oneClassUsd: Number(classUsd.toFixed(4)), thousandClassesUsd: Number((1000 * classUsd).toFixed(1)), serverUsdPerMonth: 7.34 };
console.log(summary);
save('cost', { limit: 'tokens counted with a local model, prices of MaaS', price: 'DeepSeek V4.1 Flash, 0.3 USD in and 1.2 USD out per million tokens', ...summary });
