import { createHash, timingSafeEqual } from 'node:crypto';
import { createSocket } from 'node:dgram';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import http from 'node:http';
import https from 'node:https';
import { networkInterfaces } from 'node:os';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { gzip } from 'node:zlib';
import QRCode from 'qrcode';
import { WebSocketServer } from 'ws';
import { AiError, aiUsage, countCall } from './ai.js';
import { askReaction, explain, labFromReaction, languages, nextLab } from './coach.js';
import { config } from './config.js';
import { Rooms } from './rooms.js';
import { draftFrom, readSheet } from './sheet.js';
import { Store } from './store.js';
import { canBeFinished } from '../shared/bot.js';
import { checkLab, needsTeacher } from '../shared/lab.js';
import { MISTAKES } from '../shared/messages.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.png': 'image/png',
  '.wasm': 'application/wasm', '.data': 'application/octet-stream', '.tflite': 'application/octet-stream', '.binarypb': 'application/octet-stream' };
const PUBLIC = [['/shared/', 'shared'], ['/samples/', 'samples'], ['/vendor/three/', 'node_modules/three/build'], ['/vendor/hands/', 'node_modules/@mediapipe/hands'], ['/', 'web']];
const SAMPLES = ['titration-fr', 'dilution-en', 'titration-ar', 'hostile-fr'];
const MAX_BODY = 16 * 1024;
const MAX_PHOTO = 7 * 1024 * 1024;

// Every address of this PC that a phone could use, the most likely first.
async function lanAddresses() {
  const all = Object.values(networkInterfaces()).flat()
    .filter((i) => i.family === 'IPv4' && !i.internal && !i.address.startsWith('169.254.')).map((i) => i.address);
  // The system chooses the card that leads outside; "connect" on UDP sends nothing.
  const main = await new Promise((ok) => {
    const probe = createSocket('udp4');
    probe.once('error', () => ok(null));
    probe.connect(53, '192.0.2.1', () => {
      ok(probe.address().address);
      probe.close();
    });
  });
  // 192.168.137.1 is the PC when Windows shares its own Wi-Fi hotspot.
  const first = [process.env.LAN_ADDRESS, main, '192.168.137.1'].filter((a) => a && (all.includes(a) || a === process.env.LAN_ADDRESS));
  return [...new Set([...first, ...all, '127.0.0.1'])];
}

let addresses = await lanAddresses();
const lan = addresses[0];
const store = config.databaseUrl ? await (await import('./store-mysql.js')).MysqlStore.open(config.databaseUrl) : new Store(config.database);
const memory = config.redisUrl ? await (await import('./rooms-redis.js')).roomMemory(config.redisUrl) : null;
const rooms = new Rooms({ lanAddress: config.behindProxy ? null : lan, memory });
if (memory) rooms.restore(await memory.all());
const wss = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024, perMessageDeflate: false });
const attempts = new Map();

function tooMany(kind, address, perMinute) {
  const minute = Math.floor(Date.now() / 60000);
  const key = `${kind}|${address}`;
  const seen = attempts.get(key);
  if (!seen || seen.minute !== minute) attempts.set(key, { minute, n: 1 });
  else if (++seen.n > perMinute) return true;
  return false;
}

const clientAddress = (req) => (config.behindProxy && req.headers['x-forwarded-for']?.split(',').at(-1).trim()) || req.socket.remoteAddress;

const HEADERS = {
  'content-security-policy': "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; connect-src 'self' wss: ws:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'permissions-policy': 'accelerometer=(self), gyroscope=(self), magnetometer=(self), camera=(self), microphone=(), geolocation=()',
};

