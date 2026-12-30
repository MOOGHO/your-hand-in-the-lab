// Images per second of the screen page while a robot student works, on this PC and on imitated slow PCs.

import { launch, sleep, startServer } from './browser.js';
import { save } from './score.js';

const server = await startServer();
async function run(name, { args = [], cpu = 1, w = 1600, h = 900 } = {}) {
  const browser = await launch({ width: w, height: h, args });
  try {
    const page = await browser.page(`${server.url}/screen/?lab=titration-hcl&robot`, { w, h, cpu });
    await page.until('window.labScreen?.frames > 5', 30000);
    // The page watches its own speed for 6 seconds and then removes the shadows if it must.
    await sleep(9500);
    const start = await page.run('({ f: labScreen.frames, t: performance.now() })');
    await sleep(4000);
    const end = await page.run('({ f: labScreen.frames, t: performance.now() })');
    const light = Boolean(await page.run('labScreen.scene.light'));
    const card = await page.run(`(() => { const g = document.createElement('canvas').getContext('webgl'); const e = g.getExtension('WEBGL_debug_renderer_info'); return g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER); })()`);
    return { name, size: `${w} x ${h}`, fps: Math.round(((end.f - start.f) * 1000) / (end.t - start.t)), light, card };
  } finally {
    await browser.close();
  }
}
const runs = [];
try {
  runs.push(await run('this PC, graphics card, 1600 x 900'));
  runs.push(await run('this PC, graphics card, processor slowed 6 times, 1600 x 900', { cpu: 6 }));
  runs.push(await run('no graphics card at all (SwiftShader), 1280 x 720', { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'], w: 1280, h: 720 }));
} finally {
  server.stop();
}
console.log(runs);
save('draw', { limit: 'The slow PCs are imitated. A real PC of a school must still be tried.', runs });
