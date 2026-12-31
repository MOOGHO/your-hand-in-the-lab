// Films the 3D hand image by image, with a known gesture, and keeps the 21 points that MediaPipe sees.
// The gestures are taken, turned and let go at several speeds. Usage: node measure/camera-points.js out.json [images per second]

import { writeFile } from 'node:fs/promises';
import { launch, startServer } from './browser.js';
import { openStudio } from './film/studio.js';

const studio = await openStudio();
const server = await startServer();
const browser = await launch({ args: ['--ignore-gpu-blocklist', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : [])] });

async function record({ seed, fps, look }) {
  const page = await browser.page('about:blank', { w: 640, h: 480 });
  await page.call('Page.setBypassCSP', { enabled: true });
  await page.call('Page.navigate', { url: `${server.url}/screen/?lang=en` });
  await page.until('window.labScreen?.frames > 2');
  const images = await page.run(`Promise.all([import('${studio.url}/film.js'), import('/shared/bot.js')]).then(async ([{ studio }, { random }]) => {
    const { wanted, draw, canvas } = await studio(${JSON.stringify(look)});
    const rnd = random(${seed});
    const eye = new Worker('/eye.js');
    const answer = () => new Promise((ok) => { eye.onmessage = ({ data }) => ok(data); });
    await answer();
    const out = [];
    let t = 0;
    let trial = -1;
    // Goes to "to" in "seconds", with a smooth start and a smooth stop.
    async function go(to, seconds) {
      const from = { ...wanted };
      const n = Math.max(1, Math.round(seconds * ${fps}));
      for (let i = 1; i <= n; i++) {
        const k = (1 - Math.cos((Math.PI * i) / n)) / 2;
        for (const key of Object.keys(to)) wanted[key] = key === 'closed' ? to[key] : from[key] + (to[key] - from[key]) * k;
        draw(1 / ${fps});
        const image = await createImageBitmap(canvas);
        eye.postMessage(image, [image]);
        const { found: [points] } = await answer();
        t += 1000 / ${fps};
        out.push({ t: Math.round(t), trial, ...Object.fromEntries(Object.entries(wanted).map(([k, v]) => [k, Number(v.toFixed(3))])), points: points?.map((p) => p.map((v) => Number(v.toFixed(4)))) ?? null });
      }
    }
    // The setting of the hand needs ten steady images.
    await go({ x: 0, y: 0 }, Math.max(1.2, ${14 / fps}));
    await go({ closed: 1 }, Math.max(1.2, ${14 / fps}));
    await go({ closed: 0 }, 0.6);
    const place = () => ({ x: rnd() * 1.7 - 0.85, y: rnd() * 1.7 - 0.95 });
    for (const roll of [25, 45, 60, 80]) for (const seconds of [0.22, 0.4, 0.8]) {
      trial++;
      await go(place(), 0.5);
      await go({ closed: 1 }, 0.5);
      await go(place(), 0.5);
      await go({ roll }, seconds);
      await go({}, 0.3);
      await go({ roll: 0 }, seconds);
      await go({}, 0.2);
      await go({ closed: 0 }, 0.5);
    }
    return out;
  })`);
  await page.close();
  return { seed, fps, look, images };
}

try {
  const films = await Promise.all([
    { seed: 1, fps: 25, look: {} },
    { seed: 2, fps: 12, look: { skin: 0x5a3825, light: 0.7 } },
    { seed: 3, fps: 12, look: { skin: 0xe0b090 } },
  ].map((film) => record({ ...film, fps: Number(process.argv[3] ?? film.fps) })));
  await writeFile(process.argv[2], JSON.stringify(films));
  for (const { seed, fps, images } of films) console.log(`film ${seed}: ${images.length} images, ${fps} per second, hand seen in ${images.filter((i) => i.points).length}`);
} finally {
  await browser.close();
  server.stop();
  studio.close();
}
