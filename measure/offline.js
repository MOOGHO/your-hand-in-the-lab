// Cora without Internet: the page is opened once, the server is stopped, then the page is opened again and played with the camera.
// A class too: the network falls during the lab, and the result leaves when it comes back.

import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, sleep, startServer } from './browser.js';
import { SIXTY } from './drive.js';

const env = { HTTP_PORT: 18777, PORT: 21777, DATABASE: join(mkdtempSync(join(tmpdir(), 'cora-')), 'classes.db') };
const url = `http://localhost:${env.HTTP_PORT}`;
const PIN = { 'x-teacher-pin': '424242' };
const post = async (path, body, headers) => (await fetch(`${url}/api/${path}`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) })).json();

let server = await startServer(env);
const browser = await launch({ args: ['--ignore-gpu-blocklist', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : []), '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
try {
  const phone = { w: 844, h: 390, mobile: true, before: SIXTY };
  const first = await browser.page(`${url}/screen/?lang=en&lab=titration-hcl`, phone);
  await first.until('navigator.serviceWorker.controller', 15000);
  await first.run(`document.querySelector('#use-camera').click()`);
  await first.until('labScreen.camera?.times.length > 2', 40000);
  await sleep(1500);
  await first.close();

  const { code, key } = await post('classes', { lab: (await import('../shared/labs.js')).LABS[0].lab }, PIN);
  const pupil = await browser.page(`${url}/screen/?lang=en&class=${code}`, phone);
  await pupil.until(`!document.querySelector('#number').hidden`);
  await pupil.run(`document.querySelector('#pupil').pupil.value = 7; document.querySelector('#pupil').requestSubmit()`);
  await pupil.until('labScreen.lab');

  server.stop();
  await sleep(800);
  const second = await browser.page(`${url}/screen/?lang=en&lab=titration-hcl`, phone);
  await second.until('window.labScreen?.frames > 5', 20000);
  await second.run(`document.querySelector('#use-camera').click()`);
  await second.until('labScreen.camera?.times.length > 2', 40000);
  console.log('without a server: the page opens, and the eye of the camera works');
  await second.close();

  await pupil.run(`document.querySelector('#finish').click(); for (const [id, v] of [['said', 20], ['reading', 12], ['found', 0.06]]) document.getElementById(id).value = v; document.querySelector('#ask').requestSubmit()`);
  await pupil.run(`document.querySelector('#why').requestSubmit()`);
  await pupil.until('labScreen.played.sent === "waits"');
  console.log('class:', await pupil.run(`document.querySelector('#sent').textContent`));
  server = await startServer(env);
  await pupil.run(`dispatchEvent(new Event('online'))`);
  await pupil.until('labScreen.played.sent === "sent"');
  const { results } = await post('report', { code, key });
  assert.deepEqual(results.map((r) => [r.pupil, r.found]), [[7, 0.06]]);
  assert.equal(await pupil.run('localStorage.waiting'), '[]');
  console.log('the network is back:', await pupil.run(`document.querySelector('#sent').textContent`));
} finally {
  await browser.close();
  server.stop();
}
