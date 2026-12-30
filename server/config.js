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
};

const mode = env.AI_MODE ?? (env.MAAS_API_KEY ? 'maas' : 'replay');
if (!['maas', 'ollama', 'replay', 'off'].includes(mode)) throw new Error(`AI_MODE "${mode}" is unknown: use maas, ollama, replay or off`);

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
  teacherPin: env.TEACHER_PIN ?? String(randomInt(100000, 1000000)),
  pinIsGenerated: !env.TEACHER_PIN,
  ai: {
    mode,
    url: env.MAAS_BASE_URL ?? PROVIDERS[mode]?.url,
    key: env.MAAS_API_KEY ?? '',
    model: env.MAAS_MODEL ?? PROVIDERS[mode]?.model,
    timeout: Number(env.AI_TIMEOUT_MS ?? 60000),
    perRoom: Number(env.AI_CALLS_PER_ROOM ?? 60),
    perDay: Number(env.AI_CALLS_PER_DAY ?? 1500),
  },
};
