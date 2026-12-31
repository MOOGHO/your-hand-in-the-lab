// The page of the teacher: open a class, then see which gesture spoiled the results, and print the exercises.

import { homeworkOf, sheetOf } from '/shared/advice.js';
import { LIMIT, LINKS, classReport, flaskOf } from '/shared/class.js';
import { answerOf, ideaOf, isAside, linkName, notionName, questionOf, reasoningOf, shortOf, signed, word } from '/shared/class-words.js';
import { sheetFor } from '/shared/exercises.js';
import { formatNumber, titleOf, ui } from '/shared/i18n.js';
import { LABS } from '/shared/labs.js';
import { LANGUAGES } from '/shared/messages.js';

const $ = (id) => document.getElementById(id);
const element = (tag, text = '', extra = {}) => Object.assign(document.createElement(tag), { textContent: text, ...extra });
const row = (cells, tag = 'td') => {
  const tr = element('tr');
  tr.append(...cells.map((c) => (c instanceof Node ? c : element(tag, c))));
  return tr;
};

let lang = localStorage.lang ?? navigator.language.slice(0, 2);
if (!LANGUAGES[lang]) lang = 'en';
const w = (key, facts) => word(key, lang, facts);
const n = (x) => formatNumber(x, lang);
const percent = (x) => signed(x, lang);
const size = (x) => percent(x).replace('+', '');
const list = (numbers) => numbers.join(', ');

const [code, key] = location.hash.slice(1).split('.');
// The false ideas first: they are what the teacher comes to see.
const IDEAS = ['dilution', 'noEffect', 'reversed', 'unknown', 'right'];
const SAMPLES = ['titration-fr', 'titration-ar'];
const FIELDS = { analyte_name: 'inFlask', analyte_concentration: 'inFlask', analyte_volume: 'inFlask', titrant_name: 'inBurette', titrant_concentration: 'inBurette' };
const state = { labs: LABS.filter((l) => l.lab.type === 'titration'), sheet: null, data: null, seed: 1, slip: null };

async function api(path, body, headers = {}) {
  const response = await fetch(`/api/${path}`, body && { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(data.error), { status: response.status });
  return data;
}

const saved = () => JSON.parse(localStorage.classes ?? '[]');

function words() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.title = $('home').textContent = w('teacher');
  for (const e of document.querySelectorAll('[data-w]')) e.textContent = w(e.dataset.w);
  $('languages').replaceChildren(...Object.entries(LANGUAGES).map(([id, name]) => {
    const b = element('button', name, { onclick: () => {
      lang = localStorage.lang = id;
      words();
    } });
    b.setAttribute('aria-pressed', id === lang);
    return b;
  }));
  const chosen = $('opening').lab.value;
  $('opening').lab.replaceChildren(...state.labs.map(({ id, lab }) => element('option', titleOf(lab, lang), { value: id })));
  if (chosen) $('opening').lab.value = chosen;
  readNote();
  if (state.data) show();
}

// --- A new class -----------------------------------------------------------------

const labOf = () => state.labs.find((l) => l.id === $('opening').lab.value).lab;
$('opening').lab.onchange = () => {
  const { analyte, titrant } = labOf();
  for (const [name, value] of [['c', analyte.c], ['mL', analyte.mL], ['t', titrant.c]]) $('opening')[name].value = value === null ? '' : n(value);
};

// The AI copies what is printed. The teacher corrects the form, and only the form opens a class.
async function scan(body) {
  const { pin } = $('opening');
  if (!pin.reportValidity()) return;
  state.sheet = { waiting: true };
  readNote();
  try {
    const { lab, missing, recorded } = await api('scan', body, { 'x-teacher-pin': pin.value });
    const known = lab?.analyte.product && lab.titrant.product;
    state.sheet = { refused: !known, missing, recorded };
    if (known) {
      state.labs = [{ id: 'sheet', lab }, ...state.labs.filter((l) => l.id !== 'sheet')];
      words();
      $('opening').lab.value = 'sheet';
      $('opening').lab.onchange();
    }
  } catch (error) {
    state.sheet = { failed: error.status === 503 ? 'noAi' : null, message: error.message };
  }
  readNote();
}

function readNote() {
  const s = state.sheet;
  if (!s) return;
  const names = [...new Set((s.missing ?? []).map((m) => w(FIELDS[m])))];
  $('read').textContent = s.waiting ? w('readingSheet') : s.failed !== undefined ? (s.failed ? w(s.failed) : s.message) : s.refused ? w('sheetRefused')
    : `${names.length ? w('sheetRead', { list: list(names) }) : w('sheetFull')}${s.recorded ? ` (${w('recorded')})` : ''}`;
}

