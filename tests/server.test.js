// The server is started for real, in the two ways it is used: on the classroom PC and behind a proxy.

import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { after, before, test } from 'node:test';
import { promisify } from 'node:util';
import { parse } from '@cdktf/hcl2json';
import { startServer } from '../measure/browser.js';
import { equivalenceVolume } from '../shared/chem.js';
import { flaskOf, setupOf } from '../shared/class.js';

let server;
let room;
const post = (path, body, headers = {}) => fetch(`${server.url}/api/${path}`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
const PIN = { 'x-teacher-pin': '424242' };
const LAB = { type: 'titration', analyte: { product: 'HCl', c: 0.08, mL: 20 }, titrant: { product: 'NaOH', c: 0.1 }, tolerance_mL: 0.2 };
const RESULT = { pupil: 7, taken: 19, said: 20, added: 16, reading: 16, found: 0.08, turn: 16, late: 0, seconds: 80, side: 'low', why: 'there was less acid in the flask', lang: 'en', mistakes: ['WRONG_VOLUME'] };

before(async () => {
  server = await startServer({ AI_MODE: 'replay' });
  room = await (await post('rooms', {})).json();
});
after(() => server.stop());

function socket(hello, origin = server.url) {
  const ws = new WebSocket(`${server.url.replace('http', 'ws')}/ws`, { headers: { origin } });
  const heard = [];
  const waiting = [];
  ws.binaryType = 'arraybuffer';
  ws.onmessage = ({ data }) => {
    heard.push(typeof data === 'string' ? JSON.parse(data) : data);
    for (const w of waiting.splice(0)) w();
  };
  ws.onopen = () => hello && ws.send(JSON.stringify(hello));
  ws.closed = new Promise((ok) => (ws.onclose = ({ code }) => ok(code)));
  ws.until = async (find) => {
    for (;;) {
      const found = heard.find(find);
      if (found) return found;
      await new Promise((ok) => waiting.push(ok));
    }
  };
  return ws;
}

test('files outside the web folders are never served', async () => {
  for (const path of ['/../package.json', '/%2e%2e/package.json', '/..%2f..%2fpackage.json', '/shared/../server/config.js', '/server/config.js', '/.env', '/samples/%2e%2e%2fpackage.json', '/%00', '/%zz']) {
    const { status } = await fetch(server.url + path);
    assert.ok([400, 404].includes(status), `${path}: ${status}`);
  }
  assert.equal((await fetch(`${server.url}/screen/`)).status, 200);
});

test('a phone joins, its poses reach the screen, and it finds its seat again', async () => {
  const screen = socket({ type: 'screen', room: room.room, owner: room.owner });
  await screen.until((m) => m.type === 'ready');
  const hand = socket({ type: 'hand', room: room.room, secret: room.secret });
  const seat = await hand.until((m) => m.type === 'seat');
  await screen.until((m) => m.type === 'joined');
  hand.send(new Uint8Array(20).fill(7));
  const pose = new Uint8Array(await screen.until((m) => m instanceof ArrayBuffer));
  assert.deepEqual([pose[0], pose.length, pose[1]], [seat.seat, 21, 7]);
  hand.close();
  await hand.closed;
  const again = socket({ type: 'hand', room: room.room, secret: room.secret, resume: seat.resume });
  assert.equal((await again.until((m) => m.type === 'seat')).seat, seat.seat);
  screen.close();
  again.close();
});

test('a stranger does not enter', async () => {
  const wrong = socket({ type: 'hand', room: room.room, secret: 'no' });
  assert.ok((await wrong.closed) >= 4000);
  const elsewhere = socket(null, 'https://evil.example');
  assert.equal(await elsewhere.closed, 1006);
  const thief = socket({ type: 'screen', room: room.room, owner: room.secret });
  assert.ok((await thief.closed) >= 4000);
});

test('behind a proxy, the QR code carries the public name and the deployment check passes', async () => {
  const cloud = await startServer({ AI_MODE: 'replay', BEHIND_PROXY: '1', HOST: '127.0.0.1' });
  try {
    const { links } = await (await fetch(`${cloud.url}/api/rooms`, { method: 'POST' })).json();
    assert.match(links[0].link, /^https:\/\/localhost:\d+\/hand\/#/);
    const { stdout } = await promisify(execFile)(process.execPath, ['.codeartsdoer/skills/huawei-deploy-lab/scripts/check.mjs', cloud.url]);
    assert.doesNotMatch(stdout, /FAILED/);
  } finally {
    cloud.stop();
  }
});

test('the Terraform files can be read, and hold no secret', async () => {
  for (const name of readdirSync('infra').filter((f) => f.endsWith('.tf'))) {
    const text = readFileSync(`infra/${name}`, 'utf8');
    assert.ok(Object.keys(await parse(name, text)).length, name);
    assert.doesNotMatch(text, /(access_key|secret_key|password)\s*=\s*"/);
  }
  // The services that cost ten times more stay off until somebody asks for them.
  const { variable } = await parse('variables.tf', readFileSync('infra/variables.tf', 'utf8'));
  assert.equal(variable.managed_data[0].default, false);
  const { resource } = await parse('managed-data.tf', readFileSync('infra/managed-data.tf', 'utf8'));
  for (const [type, named] of Object.entries(resource)) for (const [name, [block]] of Object.entries(named)) assert.equal(block.count, '${local.managed}', `${type}.${name}`);
});

test('what needs the PIN is refused without it, and the PIN cannot be guessed', async (t) => {
  const own = await startServer({ AI_MODE: 'off' });
  t.after(own.stop);
  const post = (path, body, headers = {}) => fetch(`${own.url}/api/${path}`, { method: 'POST', headers, body: JSON.stringify(body) });
  for (const [path, body] of [['classes', { lab: LAB }], ['scan', { sample: 'titration-fr' }]]) for (const pin of [{}, { 'x-teacher-pin': '000000' }]) assert.equal((await post(path, body, pin)).status, 403, path);
  assert.equal((await post('classes', { lab: { ...LAB, analyte: { ...LAB.analyte, c: 9 } } }, PIN)).status, 422);
  assert.equal((await post('classes', { lab: { ...LAB, type: 'dilution' } }, PIN)).status, 422);
  assert.equal((await post('classes', {}, PIN)).status, 422);
  for (let i = 0; i < 3; i++) await post('classes', {}, { 'x-teacher-pin': `11111${i}` });
  assert.equal((await post('classes', { lab: LAB }, PIN)).status, 429, 'after ten tries in one minute, even the right PIN waits');
});

test('without any account, the photo of a sheet fills the form with recorded answers', async () => {
  const scan = await (await post('scan', { sample: 'titration-fr' }, PIN)).json();
  assert.deepEqual([scan.recorded, scan.lab?.type, scan.lab?.analyte.product], [true, 'titration', 'HCl']);
  assert.equal((await post('scan', { image: Buffer.from([0xff, 0xd8, ...new Array(2000).fill(1)]).toString('base64') }, PIN)).status, 503);
  assert.equal((await post('scan', { image: 'x' }, PIN)).status, 400);
});

test('a class: the PIN opens it, everybody plays it, the key reads it, and only one sentence can hold words', async () => {
  const { code, key } = await (await post('classes', { lab: { ...LAB, note: 'Amina' } }, PIN)).json();
  assert.match(code, /^[A-Z2-9]{6}$/);
  assert.equal((await (await post('class', { code })).json()).lab.note, undefined);
  assert.equal((await post('class', { code: 'ZZZZZZ' })).status, 404);
  assert.equal((await post('results', { ...RESULT, code, mistakes: ['WRONG_VOLUME', 'Amina'], name: 'Amina', why: `  less   acid ${'x'.repeat(300)}` })).status, 200);
  for (const pupil of ['Amina', 0, 61, 1.5]) assert.equal((await post('results', { ...RESULT, code, pupil })).status, 400);
  assert.equal((await post('results', { ...RESULT, code, pupil: 8, found: 'Amina', side: 'Amina', taken: -3, why: undefined })).status, 200);
  // The network fell before the answer: the device sends the same result again, and it is counted once.
  assert.equal((await post('results', { ...RESULT, code })).status, 200);
  for (const wrong of ['x', undefined]) assert.equal((await post('report', { code, key: wrong })).status, 403);
  const report = await (await post('report', { code, key })).json();
  const { why, ...first } = report.results[0];
  const { lang, why: sent, ...stored } = RESULT;
  assert.deepEqual(first, { ...stored, idea: null });
  assert.deepEqual([why.length, why.slice(0, 11)], [160, 'less acid x']);
  assert.deepEqual([report.results[1].found, report.results[1].side, report.results[1].taken, report.results[1].why], [null, null, null, '']);
  assert.equal(report.results.length, 2);
  assert.ok(!JSON.stringify(report).includes('Amina'));
});

test('each student has a flask, and another one after a first result', async () => {
  const { code } = await (await post('classes', { lab: LAB }, PIN)).json();
  const flask = async (pupil) => (await post('class', { code, pupil })).json();
  const [mine, same, other] = [await flask(7), await flask(7), await flask(8)];
  assert.deepEqual([mine, mine.turn], [same, 1]);
  assert.notEqual(mine.lab.analyte.c, other.lab.analyte.c);
  await post('results', { ...RESULT, code });
  const second = await flask(7);
  assert.equal(second.turn, 2);
  assert.notEqual(second.lab.analyte.c, mine.lab.analyte.c);
  assert.equal((await post('class', { code, pupil: 99 })).status, 400);
});

test('the AI sorts the sentence after the student has left, and another provider never receives the key of MaaS', async () => {
  const heard = [];
  let idea = 'dilution';
  const provider = createServer((request, response) => {
    let body = '';
    request.on('data', (d) => (body += d));
    request.on('end', () => {
      heard.push({ url: request.url, key: request.headers.authorization, ...JSON.parse(body) });
      response.setHeader('content-type', 'application/json');
      response.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ idea }) } }], usage: { prompt_tokens: 9, completion_tokens: 9 } }));
    });
  });
  await new Promise((ok) => provider.listen(0, '127.0.0.1', ok));
  const other = await startServer({ AI_MODE: 'api', AI_URL: `http://127.0.0.1:${provider.address().port}/v1`, AI_KEY: 'other-key', AI_MODEL: 'other-model', MAAS_API_KEY: 'maas-key', MAAS_MODEL: 'maas-model' });
  const send = async (path, body, headers = {}) => (await fetch(`${other.url}/api/${path}`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) })).json();
  try {
    const { code, key } = await send('classes', { lab: LAB }, PIN);
    const sorted = async (n) => {
      for (let i = 0; i < 100; i++) {
        const { results } = await send('report', { code, key });
        if (results[n].idea) return results[n].idea;
        await new Promise((ok) => setTimeout(ok, 30));
      }
      return null;
    };
    // Each student has another flask: this one pours 1 mL too much, and believes that the result is too low.
    const late = (pupil) => {
      const flask = flaskOf(LAB, code, pupil, 1);
      const turn = equivalenceVolume(setupOf(flask));
      return { ...RESULT, code, pupil, taken: 20, turn, added: turn + 1, reading: turn + 1, found: flask.analyte.c * (1 + 1 / turn) };
    };
    await send('results', late(7));
    assert.equal(await sorted(0), 'dilution');
    // An answer that is not in the list is not believed.
    idea = 'the student is lazy';
    await send('results', late(8));
    assert.equal(await sorted(1), 'unknown');
    // No sentence, or a second titration: nothing is sent.
    await send('results', { ...RESULT, code, pupil: 9, why: ' ' });
    await send('results', { ...RESULT, code, pupil: 8 });
    await new Promise((ok) => setTimeout(ok, 200));
    assert.deepEqual(heard.map((h) => [h.url, h.key, h.model, h.reasoning_effort]), Array(2).fill(['/v1/chat/completions', 'Bearer other-key', 'other-model', undefined]));
    assert.ok(JSON.stringify(heard[0].messages).includes(RESULT.why));
  } finally {
    other.stop();
    provider.close();
  }
});
