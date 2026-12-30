// Small helpers shared by the measures.

import { mkdirSync, writeFileSync } from 'node:fs';

// 95 % interval of a proportion (Wilson): honest with small samples.
export function interval(good, n) {
  if (!n) return [0, 1];
  const z = 1.96;
  const p = good / n;
  const d = 1 + (z * z) / n;
  const c = (p + (z * z) / (2 * n)) / d;
  const h = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
  return [Math.max(0, c - h), Math.min(1, c + h)];
}

export const percent = (x) => `${(100 * x).toFixed(0)} %`;
export const rate = (good, n) => `${good}/${n} (${percent(good / n)}, 95 % interval ${interval(good, n).map(percent).join(' to ')})`;

export function quantile(values, q) {
  const s = [...values].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(q * s.length))];
}

export function save(name, data) {
  mkdirSync('measure/results', { recursive: true });
  writeFileSync(`measure/results/${name}.json`, `${JSON.stringify({ date: new Date().toISOString().slice(0, 10), ...data }, null, 1)}\n`);
}