// A phone photo is 3 to 8 MB. 1600 pixels are enough to read a sheet.
$('photo').onchange = async (e) => {
  const [file] = e.target.files;
  if (!file) return;
  const picture = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(picture.width, picture.height));
  const canvas = Object.assign(document.createElement('canvas'), { width: picture.width * scale, height: picture.height * scale });
  canvas.getContext('2d').drawImage(picture, 0, 0, canvas.width, canvas.height);
  e.target.value = '';
  scan({ image: canvas.toDataURL('image/jpeg', 0.85).split(',')[1] });
};

$('opening').onsubmit = async (e) => {
  e.preventDefault();
  const form = e.target;
  const lab = structuredClone(labOf());
  const typed = (name) => Number.parseFloat(form[name].value.replace(',', '.'));
  Object.assign(lab.analyte, { c: typed('c'), mL: typed('mL') });
  lab.titrant.c = typed('t');
  try {
    const made = await api('classes', { lab }, { 'x-teacher-pin': form.pin.value });
    localStorage.classes = JSON.stringify([{ ...made, title: titleOf(lab, lang), date: new Date().toISOString().slice(0, 10) }, ...saved()].slice(0, 12));
    location.hash = `${made.code}.${made.key}`;
  } catch (error) {
    $('refused').textContent = error.message;
  }
};
addEventListener('hashchange', () => location.reload());

function opening() {
  $('new').hidden = false;
  words();
  $('opening').lab.onchange();
  $('samples').replaceChildren(...SAMPLES.map((sample) => {
    const b = element('button', '', { type: 'button', onclick: () => scan({ sample }) });
    b.append(Object.assign(new Image(), { src: `/samples/${sample}.jpg`, alt: sample }));
    return b;
  }));
  $('mine').hidden = !saved().length;
  $('mine').querySelector('ul').replaceChildren(...saved().map((c) => {
    const li = element('li');
    li.append(element('a', `${c.code}, ${c.title}, ${c.date}`, { href: `#${c.code}.${c.key}` }));
    return li;
  }));
}

// --- The results -----------------------------------------------------------------

function show() {
  const { lab, results, links } = state.data;
  $('code').textContent = code;
  $('qr').innerHTML = links[0].qr;
  $('link').textContent = links[0].link;
  // A computer of the room makes its own certificate. A server with a name has a real one.
  $('warning').hidden = !/^https:\/\/[\d.]+:/.test(links[0].link);
  const report = classReport(lab, code, results);
  const { pupils, measured, again } = report;
  document.body.classList.toggle('empty', !pupils.length);
  const [first] = report.links;
  $('headline').textContent = !pupils.length ? w('nobody') : first ? w('startWith', { link: linkName(first.link, lang), n: first.pupils.length, all: measured }) : w('allGood', { limit: LIMIT * 100 });
  $('hidden').textContent = report.hidden.length ? w('hidden', { list: list(report.hidden) }) : '';
  $('again').textContent = again.had ? w('again', { fixed: again.corrected, had: again.had, before: size(again.before), after: size(again.after) }) : '';
  $('figures').hidden = !measured;

  // The gesture stands behind the notion: the teacher teaches the second, and sees the first.
  const most = Math.max(1, ...report.notions.map((l) => l.pupils.length));
  $('notions').querySelector('table').replaceChildren(...report.notions.map(({ link, pupils: those }) => {
    const name = element('th', notionName(link, lang));
    if (LINKS.includes(link)) name.append(element('small', linkName(link, lang)));
    const cell = element('td');
    const bar = element('div', those.length, { className: 'bar' });
    bar.style.width = `${(100 * those.length) / most}%`;
    cell.append(bar, element('small', w(those.length > 1 ? 'numbers' : 'number', { list: list(those) })));
    return row([name, cell]);
  }));
  $('plot').querySelector('div').innerHTML = plot(pupils.filter((p) => p.prices));

  whys(pupils);
  $('students').replaceChildren(
    row([w('student'), w('gap'), ...LINKS.map((l) => linkName(l, lang)), w('second'), w('others')], 'th'),
    ...pupils.map(({ pupil, prices, last, mistakes }) => row([element('th', pupil), prices ? percent(prices.total) : '',
      ...LINKS.map((l) => (prices?.unsure && l === 'tap' ? element('td', w('notMeasured'), { className: 'small' }) : element('td', prices?.wrong.includes(l) ? percent(prices.share[l]) : '', { className: 'wrong' }))),
      last ? percent(last.total) : '', element('td', mistakes.filter(isAside).map((m) => shortOf(m, lang)).join(', '), { className: 'small' })])),
  );
  sheet(report);
  slips(pupils);
}

