// The server is started for real, in the two ways it is used: on the classroom PC and behind a proxy.

import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { after, before, test } from 'node:test';
import { promisify } from 'node:util';
import { parse } from '@cdktf/hcl2json';
import { startServer } from '../measure/browser.js';

let server;
let room;
const post = (path, body, headers = {}) => fetch(`${server.url}/api/${path}`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
const mine = () => ({ 'x-room': room.room, 'x-owner': room.owner });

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

test('what needs a right is refused without it', async () => {
  const lab = { type: 'dilution', product: 'CuSO4', stock_c: 0.5, target_c: 0.1, final_mL: 100 };
  assert.equal((await post('labs', { lab })).status, 403);
  assert.equal((await post('labs', { lab }, { 'x-teacher-pin': '000000' })).status, 403);
  assert.equal((await post('labs', { lab }, { 'x-teacher-pin': '424242' })).status, 200);
  assert.equal((await post('labs', { lab: { ...lab, target_c: 9 } }, { 'x-teacher-pin': '424242' })).status, 422);
  for (const path of ['explain', 'attempts', 'next', 'reaction', 'scan']) assert.equal((await post(path, {})).status, 403, path);
  assert.equal((await post('explain', {}, { 'x-room': room.room, 'x-owner': room.secret })).status, 403, 'the secret of the phones is not the right of the screen');
});

test('without any account, the recorded answers work', async () => {
  const scan = await (await post('scan', { sample: 'titration-fr' }, mine())).json();
  assert.deepEqual([scan.recorded, scan.lab?.type, scan.lab?.analyte.product], [true, 'titration', 'HCl']);
  const reaction = await (await post('reaction', { a: 'copper(II) sulfate', b: 'sodium hydroxide' }, mine())).json();
  assert.deepEqual([reaction.recorded, reaction.known], [true, true]);
  assert.equal((await post('reaction', { a: 'x', b: 'y' }, mine())).status, 503);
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

test('another AI provider can replace MaaS, and never receives the key of MaaS', async () => {
  const heard = [];
  const provider = createServer((request, response) => {
    let body = '';
    request.on('data', (d) => (body += d));
    request.on('end', () => {
      heard.push({ url: request.url, key: request.headers.authorization, ...JSON.parse(body) });
      response.setHeader('content-type', 'application/json');
      response.end(JSON.stringify({ choices: [{ message: { content: 'A splash can hurt your eyes for life.' } }], usage: { prompt_tokens: 9, completion_tokens: 9 } }));
    });
  });
  await new Promise((ok) => provider.listen(0, '127.0.0.1', ok));
  const other = await startServer({ AI_MODE: 'api', AI_URL: `http://127.0.0.1:${provider.address().port}/v1`, AI_KEY: 'other-key', AI_MODEL: 'other-model', MAAS_API_KEY: 'maas-key', MAAS_MODEL: 'maas-model' });
  try {
    const { room: code, owner } = await (await fetch(`${other.url}/api/rooms`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })).json();
    const answer = await (await fetch(`${other.url}/api/explain`, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-room': code, 'x-owner': owner },
      body: JSON.stringify({ mistake: { code: 'NO_GOGGLES' }, lab: { type: 'dilution', product: 'CuSO4', stock_c: 0.5, target_c: 0.1, final_mL: 100 }, lang: 'en' }),
    })).json();
    assert.match(JSON.stringify(answer), /splash can hurt/);
    assert.deepEqual(heard.map((h) => [h.url, h.key, h.model, h.reasoning_effort]), [['/v1/chat/completions', 'Bearer other-key', 'other-model', undefined]]);
  } finally {
    other.stop();
    provider.close();
  }
});
