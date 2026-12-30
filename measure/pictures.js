// Makes the figures of the documents: phone and screen side by side, a paper sheet that becomes a lab,
// and the chart of the AI alone. The four labs are photographed by whole.js --pictures.

import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, sleep, startServer } from './browser.js';
import { openPair, pointAt, touch } from './drive.js';

const image = (file, style) => `<img style="display:block;${style}" src="data:image/${file.endsWith('.png') ? 'png' : 'jpeg'};base64,${readFileSync(file, 'base64')}">`;
const raw = mkdtempSync(join(tmpdir(), 'hand-lab-pictures-'));
const server = await startServer({ AI_MODE: 'replay' });
const browser = await launch();
try {
  await Promise.all([phoneAndScreen(), sheetToLab(), aiAlone()]);
} finally {
  await browser.close();
  server.stop();
  rmSync(raw, { recursive: true, force: true });
}

// One figure: some HTML on a white page.
async function figure(name, w, h, html) {
  const page = await browser.page('about:blank', { w, h });
  await page.run(`document.body.style.cssText = 'margin:0;background:#fff;font:26px "Segoe UI",Arial,sans-serif;color:#191919'; document.body.innerHTML = ${JSON.stringify(html)}`);
  await page.until('[...document.images].every((i) => i.complete && i.naturalWidth)');
  await page.shot(`docs/images/${name}.png`);
  await page.close();
}

// The bottle is held and tilted, without goggles.
async function phoneAndScreen() {
  const { screen, hand } = await openPair(browser, server, { lab: 'titration-hcl' });
  await hand.until(`handLine.path === 'direct'`);
  await screen.run('labScreen.scene.light = true');
  const x = await screen.run(`[...labScreen.bench.items.values()].find((i) => i.kind === 'bottle').x`);
  const move = async (dx, y, tilt, ms) => {
    for (const end = Date.now() + ms; Date.now() < end; await sleep(16)) await hand.run(pointAt(x + dx, y, tilt));
  };
  await move(0, 10, 0, 900);
  await touch(hand, true);
  await move(0, 26, 0, 900);
  await move(1, 28, 40, 900);
  await Promise.all([hand.shot(join(raw, 'hand.png')), screen.shot(join(raw, 'screen.png'))]);
  const [h, gap] = [900, 40];
  await figure('phone-and-screen', 450 + gap + 1600, h, `<div style="display:flex;gap:${gap}px">${image(join(raw, 'hand.png'), `width:450px;height:${h}px;border-radius:24px`)}${image(join(raw, 'screen.png'), `width:1600px;height:${h}px`)}</div>`);
  console.log('phone and screen', hand.errors, screen.errors);
}

async function sheetToLab() {
  const rows = await Promise.all([['titration-fr', 'fr'], ['titration-ar', 'ar']].map(async ([name, lang]) => {
    const screen = await browser.page(`${server.url}/screen/?lang=${lang}`);
    await screen.until(`window.labScreen?.line && document.querySelector('#samples img[alt="${name}"]')`);
    await sleep(500);
    await screen.run(`document.querySelector('#samples img[alt="${name}"]').closest('button').click()`);
    await screen.until(`!document.querySelector('#draft').hidden`);
    await sleep(400);
    await screen.shot(join(raw, `${name}.png`));
    console.log(name, screen.errors);
    const side = lang === 'ar' ? 'right' : 'left';
    return `${image(`samples/${name}.jpg`, 'width:560px;height:420px;object-fit:cover;object-position:top')}<div style="width:640px;height:420px;overflow:hidden">${image(join(raw, `${name}.png`), `width:1600px;height:900px;object-fit:none;${side === 'right' ? 'margin-left:-960px' : ''}`)}</div>`;
  }));
  await figure('sheet-to-lab', 1280, 890, `<div style="display:grid;grid-template-columns:560px 640px;gap:30px 60px;padding:10px">${rows.join('')}</div>`);
}

async function aiAlone() {
  const { rows } = JSON.parse(readFileSync('measure/results/ai-alone.json', 'utf8'));
  const at = (pH) => 90 + pH * 60;
  const up = (pH) => 900 - pH * 60;
  const worst = rows.reduce((a, b) => (b.gap > a.gap ? b : a));
  const ticks = [0, 2, 4, 6, 8, 10, 12, 14];
  await figure('ai-alone', 960, 990, `<svg viewBox="0 0 960 990" width="960" height="990" font-family="Segoe UI, Arial" font-size="24">
    ${ticks.map((t) => `<path d="M${at(t)} ${up(0)}V${up(14)}M${at(0)} ${up(t)}H${at(14)}" stroke="#e6e6e6" stroke-width="2"/><text x="${at(t)}" y="932" text-anchor="middle" fill="#666">${t}</text><text x="74" y="${up(t) + 8}" text-anchor="end" fill="#666">${t}</text>`).join('')}
    <path d="M${at(0)} ${up(0)}L${at(14)} ${up(14)}" stroke="#666" stroke-width="3"/>
    <text transform="translate(${at(9)} ${up(9) - 14}) rotate(-45)" text-anchor="middle" fill="#666">right answer</text>
    <path d="M${at(worst.exact)} ${up(worst.ai)}L${at(10.6)} ${up(1.55)}" stroke="#666" stroke-width="2"/>
    ${rows.map((r) => `<circle cx="${at(r.exact)}" cy="${up(r.ai)}" r="10" fill="#257de0" stroke="#fff" stroke-width="3"/>`).join('')}
    <text x="${at(7.8)}" y="${up(1.1)}" fill="#191919">Largest error: the pH is ${worst.exact.toFixed(1)},</text><text x="${at(7.8)}" y="${up(0.6)}" fill="#191919">the AI says ${worst.ai.toFixed(1)}.</text>
    <text x="${at(7)}" y="974" text-anchor="middle" fill="#191919">exact pH of the mixture</text>
    <text transform="translate(30 ${up(7)}) rotate(-90)" text-anchor="middle" fill="#191919">pH given by the AI alone</text></svg>`);
}
