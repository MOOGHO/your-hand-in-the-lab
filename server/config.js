import { randomInt } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';

// Reads .env without any library. Variables that are already set win.
if (existsSync('.env')) {
  for (const line of readFileSync('.env', 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^(["'])(.*)\1$/, '$2');
  }
}

const env = process.env;

const PROVIDERS = {
  // Huawei Cloud MaaS, OpenAI-compatible, region CN-Hong Kong.
  maas: { url: 'https://api-ap-southeast-1.modelarts-maas.com/openai/v1', model: 'deepseek-v4.1-flash-1214' },
  // The same code during development, on a local model.
  ollama: { url: 'http://127.0.0.1:11434/v1', model: 'qwen3.5:9b' },
  // Any other OpenAI-compatible provider, for a team without an enterprise account of Huawei Cloud.
  api: { url: env.AI_URL, model: env.AI_MODEL, key: env.AI_KEY },
};

const mode = env.AI_MODE ?? (env.MAAS_API_KEY ? 'maas' : 'replay');
if (!['maas', 'api', 'ollama', 'replay', 'off'].includes(mode)) throw new Error(`AI_MODE "${mode}" is unknown: use maas, api, ollama, replay or off`);
if (mode === 'api' && !(env.AI_URL && env.AI_MODEL)) throw new Error('AI_MODE "api" needs AI_URL and AI_MODEL');

if (env.TEACHER_PIN && env.TEACHER_PIN.length < 6) throw new Error('TEACHER_PIN needs at least 6 characters');

export const config = {
  port: Number(env.PORT ?? 8443),
  httpPort: Number(env.HTTP_PORT ?? 8080),
  host: env.HOST ?? '0.0.0.0',
  // Behind a proxy that already does HTTPS (Caddy on the cloud server).
  behindProxy: env.BEHIND_PROXY === '1',
  origins: (env.ALLOWED_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean),
  database: env.DATABASE ?? 'data/lab.db',
  // For many schools: RDS for MySQL and DCS for Redis. Empty: SQLite and memory.
  databaseUrl: env.DATABASE_URL ?? '',
  redisUrl: env.REDIS_URL ?? '',
  teacherPin: env.TEACHER_PIN || String(randomInt(100000, 1000000)),
  pinIsGenerated: !env.TEACHER_PIN,
  ai: {
    mode,
    // The key of MaaS is never sent to another provider.
    url: (mode === 'maas' && env.MAAS_BASE_URL) || PROVIDERS[mode]?.url,
    key: (mode === 'maas' ? env.MAAS_API_KEY : PROVIDERS[mode]?.key) ?? '',
    model: (mode === 'maas' && env.MAAS_MODEL) || PROVIDERS[mode]?.model,
    timeout: Number(env.AI_TIMEOUT_MS ?? 60000),
    perRoom: Number(env.AI_CALLS_PER_ROOM ?? 60),
    perDay: Number(env.AI_CALLS_PER_DAY ?? 1500),
    // Behind a proxy, many schools use the same server.
    perAddress: Number(env.AI_CALLS_PER_ADDRESS ?? (env.BEHIND_PROXY === '1' ? 500 : 1500)),
    perPhones: 15,
  },
};
