import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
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
import { config } from './config.js';
import { Rooms, newCode } from './rooms.js';
import { draftFrom, readSheet } from './sheet.js';
import { Store } from './store.js';
import { sortReason } from './why.js';
import { canBeFinished } from '../shared/bot.js';
import { askedOf, flaskOf, pricesOf } from '../shared/class.js';
import { checkLab } from '../shared/lab.js';
import { LANGUAGES, MISTAKES } from '../shared/messages.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.png': 'image/png',
  '.wasm': 'application/wasm', '.data': 'application/octet-stream', '.tflite': 'application/octet-stream', '.binarypb': 'application/octet-stream' };
const PUBLIC = [['/shared/', 'shared'], ['/samples/', 'samples'], ['/vendor/three/', 'node_modules/three/build'], ['/vendor/hands/', 'node_modules/@mediapipe/hands'], ['/', 'web']];
const SAMPLES = ['titration-fr', 'titration-ar', 'hostile-fr'];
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
const rooms = new Rooms({ lanAddress: config.behindProxy ? null : lan });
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

const hash = (s) => createHash('sha256').update(s).digest();

function isTeacher(req) {
  const pin = String(req.headers['x-teacher-pin'] ?? '');
  return pin.length > 0 && timingSafeEqual(hash(pin), hash(config.teacherPin));
}

function teacherOnly(req) {
  if (tooMany('pin', clientAddress(req), 10)) throw new HttpError(429, 'wait a minute');
  if (!isTeacher(req)) throw new HttpError(403, 'teacher PIN needed');
}

// The addresses that a phone can open. A screen opened on "localhost" must still show them.
function origins(req) {
  const host = req.headers.host ?? '';
  if (config.behindProxy) return [`https://${host}`];
  const list = addresses.filter((a) => a !== '127.0.0.1').map((a) => `https://${a}:${config.port}`);
  return list.length ? list : [`http://${host}`];
}

const withQR = (paths) => Promise.all(paths.map(async (link) => ({ link, qr: await QRCode.toString(link, { type: 'svg', margin: 0, errorCorrectionLevel: 'M' }) })));

const CODE = /^[A-Z2-9]{6}$/;

async function classOf(req, code) {
  if (tooMany('class', clientAddress(req), 240)) throw new HttpError(429, 'wait a minute');
  const found = CODE.test(code) && await store.classOf(code);
  if (!found) throw new HttpError(404, 'unknown class');
  return found;
}

const isPupil = (n) => Number.isInteger(n) && n >= 1 && n <= 60;
const MEASURES = ['taken', 'said', 'added', 'reading', 'found', 'turn', 'late', 'seconds'];

async function sortLater(n, req, code, sentence, { side, written, prices }, lang) {
  try {
    countCall([code, config.ai.perClass], [clientAddress(req), config.ai.perAddress]);
    await store.setIdea(n, await sortReason(sentence, { asked: askedOf(prices), side, prices, written }, lang));
  } catch (e) {
    if (!(e instanceof AiError)) console.error(e);
  }
}

