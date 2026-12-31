// The camera on an imitated entry-level phone: how many images per second, and after how long can the pupil begin?
// A 3D hand is filmed first, then this film takes the place of the camera, so that filming does not slow the page down.

import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, sleep, startServer } from './browser.js';
import { openStudio } from './film/studio.js';
import { save } from './score.js';

const PC = ['--ignore-gpu-blocklist', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : [])];
const NO_CARD = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const FILM = join(mkdtempSync(join(tmpdir(), 'cora-')), 'hand.mjpeg');
const server = await startServer();

// Eight seconds: the hand opens, closes, then moves.
async function filmHand() {
  const studio = await openStudio();
  const browser = await launch({ args: PC });
  try {
    const page = await browser.page('about:blank', { w: 640, h: 480 });
    await page.call('Page.setBypassCSP', { enabled: true });
    await page.call('Page.navigate', { url: `${server.url}/teacher/` });
    await page.until(`document.readyState === 'complete' && location.pathname === '/teacher/'`);
    const images = await page.run(`(async () => {
      const { studio } = await import('${studio.url}/film.js');
      const set = await studio({ pair: false });
      const canvas = new OffscreenCanvas(640, 480);
      const out = [];
      for (let i = 0; i < 240; i++) {
        const [turn, go] = [(i / 240) * 2 * Math.PI, i < 110 ? 0 : 0.4];
        Object.assign(set.wanted, { x: go * Math.sin(turn), y: go * Math.sin(2 * turn), up: 25, closed: (i > 60 && i < 100) || (i > 130 && Math.floor(i / 20) % 2) ? 1 : 0 });
        set.draw(1 / 30);
        canvas.getContext('2d').drawImage(set.canvas, 0, 0, 640, 480);
        out.push(btoa(String.fromCharCode(...new Uint8Array(await (await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.9 })).arrayBuffer()))));
      }
      return out;
    })()`);
    writeFileSync(FILM, Buffer.concat(images.map((i) => Buffer.from(i, 'base64'))));
  } finally {
    await browser.close();
    studio.close();
  }
}

// visits: the same phone comes back, so it already knows its way.
async function run(name, { args, cpu = 1, visits = ['first visit'] }) {
  const browser = await launch({ width: 844, height: 390, args: [...args, '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${FILM}`] });
  const runs = [];
  try {
    for (const visit of visits) {
      const page = await browser.page(`${server.url}/screen/?lang=en&lab=titration-hcl`, { w: 844, h: 390, mobile: true, cpu });
      await page.until('window.labScreen?.frames > 5', 20000);
      const start = performance.now();
      await page.run(`document.querySelector('#use-camera').click()`);
      const ready = await page.until(`labScreen.camera?.model?.step === 'ready' && labScreen.camera.way?.done !== false`, 25000).then(() => Number(((performance.now() - start) / 1000).toFixed(1)), () => null);
      const now = '({ drawn: labScreen.frames, seen: labScreen.camera.times.length, t: performance.now() })';
      await page.run('labScreen.camera.times.length = 0');
      const a = await page.run(now);
      await sleep(5000);
      const b = await page.run(now);
      const per = (k) => Number(((1000 * (b[k] - a[k])) / (b.t - a.t)).toFixed(1));
      const way = await page.run('labScreen.camera.way && { way: labScreen.camera.way.now, weak: labScreen.camera.way.weak }');
      runs.push({ name, visit, readyAfterSeconds: ready, imagesPerSecond: per('seen'), drawnPerSecond: per('drawn'), ...way, errors: page.errors });
      await page.close();
    }
  } finally {
    await browser.close();
  }
  return runs;
}

let runs;
try {
  await filmHand();
  // One after the other: each one needs the whole PC.
  runs = [
    ...await run('no graphics card', { args: NO_CARD, visits: ['first visit', 'second visit'] }),
    ...await run('graphics card, processor slowed 6 times', { args: PC, cpu: 6 }),
  ];
} finally {
  server.stop();
}
console.log(JSON.stringify(runs, null, 1));
save('phone', { limit: 'phones imitated on a PC, with the screen of a phone and a filmed 3D hand: no real entry-level phone yet', runs });
