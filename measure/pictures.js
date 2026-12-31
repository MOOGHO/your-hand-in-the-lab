// Makes the figures of the documents. The two pages with the filmed hand are photographed by camera.js --pictures.
// With AI_MODE=ollama or maas, the AI sorts the reasons of the imitated class. Without a model, they stay unsorted.

import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, sleep, startServer } from './browser.js';
import { answer, openPair, pointAt, touch } from './drive.js';
import { play } from '../shared/bot.js';
import { flaskOf } from '../shared/class.js';
import { LABS } from '../shared/labs.js';

const image = (file, style) => `<img style="display:block;${style}" src="data:image/${file.endsWith('.png') ? 'png' : 'jpeg'};base64,${readFileSync(file, 'base64')}">`;
const raw = mkdtempSync(join(tmpdir(), 'hand-lab-pictures-'));
const server = await startServer({ AI_MODE: process.env.AI_MODE ?? 'replay' });
const browser = await launch();
const lab = LABS[0].lab;
try {
  await Promise.all([phoneAndScreen(), sheetToClass(), aiAlone(), architecture(), student()]);
  await teacher();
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

// A part of a page, from the top of one element to the bottom of another.
async function part(page, from, to, name) {
  const clip = await page.run(`(() => { const [a, b] = ['${from}', '${to}'].map((q) => document.querySelector(q).getBoundingClientRect()); return { x: Math.max(0, a.left - 20), y: Math.max(0, a.top - 16), width: Math.max(a.width, b.width) + 40, height: b.bottom - a.top + 32, scale: 1.5 }; })()`);
  const { data } = await page.call('Page.captureScreenshot', { clip, captureBeyondViewport: true });
  writeFileSync(`docs/images/${name}.png`, Buffer.from(data, 'base64'));
}

async function post(path, body, headers = {}) {
  const answer = await fetch(`${server.url}/api/${path}`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
  return answer.json();
}

// The photo of an Arabic sheet, and the form of the teacher filled with what the AI has read.
async function sheetToClass() {
  const page = await browser.page(`${server.url}/teacher/`, { w: 640, h: 760, before: `localStorage.lang = 'en'` });
  await page.until(`document.querySelector('#samples img[alt="titration-ar"]')`);
  await page.run(`document.querySelector('#opening').pin.value = '424242'; document.querySelector('#samples img[alt="titration-ar"]').closest('button').click()`);
  await page.until(`document.querySelector('#opening').lab.value === 'sheet'`, 40000);
  await sleep(400);
  await page.shot(join(raw, 'form.png'));
  console.log('sheet', page.errors);
  await figure('sheet-to-class', 1180, 760, `<div style="display:flex;gap:40px">${image('samples/titration-ar.jpg', 'width:500px;height:760px;object-fit:contain')}${image(join(raw, 'form.png'), 'width:640px;height:760px')}</div>`);
}

// One pupil takes 19 mL, closes the tap 0.8 mL too late, and finds almost the right concentration.
async function student() {
  const page = await browser.page(`${server.url}/screen/?lang=en&lab=titration-hcl`, { w: 1000, h: 640 });
  await page.until('window.labScreen?.lab');
  await page.run(`import('/shared/bot.js').then(({ Student }) => { const s = new Student(labScreen.bench, { seed: 2, plan: { extra_mL: 0.8, wrongVolume_mL: -1 } }); while (!s.done) labScreen.bench.step(1 / 60, [s.next()]); })`);
  await page.run(`document.querySelector('#finish').click()`);
  await answer(page, { side: 'low', why: 'more liquid makes it weaker' });
  await sleep(500);
  await page.shot('docs/images/student-report.png');
  console.log('student', page.errors);
}

// A class of 18 imitated pupils. Four of them do a second titration.
async function teacher() {
  const { code, key } = await post('classes', { lab }, { 'x-teacher-pin': '424242' });
  const plans = [{}, {}, {}, { extra_mL: 0.9, side: 'low', why: 'there is more liquid so it is weaker' }, { extra_mL: 1.3, side: 'high', why: 'we count more base so more acid' }, { extra_mL: 1.6, side: 'low', why: 'it dilutes the solution' }, { extra_mL: 1.1, side: 'same', why: 'the colour had already changed' },
    { extra_mL: 0.8, wrongVolume_mL: -1, side: 'low', why: 'i dont know' }, { wrongVolume_mL: -1.4, side: 'high', why: 'you divide by a volume' }, { misread_mL: 1, side: 'high', why: 'n = c x V and V is too big' }, { misread_mL: 1, noGoggles: true, side: 'low', why: 'V is at the bottom of the formula' },
    { sums: 1.25 }, { extra_mL: 1.2 }, { missing_mL: 1, side: 'low', why: 'the acid was not all used up' }, {}, { fromBottle: true }, { noIndicator: true, extra_mL: 2, side: 'high', why: 'too much base' }, {}];
  const send = async (pupil, turn, { sums = 1, side = 'high', why = '', ...plan }) => {
    const own = flaskOf(lab, code, pupil, turn);
    const { result: r, mistakes, seconds } = play(own, { seed: pupil + 50 * turn, plan });
    const reading = Math.round((r.added_mL + (plan.misread_mL ?? 0)) * 20) / 20;
    await post('results', { code, pupil, turn: r.turn_mL, taken: r.taken_mL, said: 20, added: r.added_mL, late: r.late_mL, reading, found: Number((((own.titrant.c * reading) / 20) * sums).toPrecision(3)), mistakes: mistakes.map((m) => m.code), seconds, side, why, lang: 'en' });
  };
  for (const [i, plan] of plans.entries()) await send(i + 1, 1, plan);
  for (const pupil of [4, 5, 6, 8]) await send(pupil, 2, pupil === 6 ? { extra_mL: 0.9 } : {});
  if (process.env.AI_MODE) await sleep(15000);
  const page = await browser.page(`${server.url}/teacher/#${code}.${key}`, { w: 900, h: 2600, before: `localStorage.lang = 'en'` });
  await page.until(`document.querySelectorAll('#students tr').length > 5`);
  await sleep(500);
  await part(page, '#headline', '#whys', 'teacher-page');
  await part(page, '#sheet', '#answers', 'teacher-exercises');
  await page.run(`[...document.querySelectorAll('#numbers button')].find((b) => b.textContent === '8').click()`);
  await part(page, '#pages', '#pages', 'pupil-sheet');
  await part(page, '#students', '#students', 'teacher-pupils');
  console.log('teacher', page.errors);
}

async function architecture() {
  const zone = (x, w, title, colour) => `<rect x="${x}" y="10" width="${w}" height="720" fill="${colour}" stroke="#9aa5ad"/><text x="${x + 20}" y="48" font-size="26" font-weight="600">${title}</text>`;
  const box = (x, y, w, h, title, lines, dash = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff" stroke="#1f2a30" stroke-width="2" stroke-dasharray="${dash}"/><text x="${x + 18}" y="${y + 36}" font-size="23" font-weight="600">${title}</text>${lines.map((l, i) => `<text x="${x + 18}" y="${y + 68 + i * 28}" font-size="20" fill="#33424b">${l}</text>`).join('')}`;
  const link = (d, x, y, lines) => `<path d="${d}" fill="none" stroke="#1f2a30" stroke-width="2.5" marker-end="url(#end)" marker-start="url(#end)"/>${lines.map((l, i) => `<text x="${x}" y="${y + i * 24}" font-size="19" fill="#33424b">${l}</text>`).join('')}`;
  await figure('architecture', 1400, 740, `<svg viewBox="0 0 1400 740" width="1400" height="740" font-family="Segoe UI, Arial" fill="#191919"><defs><marker id="end" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#1f2a30"/></marker></defs>
    ${zone(10, 640, 'School', '#f2f4f5')}${zone(860, 530, 'Huawei Cloud', '#fbeeee')}
    ${box(40, 75, 580, 262, 'Device of the pupil: phone or classroom PC', ['The camera image stays on this device.', 'MediaPipe finds the hands, 21 points for each.', 'The bench computes volumes, pH and colours.', 'The page finds the price of each gesture.', '', 'The pupil answers: how much, which way, why?'])}
    ${box(40, 420, 580, 122, 'Page of the teacher', ['Opens the class, by hand or with a photo of the sheet.', 'Shows gestures, notions, reasons, and the exercises.'])}
    ${box(40, 595, 580, 112, 'No camera on the screen?', ['A phone becomes the hand, directly by WebRTC,', 'or through the server.'], '8 6')}
    ${box(890, 75, 470, 232, 'ECS: one Node.js server', ['HTTPS address of the pages', 'Classes, numbers and results', 'Checks every value that it receives', 'Checks every answer of the AI', 'Deletes the results after 90 days'])}
    ${box(890, 370, 470, 122, 'MaaS: DeepSeek V4.1 Flash', ['Reads the paper sheet of the teacher.', 'Sorts the free reasons of the pupils by idea.'])}
    ${box(890, 555, 225, 122, 'OBS', ['Copies of', 'the database'])}${box(1135, 555, 225, 122, 'RDS for MySQL', ['For a network', 'of schools'], '8 6')}
    ${link('M622 190H888', 664, 122, ['number, volumes,', 'answers: no image,', 'no name'])}${link('M622 480C760 480 740 270 888 270', 664, 520, ['class report,', 'photo of the sheet'])}${link('M1125 309V368', 0, 0, [])}${link('M888 285C868 285 874 616 888 616', 0, 0, [])}
  </svg>`);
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
