// The database of the cloud. MySQL needs a real server: TEST_DATABASE_URL=mysql://user@host:port/base npm test

import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { test } from 'node:test';
import { Rooms, newCode } from '../server/rooms.js';
import { Store } from '../server/store.js';

test('a screen open all day keeps its room, an abandoned room is forgotten', () => {
  const rooms = new Rooms();
  const open = rooms.create();
  rooms.create();
  const socket = Object.assign(new EventEmitter(), { readyState: 1, OPEN: 1, send() {}, close() {}, terminate() {} });
  rooms.connect(socket, '10.0.0.2');
  socket.emit('message', JSON.stringify({ type: 'screen', room: open.room, owner: open.owner }), false);
  assert.equal(rooms.size, 2);
  for (let h = 1; h <= 8; h++) rooms.sweep(Date.now() + h * 3600000);
  assert.equal(rooms.size, 1);
  socket.emit('close');
});

const url = process.env.TEST_DATABASE_URL;

async function answersOf(store) {
  const [code, other] = [newCode(), newCode()];
  const lab = { type: 'titration', analyte: { product: 'HCl', c: 0.08, mL: 20 } };
  const opened = [await store.addClass({ code, lock: 'ab12', lab }), await store.addClass({ code, lock: 'zz', lab }), await store.addClass({ code: other, lock: 'cd', lab })];
  const n = await store.addResult(code, { pupil: 7, taken: 19.02, side: 'low', why: 'المحلول أصبح مخففا', idea: null, mistakes: ['SPILL'] });
  await store.addResult(code, { pupil: 3, taken: null, side: null, why: '', idea: null, mistakes: [] });
  await store.addResult(other, { pupil: 1, taken: 20, side: 'high', why: 'x', idea: null, mistakes: [] });
  await store.setIdea(n, 'dilution');
  const answers = { opened, found: await store.classOf(code), missing: await store.classOf('NOTHIN'), results: await store.results(code), old: await store.forgetOld() };
  await store.close();
  return answers;
}

test('a class keeps its results in the order of arrival, and the idea of a sentence comes later', async () => {
  const { opened, found, missing, results, old } = await answersOf(new Store(':memory:'));
  assert.deepEqual([opened, found.lock, found.lab.analyte.c, missing, old], [[true, false, true], 'ab12', 0.08, null, 0]);
  assert.deepEqual(results, [
    { pupil: 7, taken: 19.02, side: 'low', why: 'المحلول أصبح مخففا', idea: 'dilution', mistakes: ['SPILL'] },
    { pupil: 3, taken: null, side: null, why: '', idea: null, mistakes: [] },
  ]);
});

test('MySQL gives the same answers as SQLite', { skip: !url && 'TEST_DATABASE_URL is not set' }, async () => {
  const { MysqlStore } = await import('../server/store-mysql.js');
  assert.deepEqual(await answersOf(await MysqlStore.open(url)), await answersOf(new Store(':memory:')));
});