// The sentences stand under the idea that the AI gave them, so the teacher can check it.
function whys(pupils) {
  const written = pupils.filter((p) => p.why);
  $('whys').hidden = !written.length;
  $('whys').querySelector('p').hidden = !written.some((p) => p.idea);
  const groups = [...IDEAS.map((idea) => [reasoningOf(idea, lang), written.filter((p) => p.idea === idea)]), [w('notSorted'), written.filter((p) => !p.idea)]];
  $('whys').querySelector('dl').replaceChildren(...groups.filter(([, those]) => those.length).flatMap(([name, those]) => [
    element('dt', name),
    ...those.map((p) => {
      const dd = element('dd', '');
      dd.append(element('b', p.pupil), element('span', p.why, { dir: 'auto' }));
      return dd;
    }),
  ]));
}

// Each student is a number on a line; the numbers pile up where the results are the same.
function plot(pupils) {
  const W = 620;
  const top = Math.max(0.1, ...pupils.map((p) => Math.min(0.3, Math.abs(p.prices.total)))) * 1.08;
  const x = (v) => W / 2 + (Math.max(-top, Math.min(top, v)) / top) * (W / 2 - 24);
  const piles = new Map();
  const dots = pupils.map((p) => {
    const slot = Math.round((x(p.prices.total) - W / 2) / 25);
    const level = piles.get(slot) ?? 0;
    piles.set(slot, level + 1);
    return { p, x: W / 2 + slot * 25, level };
  });
  const base = Math.max(1, ...piles.values()) * 25 + 8;
  const step = top > 0.16 ? 0.1 : 0.05;
  const ticks = [];
  for (let v = -Math.floor(top / step) * step; v <= top + 1e-9; v += step) ticks.push(v);
  return `<svg viewBox="0 0 ${W} ${base + 28}" role="img" aria-label="${w('plot')}">
    <rect x="${x(-LIMIT)}" y="0" width="${x(LIMIT) - x(-LIMIT)}" height="${base}" class="band"/>
    <line x1="0" x2="${W}" y1="${base}" y2="${base}"/>
    ${ticks.map((v) => `<text x="${x(v)}" y="${base + 20}">${percent(Math.round(v * 100) / 100)}</text>`).join('')}
    ${dots.map((d) => `<g class="${d.p.prices.hidden ? 'hidden' : ''}"><title>${w('student')} ${d.p.pupil}: ${percent(d.p.prices.total)}</title><circle cx="${d.x}" cy="${base - 13 - d.level * 25}" r="11"/><text x="${d.x}" y="${base - 8.5 - d.level * 25}">${d.p.pupil}</text></g>`).join('')}
  </svg>`;
}

// --- The exercises ---------------------------------------------------------------

// Zero is at the top of a burette, and the liquid is under its level.
function burette(value) {
  const from = Math.floor(value) - 1;
  const y = (v) => 14 + (v - from) * 60;
  const lines = Array.from({ length: 31 }, (_, i) => from + i / 10).map((v, i) => `<line x1="40" x2="${i % 10 ? (i % 5 ? 52 : 58) : 66}" y1="${y(v)}" y2="${y(v)}"/>${i % 10 ? '' : `<text x="32" y="${y(v) + 5}">${Math.round(v)}</text>`}`);
  return `<svg class="burette" viewBox="0 0 92 208" role="img" aria-label="burette"><path class="liquid" d="M40 ${y(value) - 5} Q61 ${y(value) + 5} 82 ${y(value) - 5} V204 H40 Z"/><path d="M40 4 V204 M82 4 V204"/>${lines.join('')}</svg>`;
}