function reply(res, status, body) {
  res.writeHead(status, { ...HEADERS, 'content-type': 'application/json', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
}

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function body(req, max = MAX_BODY) {
  const parts = [];
  let size = 0;
  for await (const part of req) {
    size += part.length;
    if (size > max) throw new HttpError(413, 'too large');
    parts.push(part);
  }
  try {
    return JSON.parse(Buffer.concat(parts).toString('utf8') || '{}');
  } catch {
    throw new HttpError(400, 'bad JSON');
  }
}

function isTeacher(req) {
  const pin = String(req.headers['x-teacher-pin'] ?? '');
  const hash = (s) => createHash('sha256').update(s).digest();
  return pin.length > 0 && timingSafeEqual(hash(pin), hash(config.teacherPin));
}

function teacherOnly(req) {
  if (tooMany('pin', clientAddress(req), 10)) throw new HttpError(429, 'wait a minute');
  if (!isTeacher(req)) throw new HttpError(403, 'teacher PIN needed');
}

function screenOnly(req) {
  const room = rooms.owned(req.headers['x-room'], req.headers['x-owner']);
  if (!room) throw new HttpError(403, 'unknown room');
  return room;
}

// The photo of a sheet may also come from a phone of the room.
function memberOnly(req) {
  const room = rooms.owned(req.headers['x-room'], req.headers['x-owner']) ?? rooms.joined(req.headers['x-room'], req.headers['x-secret']);
  if (!room) throw new HttpError(403, 'unknown room');
  return room;
}

const isMistake = (m) => Object.hasOwn(MISTAKES, m?.code);

// The phones share a small part of the calls of their room, and one address never takes the day of all the schools.
const spend = (room, req) => () => countCall([room.code, config.ai.perRoom], [clientAddress(req), config.ai.perAddress],
  ...(rooms.owned(room.code, req.headers['x-owner']) ? [] : [[`${room.code}|phones`, config.ai.perPhones]]));

function language(value) {
  return languages.includes(value) ? value : 'en';
}

const API = {
  'GET /api/health': async () => ({ ok: true, data: config.databaseUrl ? 'mysql' : 'sqlite', rooms_in: config.redisUrl ? 'redis' : 'memory', ai: config.ai.mode, model: config.ai.mode === 'replay' ? null : config.ai.model, rooms: rooms.size, ...rooms.stats, usage: aiUsage() }),

  'GET /api/labs': async () => ({ labs: await store.labs() }),

  'POST /api/rooms': async (req) => {
    if (tooMany('room', clientAddress(req), 20)) throw new HttpError(429, 'wait a minute');
    // The Wi-Fi or the hotspot may have been started after the server.
    const now = await lanAddresses();
    if (secure && now.join() !== addresses.join()) {
      addresses = now;
      secure.setSecureContext(await certificate());
    }
    const room = rooms.create();
    const host = req.headers.host ?? '';
    // A screen opened on "localhost" must still show addresses that a phone can open.
    const origins = config.behindProxy ? [`https://${host}`] : addresses.filter((a) => a !== '127.0.0.1').map((a) => `https://${a}:${config.port}`);
    const links = await Promise.all((origins.length ? origins : [`http://${host}`]).map(async (origin) => {
      const link = `${origin}/hand/#${room.room}.${room.secret}`;
      return { link, qr: await QRCode.toString(link, { type: 'svg', margin: 0, errorCorrectionLevel: 'M' }) };
    }));
    return { ...room, links };
  },

  'POST /api/explain': async (req) => {
    const room = screenOnly(req);
    const { mistake, lab, lang } = await body(req);
    if (checkLab(lab).length || !isMistake(mistake)) throw new HttpError(400, 'bad request');
    // The facts of a mistake are numbers: a text would go to the AI and to the screen.
    const facts = Object.fromEntries(Object.entries(mistake).filter(([, value]) => typeof value === 'number'));
    return explain({ ...facts, code: mistake.code }, lab, language(lang), spend(room, req));
  },

  'POST /api/attempts': async (req) => {
    const room = screenOnly(req);
    if (tooMany('attempt', clientAddress(req), 60)) throw new HttpError(429, 'wait a minute');
    const { seat, lab, mistakes, seconds } = await body(req);
    const known = [...room.seats.values()].find((s) => s.number === seat);
    if (!Array.isArray(mistakes) || mistakes.length > 20 || !known) throw new HttpError(400, 'bad request');
    // Only the words of the code are written: no field can receive a name.
    const clean = mistakes.filter(isMistake).map(({ code }) => ({ code }));
    await store.addAttempt({ room: room.code, seat: known.id, lab: /^[\w-]{1,60}$/.test(lab) ? lab : '', mistakes: clean, seconds: Math.min(36000, Math.max(0, Math.round(seconds) || 0)) });
    return { ok: true };
  },

  'POST /api/next': async (req) => {
    const room = screenOnly(req);
    const { seat, previous, mistakes } = await body(req);
    const known = [...room.seats.values()].find((s) => s.number === seat);
    // The robot student has no seat: only its last lab counts.
    const history = known ? await store.history(room.code, known.id) : [mistakes ?? []].flat().slice(0, 20).filter(isMistake).map(({ code }) => ({ code }));
    return { ...(await nextLab(history, previous && !checkLab(previous).length ? previous : null, Date.now() % 1e9, spend(room, req))), history: history.length };
  },

  // Reading a sheet is allowed to everybody in the room; only a teacher can make it a lab.
  'POST /api/scan': async (req) => {
    const room = memberOnly(req);
    const { image, sample } = await body(req, MAX_PHOTO);
    const bytes = SAMPLES.includes(sample) ? await readFile(join(ROOT, 'samples', `${sample}.jpg`)) : Buffer.from(String(image ?? ''), 'base64');
    if (bytes.length < 1000 || bytes.length > 5e6 || bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new HttpError(400, 'a JPEG photo under 5 MB is needed');
    spend(room, req)();
    const { answer, recorded, model, date, ms } = await readSheet(bytes.toString('base64'), createHash('sha256').update(bytes).digest('hex'));
    const draft = { printed: answer, ...draftFrom(answer), recorded: Boolean(recorded), model, date, ms };
    if (rooms.owned(room.code, req.headers['x-owner'])) return draft;
    // The screen only believes the server: a phone could write anything in a draft.
    rooms.show(room, draft);
    return { ok: true };
  },

  'POST /api/reaction': async (req) => {
    const room = screenOnly(req);
    const { a, b } = await body(req);
    if (!a || !b) throw new HttpError(400, 'two products are needed');
    spend(room, req)();
    const { answer, recorded, model } = await askReaction(a, b);
    return { ...labFromReaction(answer, [a, b]), recorded: Boolean(recorded), model };
  },

  'POST /api/labs': async (req) => {
    teacherOnly(req);
    const { lab } = await body(req);
    const problems = checkLab(lab);
    if (!problems.length && !canBeFinished(lab)) problems.push('the robot student cannot finish it');
    if (problems.length) throw new HttpError(422, problems.join('; '));
    const { scanned, ...spec } = lab;
    return { id: await store.addLab(spec, scanned ? 'sheet' : 'teacher'), checked: needsTeacher(lab) };
  },
};

// The libraries never change while the server runs, and the eyes of the camera weigh 16 MB: compressed once, then kept.
const libraries = new Map();
const library = (target) => libraries.get(target) ?? libraries.set(target, readFile(target).then(promisify(gzip)).then((data) => ({ data, tag: `"${createHash('sha256').update(data).digest('hex').slice(0, 20)}"` }))).get(target);

async function file(path, req, res) {
  for (const [prefix, folder] of PUBLIC) {
    if (!path.startsWith(prefix)) continue;
    const base = join(ROOT, folder);
    let target = normalize(join(base, decodeURIComponent(path.slice(prefix.length))));
    if (target !== base && !target.startsWith(base + sep)) break;
    if (path.endsWith('/')) target = join(target, 'index.html');
    if (!TYPES[extname(target)]) break;
    const headers = { ...HEADERS, 'content-type': TYPES[extname(target)], 'cache-control': 'no-cache' };
    try {
      if (!prefix.startsWith('/vendor/') || !/gzip/.test(req.headers['accept-encoding'])) {
        const data = await readFile(target);
        res.writeHead(200, headers);
        return res.end(data);
      }
      const { data, tag } = await library(target);
      const known = req.headers['if-none-match'] === tag;
      res.writeHead(known ? 304 : 200, { ...headers, 'cache-control': 'max-age=86400', 'content-encoding': 'gzip', etag: tag });
      return res.end(known ? undefined : data);
    } catch {
      break;
    }
  }
  reply(res, 404, { error: 'not found' });
}

async function handle(req, res) {
  try {
    const { pathname } = new URL(req.url, 'http://x');
    if (pathname === '/') {
      res.writeHead(302, { location: '/screen/' });
      return res.end();
    }
    if (!pathname.startsWith('/api/')) return await file(pathname, req, res);
    const route = API[`${req.method} ${pathname}`];
    if (!route) throw new HttpError(404, 'not found');
    reply(res, 200, await route(req));
  } catch (e) {
    if (e instanceof HttpError) return reply(res, e.status, { error: e.message });
    if (e instanceof AiError) return reply(res, e.message === 'quota' ? 429 : 503, { error: `AI: ${e.message}` });
    if (e instanceof URIError || e.code === 'ERR_INVALID_URL') return reply(res, 400, { error: 'bad address' });
    console.error(e);
    reply(res, 500, { error: 'server error' });
  }
}

function upgrade(req, socket, head) {
  // Node takes its own listener away here: without this one, a line that is cut stops the server.
  socket.on('error', () => socket.destroy());
  let pathname = null;
  let origin = null;
  try {
    pathname = new URL(req.url, 'http://x').pathname;
    origin = new URL(req.headers.origin).host;
  } catch {}
  const allowed = origin && (origin === req.headers.host || config.origins.includes(origin));
  if (pathname !== '/ws' || !allowed || tooMany('ws', clientAddress(req), 120)) {
    socket.end('HTTP/1.1 403 Forbidden\r\n\r\n');
    return;
  }
  socket.setNoDelay(true);
  wss.handleUpgrade(req, socket, head, (ws) => rooms.connect(ws, clientAddress(req), req.socket.localAddress));
}

// Phones only open their motion sensors on HTTPS. On the classroom PC, we make a certificate for its own address.
async function certificate() {
  if (process.env.TLS_CERT) return { cert: readFileSync(process.env.TLS_CERT), key: readFileSync(process.env.TLS_KEY) };
  const folder = join(ROOT, 'certs');
  const name = createHash('sha256').update(`2|${addresses.join()}`).digest('hex').slice(0, 12);
  const [cert, key] = [join(folder, `${name}.crt`), join(folder, `${name}.key`)];
  if (!existsSync(cert)) {
    const { generate } = await import('selfsigned');
    const altNames = [{ type: 2, value: 'localhost' }, ...addresses.map((ip) => ({ type: 7, ip }))];
    const pems = await generate([{ name: 'commonName', value: addresses[0] }], { keySize: 2048, algorithm: 'sha256', notAfterDate: new Date(Date.now() + 360 * 86400000), extensions: [{ name: 'keyUsage', digitalSignature: true, keyEncipherment: true, critical: true }, { name: 'extKeyUsage', serverAuth: true }, { name: 'subjectAltName', altNames }] });
    mkdirSync(folder, { recursive: true });
    writeFileSync(cert, pems.cert);
    writeFileSync(key, pems.private, { mode: 0o600 });
  }
  return { cert: readFileSync(cert), key: readFileSync(key) };
}

// Plain HTTP answers this PC only: the screen and the phone simulator work there without a warning.
const plain = http.createServer(handle).on('upgrade', upgrade);
await new Promise((ok) => plain.listen(config.httpPort, config.behindProxy ? config.host : '127.0.0.1', ok));
let secure = null;
if (!config.behindProxy) {
  secure = https.createServer(await certificate(), handle).on('upgrade', upgrade);
  await new Promise((ok) => secure.listen(config.port, config.host, ok));
}

setInterval(() => rooms.beat(), 15000).unref();
setInterval(() => {
  rooms.sweep();
  const minute = Math.floor(Date.now() / 60000);
  for (const [key, { minute: m }] of attempts) if (m < minute) attempts.delete(key);
}, 60000).unref();
setInterval(() => Promise.resolve(store.forgetOld()).catch((e) => console.error(e.message)), 86400000).unref();

console.log(`Screen:  http://localhost:${plain.address().port}/screen/`);
if (secure) console.log(`Phones:  https://${lan}:${secure.address().port}/ (the QR code on the screen opens it)`);
console.log(`AI:      ${config.ai.mode}${config.ai.mode === 'replay' ? ' (recorded answers, no account needed)' : ` ${config.ai.model}`}`);
if (config.pinIsGenerated) console.log(`Teacher PIN for this session: ${config.teacherPin}`);

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, async () => {
    await Promise.allSettled([store.close(), memory?.close()]);
    process.exit(0);
  });
}
