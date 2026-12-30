// The two cloud services. Redis is played here by a small server that speaks its protocol.
// MySQL needs a real one: TEST_DATABASE_URL=mysql://user@host:port/base npm test

import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import net from 'node:net';
import { test } from 'node:test';
import { sleep, startServer } from '../measure/browser.js';
import { Rooms } from '../server/rooms.js';
import { Store } from '../server/store.js';

async function fakeRedis() {
  const hash = new Map();
  const seen = [];
  const server = net.createServer((socket) => {
    let text = '';
    socket.on('error', () => {});
    socket.on('data', (data) => {
      text += data;
      for (;;) {
        const head = /^\*(\d+)\r\n/.exec(text);
        if (!head) return;
        let at = head[0].length;
        const words = [];
        for (let i = 0; i < Number(head[1]); i++) {
          const size = /^\$(\d+)\r\n/.exec(text.slice(at));
          if (!size || text.length < at + size[0].length + Number(size[1]) + 2) return;
          at += size[0].length;
          words.push(text.slice(at, at + Number(size[1])));
          at += Number(size[1]) + 2;
        }
        text = text.slice(at);
        const name = words[0].toUpperCase();
        seen.push(name);
        const bulk = (s) => `$${Buffer.byteLength(s)}\r\n${s}\r\n`;
        if (name === 'HSET') socket.write(`:${hash.has(words[2]) ? 0 : 1}\r\n`, () => {}), hash.set(words[2], words[3]);
        else if (name === 'HDEL') socket.write(`:${hash.delete(words[2]) ? 1 : 0}\r\n`);
        else if (name === 'HGETALL') socket.write(`%${hash.size}\r\n${[...hash].flat().map(bulk).join('')}`);
        else socket.write('+OK\r\n');
      }
    });
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const sockets = new Set();
  server.on('connection', (s) => sockets.add(s));
  return { url: `redis://127.0.0.1:${server.address().port}`, hash, seen, close: () => (sockets.forEach((s) => s.destroy()), server.close()) };
}

const hello = (server, message) => new Promise((ok) => {
  const ws = new WebSocket(`${server.url.replace('http', 'ws')}/ws`, { headers: { origin: server.url } });
  ws.onopen = () => ws.send(JSON.stringify(message));
  ws.onmessage = ({ data }) => (ws.close(), ok(JSON.parse(data)));
  ws.onclose = ({ code }) => ok({ closed: code });
});

test('with Redis, a class finds its room and its hands again after a restart of the server', async (t) => {
  const redis = await fakeRedis();
  t.after(redis.close);
  const first = await startServer({ REDIS_URL: redis.url });
  const room = await (await fetch(`${first.url}/api/rooms`, { method: 'POST' })).json();
  const seat = await hello(first, { type: 'hand', room: room.room, secret: room.secret });
  assert.equal(seat.seat, 1);
  while (!redis.hash.get(room.room).includes(seat.resume)) await sleep(10);
  first.stop();

  const second = await startServer({ REDIS_URL: redis.url });
  try {
    const again = await hello(second, { type: 'hand', room: room.room, secret: room.secret, resume: seat.resume });
    assert.deepEqual([again.type, again.seat, again.resume], ['seat', 1, seat.resume]);
    assert.equal((await hello(second, { type: 'screen', room: room.room, owner: room.owner })).type, 'ready');
    assert.equal((await hello(second, { type: 'hand', room: room.room, secret: 'wrong' })).closed, 4001);
    assert.equal((await (await fetch(`${second.url}/api/health`)).json()).rooms_in, 'redis');
  } finally {
    second.stop();
  }
});

test('a class open all day is kept, an abandoned room is forgotten', () => {
  const kept = new Map();
  const memory = { save: (room) => kept.set(room.code, structuredClone(room)), forget: (code) => kept.delete(code) };
  const rooms = new Rooms({ memory });
  const [open, empty] = [rooms.create(), rooms.create()];
  const socket = Object.assign(new EventEmitter(), { readyState: 1, OPEN: 1, send() {}, close() {}, terminate() {} });
  rooms.connect(socket, '10.0.0.2');
  socket.emit('message', JSON.stringify({ type: 'screen', room: open.room, owner: open.owner }), false);
  const hour = 3600000;
  for (let h = 1; h <= 8; h++) rooms.sweep(Date.now() + h * hour);
  assert.deepEqual([...kept.keys()], [open.room]);
  assert.ok(kept.get(open.room).used > Date.now() + 5 * hour);
  assert.equal(rooms.owned(empty.room, empty.owner), null);
  socket.emit('close');
});

const url = process.env.TEST_DATABASE_URL;

test('MySQL gives the same answers as SQLite', { skip: !url && 'TEST_DATABASE_URL is not set' }, async () => {
  const { MysqlStore } = await import('../server/store-mysql.js');
  const stores = [new Store(':memory:'), await MysqlStore.open(url)];
  const room = String(Date.now()).slice(-6);
  const answers = [];
  for (const store of stores) {
    const before = (await store.labs()).length;
    const id = await store.addLab({ type: 'mix', a: { name: { ar: 'كبريتات النحاس' } } }, 'sheet');
    for (let i = 0; i < 7; i++) await store.addAttempt({ room, seat: 'seat-1', lab: 'titration-hcl', mistakes: [{ code: `M${i}` }], seconds: 60 + i });
    await store.addAttempt({ room, seat: 'seat-2', lab: 'titration-hcl', mistakes: [{ code: 'OTHER' }], seconds: 5 });
    const labs = await store.labs();
    answers.push({
      added: labs.length - before,
      saved: labs.find((l) => l.id === id).lab,
      book: labs.filter((l) => l.source === 'book').map((l) => l.id),
      history: await store.history(room, 'seat-1'),
      old: await store.forgetOld(),
    });
    await store.close();
  }
  assert.deepEqual(answers[1], answers[0]);
  assert.deepEqual(answers[0].history.map((m) => m.code), ['M2', 'M3', 'M4', 'M5', 'M6']);
});