function sheet(report) {
  const exercises = sheetFor(report, state.seed);
  $('questions').replaceChildren(...exercises.map((e) => {
    const li = element('li');
    li.append(element('p', `${questionOf(e, lang)} ${w('explainIt')}`));
    if (e.drawing) li.insertAdjacentHTML('beforeend', burette(e.right));
    return li;
  }));
  $('answers').querySelector('ol').replaceChildren(...exercises.map((e) => {
    const li = element('li');
    const table = element('table');
    table.append(row([element('th', answerOf(e, e.right, lang)), w('rightAnswer')]), ...Object.entries(e.ideas).map(([idea, value]) => row([element('th', answerOf(e, value, lang)), ideaOf(idea, lang)])));
    li.append(table);
    return li;
  }));
}
$('others').onclick = () => {
  state.seed += 10;
  show();
};
$('print').onclick = () => print();

// --- One sheet per student --------------------------------------------------------

function slips(pupils) {
  const known = pupils.filter((p) => p.prices);
  $('slips').hidden = !known.length;
  if (!known.some((p) => p.pupil === state.slip)) state.slip = (known.find((p) => p.prices.wrong.length) ?? known[0])?.pupil;
  const choose = () => {
    [...$('numbers').children].forEach((b) => b.setAttribute('aria-pressed', Number(b.textContent) === state.slip));
    for (const page of $('pages').children) page.classList.toggle('chosen', Number(page.dataset.pupil) === state.slip);
  };
  $('numbers').replaceChildren(...known.map(({ pupil }) => element('button', pupil, { onclick: () => {
    state.slip = pupil;
    choose();
  } })));
  $('pages').replaceChildren(...known.map(slip));
  choose();
}

function slip(p) {
  const { wrong, asides, right, reason, good } = sheetOf(p, lang);
  const page = element('article');
  page.dataset.pupil = p.pupil;
  const own = flaskOf(state.data.lab, code, p.pupil, 1);
  page.append(element('h3', `${w('student')} ${p.pupil}`), element('p', titleOf(state.data.lab, lang)), element('p', `${w('foundTrue', { found: p.found, real: own.analyte.c })} ${w('gap')}${lang === 'fr' ? ' ' : ''}: ${percent(p.prices.total)}`));
  if (p.prices.hidden) page.append(element('p', w('hides'), { className: 'strong' }));
  const advice = (text) => {
    const line = element('p');
    line.append(element('b', w('advice')), ` ${text}`);
    return line;
  };
  if (good) page.append(element('p', ui('perfect', lang), { className: 'strong' }), advice(good));
  if (wrong.length || asides.length || p.prices.unsure) page.append(element('h4', ui('mistakes', lang)));
  const points = element('ul');
  for (const m of wrong) {
    const li = element('li');
    const head = element('p');
    head.append(element('b', `${m.name}, `), element('b', percent(m.gap), { className: 'wrong' }));
    li.append(head, element('p', `${m.fact} ${m.effect}`), advice(m.advice));
    points.append(li);
  }
  if (p.prices.unsure) points.append(element('li', w('unsure')));
  for (const m of asides) {
    const li = element('li');
    li.append(element('p', '', {}), advice(m.advice));
    li.firstChild.append(element('b', m.name));
    points.append(li);
  }
  if (points.children.length) page.append(points);
  if (reason) {
    page.append(element('h4', w('understand')));
    if (p.why) {
      const line = element('p', `${w('youWrote')} `);
      line.append(element('q', p.why, { dir: 'auto' }));
      page.append(line);
    }
    page.append(element('p', `${reason.effect} ${reason.advice}`));
  }
  if (right.length) page.append(element('p', w('rightGestures', { list: right.join(', ') })));
  if (p.last) page.append(element('p', w('progress', { before: percent(p.prices.total), after: percent(p.last.total) })));
  const homework = homeworkOf(p, state.seed);
  if (homework) {
    page.append(element('h4', w('homework')), element('p', `${questionOf(homework, lang)} ${w('explainIt')}`));
    if (homework.drawing) page.insertAdjacentHTML('beforeend', burette(homework.right));
  }
  page.append(element('h4', w('remark')), ...[1, 2, 3].map(() => element('div', '', { className: 'line' })));
  return page;
}
$('print-slips').onclick = () => {
  document.body.classList.add('slips');
  print();
};
addEventListener('afterprint', () => document.body.classList.remove('slips'));

async function refresh() {
  if (document.visibilityState !== 'visible') return;
  const data = await api('report', { code, key });
  const changed = JSON.stringify(data.results) !== JSON.stringify(state.data?.results);
  state.data = data;
  if (changed) show();
}

words();
if (code) {
  $('class').hidden = false;
  refresh().catch((error) => ($('headline').textContent = error.status ? w('wrongKey') : error.message));
  setInterval(() => refresh().catch(() => {}), 5000);
} else opening();
