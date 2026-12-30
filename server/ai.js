// One small client for every OpenAI-compatible server: Huawei Cloud MaaS, another provider or a local Ollama.
// In "replay" mode, real answers saved earlier are served, and marked as recorded.

import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { config } from './config.js';

const RECORDS = new URL('./recorded.json', import.meta.url);
const recorded = existsSync(RECORDS) ? JSON.parse(readFileSync(RECORDS, 'utf8')) : {};
const usage = { day: '', calls: 0, shares: new Map(), tokensIn: 0, tokensOut: 0 };

export class AiError extends Error {}

// shares: [name, limit] of everything that this call uses up. A recorded answer costs nothing.
export function countCall(...shares) {
  if (['replay', 'off'].includes(config.ai.mode)) return;
  const day = new Date().toISOString().slice(0, 10);
  if (usage.day !== day) Object.assign(usage, { day, calls: 0, shares: new Map() });
  const used = (name) => usage.shares.get(name) ?? 0;
  if (usage.calls >= config.ai.perDay || shares.some(([name, limit]) => used(name) >= limit)) throw new AiError('quota');
  usage.calls++;
  for (const [name] of shares) usage.shares.set(name, used(name) + 1);
}

export const aiUsage = () => ({ calls: usage.calls, tokensIn: usage.tokensIn, tokensOut: usage.tokensOut });

const keyOf = (task, input) => createHash('sha256').update(JSON.stringify([task, input])).digest('hex').slice(0, 24);

// task: name of the prompt, input: what makes the answer unique, messages: the chat, schema: expected JSON.
export async function ask(task, input, { system, user, image, schema, maxTokens = 700, temperature = 0 }) {
  const key = `${task}-${keyOf(task, input)}`;
  if (config.ai.mode === 'off') throw new AiError('off');
  if (config.ai.mode === 'replay') {
    if (!recorded[key]) throw new AiError('not recorded');
    return { ...recorded[key], recorded: true };
  }
  const content = image
    ? [{ type: 'image_url', image_url: { url: `data:image/jpeg;base64,${image}` } }, { type: 'text', text: user }]
    : user;
  const body = {
    model: config.ai.model,
    messages: [{ role: 'system', content: system }, { role: 'user', content }],
    max_tokens: maxTokens,
    temperature,
  };
  // Not every other provider knows this word.
  if (config.ai.mode !== 'api') body.reasoning_effort = 'none';
  // MaaS does not document response_format on this route: the JSON is checked by code in every case.
  if (schema && config.ai.mode === 'ollama') body.response_format = { type: 'json_schema', json_schema: { name: task, schema } };

  const started = performance.now();
  let json;
  try {
    const response = await fetch(`${config.ai.url}/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(config.ai.key && { authorization: `Bearer ${config.ai.key}` }) },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(config.ai.timeout),
    });
    if (!response.ok) throw new AiError(`status ${response.status}`);
    // The answer itself may be cut, late, or not JSON.
    json = await response.json();
  } catch (e) {
    if (e instanceof AiError) throw e;
    throw new AiError({ TimeoutError: 'timeout', SyntaxError: 'bad JSON' }[e.name] ?? 'unreachable');
  }
  const text = json?.choices?.[0]?.message?.content ?? '';
  const answer = schema ? parseJson(text) : text.trim();
  const tokens = { in: json?.usage?.prompt_tokens ?? 0, out: json?.usage?.completion_tokens ?? 0 };
  usage.tokensIn += tokens.in;
  usage.tokensOut += tokens.out;
  const result = { answer, model: config.ai.model, date: new Date().toISOString().slice(0, 10), ms: Math.round(performance.now() - started), tokens };
  if (process.env.AI_RECORD === '1') {
    recorded[key] = result;
    writeFileSync(RECORDS, `{\n${Object.keys(recorded).sort().map((k) => `${JSON.stringify(k)}: ${JSON.stringify(recorded[k])}`).join(',\n')}\n}\n`);
  }
  return result;
}

export function parseJson(text) {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) throw new AiError('no JSON');
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    throw new AiError('bad JSON');
  }
}