const API = {
  'GET /api/health': async () => ({ ok: true, data: config.databaseUrl ? 'mysql' : 'sqlite', ai: config.ai.mode, model: config.ai.mode === 'replay' ? null : config.ai.model, rooms: rooms.size, ...rooms.stats, usage: aiUsage() }),


  'POST /api/rooms': async (req) => {
    if (tooMany('room', clientAddress(req), 90)) throw new HttpError(429, 'wait a minute');
    // The Wi-Fi or the hotspot may have been started after the server.
    const now = await lanAddresses();
    if (secure && now.join() !== addresses.join()) {
      addresses = now;
      secure.setSecureContext(await certificate());
    }
    const room = rooms.create();
    return { ...room, links: await withQR(origins(req).map((o) => `${o}/hand/#${room.room}.${room.secret}`)) };
  },

  // The key stays with the teacher: the PIN opens a class, the key reads it.
  'POST /api/classes': async (req) => {
    teacherOnly(req);
    const { lab } = await body(req);
    if (lab?.type !== 'titration' || checkLab(lab).length) throw new HttpError(422, checkLab(lab)[0] ?? 'a titration is needed');
    const { type, analyte, titrant, tolerance_mL } = lab;
    const spec = { type, analyte: { product: analyte.product, c: analyte.c, mL: analyte.mL }, titrant: { product: titrant.product, c: titrant.c }, tolerance_mL };
    if (!canBeFinished(spec)) throw new HttpError(422, 'a careful robot cannot finish this titration');
    const key = randomBytes(18).toString('base64url');
    let code;
    do code = newCode();
    while (!(await store.addClass({ code, lock: hash(key).toString('hex'), lab: spec })));
    return { code, key };
  },

  // The flask of this student. After a first result, it is another one.
  'POST /api/class': async (req) => {
    const { code, pupil } = await body(req);
    const { lab } = await classOf(req, code);
    if (pupil === undefined) return { lab };
    if (!isPupil(pupil)) throw new HttpError(400, 'bad number');
    const turn = 1 + (await store.results(code)).filter((r) => r.pupil === pupil).length;
    return { lab: flaskOf(lab, code, pupil, turn), turn };
  },

  // A number for the pupil: the teacher alone knows the names. The only text is one short sentence.
  'POST /api/results': async (req) => {
    const { code, pupil, mistakes, side, why, lang, ...sent } = await body(req);
    const { lab } = await classOf(req, code);
    if (!isPupil(pupil) || !Array.isArray(mistakes) || mistakes.length > 20) throw new HttpError(400, 'bad request');
    const before = await store.results(code);
    if (before.length >= 600) throw new HttpError(429, 'this class is full');
    const written = Object.fromEntries(MEASURES.map((k) => [k, typeof sent[k] === 'number' && sent[k] >= 0 && sent[k] <= 500 ? sent[k] : null]));
    // A device that lost the network before our answer sends the same result again.
    if (before.some((r) => r.pupil === pupil && MEASURES.every((k) => r[k] === written[k]))) return { ok: true };
    const answer = ['high', 'low', 'same'].includes(side) ? side : null;
    const sentence = String(why ?? '').replace(/\s+/g, ' ').trim().slice(0, 160);
    const n = await store.addResult(code, { pupil, ...written, side: answer, why: sentence, idea: null, mistakes: [...new Set(mistakes.filter((m) => Object.hasOwn(MISTAKES, m)))] });
    const turn = 1 + before.filter((r) => r.pupil === pupil).length;
    // The student does not wait for the AI, and a class works without it.
    if (turn === 1 && answer && sentence) sortLater(n, req, code, sentence, { side: answer, written, prices: pricesOf(flaskOf(lab, code, pupil, turn), written) }, LANGUAGES[lang] ? lang : 'en');
    return { ok: true };
  },

  'POST /api/report': async (req) => {
    const { code, key } = await body(req);
    const { lock, lab } = await classOf(req, code);
    if (!timingSafeEqual(hash(String(key)), Buffer.from(lock, 'hex'))) throw new HttpError(403, 'the key of the teacher is needed');
    return { lab, results: await store.results(code), links: await withQR(origins(req).map((o) => `${o}/screen/?class=${code}`)) };
  },

  // The photo of a paper sheet fills the form of a new class. The photo is not kept.
  'POST /api/scan': async (req) => {
    teacherOnly(req);
    const { image, sample } = await body(req, MAX_PHOTO);
    const bytes = SAMPLES.includes(sample) ? await readFile(join(ROOT, 'samples', `${sample}.jpg`)) : Buffer.from(String(image ?? ''), 'base64');
    if (bytes.length < 1000 || bytes.length > 5e6 || bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new HttpError(400, 'a JPEG photo under 5 MB is needed');
    countCall([clientAddress(req), config.ai.perAddress]);
    const { answer, recorded, model, date, ms } = await readSheet(bytes.toString('base64'), createHash('sha256').update(bytes).digest('hex'));
    return { printed: answer, ...draftFrom(answer), recorded: Boolean(recorded), model, date, ms };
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

console.log(`Student: http://localhost:${plain.address().port}/screen/`);
console.log(`Teacher: http://localhost:${plain.address().port}/teacher/${config.pinIsGenerated ? `  (PIN for this session: ${config.teacherPin})` : ''}`);
if (secure) console.log(`Phones:  scan the QR code of one of these pages (https://${lan}:${secure.address().port}/)`);
console.log(`AI:      ${config.ai.mode}${config.ai.mode === 'replay' ? ' (recorded answers, no account needed)' : ` ${config.ai.model}`}`);

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, async () => {
    await store.close();
    process.exit(0);
  });
}
