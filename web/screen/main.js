import { Bench, assess } from '/shared/bench.js';
import { Student } from '/shared/bot.js';
import { OneEuro, toBench } from '/shared/gesture.js';
import { formatNumber, nameOf, stepsOf, titleOf, ui } from '/shared/i18n.js';
import { checkLab } from '/shared/lab.js';
import { LANGUAGES, MISTAKES, REASONS, say } from '/shared/messages.js';
import { ScreenLine } from '/link.js';
import { Camera } from './camera.js';
import { Lens } from './lens.js';
import { Scene } from './scene.js';
import { Sound } from './sound.js';

const $ = (id) => document.getElementById(id);
const query = new URLSearchParams(location.search);
const STALE_MS = 300;

let lang = query.get('lang') ?? localStorage.lang ?? navigator.language.slice(0, 2);
if (!LANGUAGES[lang]) lang = 'en';
const t = (key, facts) => ui(key, lang, facts);

const scene = new Scene($('view'));
const lens = new Lens($('lens'));
const sound = new Sound();
const app = { room: null, line: null, camera: null, labs: [], lab: null, labId: null, bench: null, paused: false, robot: null, link: 0, played: null, next: null, draft: null };
window.labScreen = Object.assign(app, { scene });

const element = (tag, text, extra = {}) => Object.assign(document.createElement(tag), { textContent: text, ...extra });

async function api(path, body, headers = {}) {
  const response = await fetch(`/api/${path}`, body && {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-room': app.room?.room ?? '', 'x-owner': app.room?.owner ?? '', ...headers },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  return data;
}

// --- Words -------------------------------------------------------------------------

function words() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.title = t('title');
  document.querySelector('#lobby h1').textContent = t('title');
  for (const e of document.querySelectorAll('[data-t]')) e.textContent = t(e.dataset.t);
  $('languages').replaceChildren(...Object.entries(LANGUAGES).map(([code, name]) => {
    const b = element('button', name, { onclick: () => {
      lang = localStorage.lang = code;
      words();
    } });
    b.setAttribute('aria-pressed', code === lang);
    return b;
  }));
  $('labs').replaceChildren(...app.labs.map(({ id, lab }) => {
    const li = element('li', '');
    li.append(element('button', titleOf(lab, lang), { onclick: () => play(lab, id) }));
    return li;
  }));
  if (app.lab) worksheet();
  guide();
}

// Nobody touches the PC during a lab: without this, Windows turns the screen off.
const stayAwake = () => document.visibilityState === 'visible' && navigator.wakeLock?.request('screen').catch(() => {});
document.addEventListener('visibilitychange', () => {
  stayAwake();
  film();
});

// --- Lobby --------------------------------------------------------------------------

function section(id) {
  for (const s of ['lobby', 'draft', 'sheet']) $(s).hidden = s !== id;
  document.body.classList.toggle('report', id === 'draft');
  document.body.classList.toggle('lobby', id === 'lobby');
  resize();
  tellAll({ lobby: id !== 'sheet', reads: app.lab?.type === 'titration' });
}

function lobby() {
  app.bench = new Bench(app.labs[0].lab);
  app.lab = null;
  app.robot = null;
  show(app.bench);
  $('join').classList.remove('small');
  section('lobby');
  film();
}

function note(text) {
  $('note').textContent = text ?? '';
}

for (const name of ['titration-fr', 'dilution-en', 'titration-ar']) {
  const b = element('button', '', { onclick: () => scan({ sample: name }) });
  b.append(Object.assign(new Image(), { src: `/samples/${name}.jpg`, alt: name }));
  $('samples').append(b);
}

async function scan(what) {
  note(t('reading'));
  try {
    showDraft(await api('scan', what));
  } catch (error) {
    showDraft({ error: error.message });
  }
}

async function open() {
  app.labs = (await api('labs')).labs;
  app.room = await api('rooms', {});
  showLink();
  app.line = new ScreenLine(app.room.room, app.room.owner);
  app.line.addEventListener('joined', ({ detail }) => {
    app.line.tell(detail.seat, { lobby: !app.lab, reads: app.lab?.type === 'titration', holds: null });
  });
  app.line.addEventListener('act', ({ detail: { seat, data } }) => act(seat, data ?? {}));
  app.line.addEventListener('draft', ({ detail }) => app.lab || showDraft(detail));
  words();
  lobby();
  resize();
  requestAnimationFrame(frame);
  stayAwake();
  if (query.has('lab')) play(app.labs.find((l) => l.id === query.get('lab'))?.lab ?? app.labs[0].lab, query.get('lab'));
  if (query.has('robot')) robot(query.has('mistake'));
}

function showLink() {
  const { link, qr } = app.room.links[app.link % app.room.links.length];
  $('qr').innerHTML = qr;
  $('qr').title = link;
  $('other').hidden = app.room.links.length < 2;
  const [, hash] = link.split('#');
  $('simulator').href = `/hand/?touch&auto#${hash}`;
}
$('other').onclick = () => {
  app.link++;
  showLink();
};

$('file').querySelector('input').addEventListener('change', async (e) => {
  const [file] = e.target.files;
  e.target.value = '';
  if (!file) return;
  try {
    const picture = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, 1600 / Math.max(picture.width, picture.height));
    const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(picture.width * scale), height: Math.round(picture.height * scale) });
    canvas.getContext('2d').drawImage(picture, 0, 0, canvas.width, canvas.height);
    await scan({ image: canvas.toDataURL('image/jpeg', 0.86).split(',')[1] });
  } catch (error) {
    note(error.message);
  }
});

const FIELDS = {
  titration: [['analyte.product', 'analyte_name'], ['analyte.c', 'analyte_concentration', 'mol/L'], ['analyte.mL', 'analyte_volume', 'mL'], ['titrant.product', 'titrant_name'], ['titrant.c', 'titrant_concentration', 'mol/L']],
  dilution: [['product', 'solution_name'], ['stock_c', 'stock_concentration', 'mol/L'], ['target_c', 'target_concentration', 'mol/L'], ['final_mL', 'final_volume', 'mL']],
  mix: [['a.formula', 'a_name'], ['a.c', 'a_concentration', 'mol/L'], ['a.mL', 'a_volume', 'mL'], ['b.formula', 'b_name'], ['b.c', 'b_concentration', 'mol/L'], ['b.mL', 'b_volume', 'mL']],
};
const read = (o, path) => path.split('.').reduce((v, k) => v?.[k], o);

function showDraft(draft) {
  note('');
  if (!draft.lab) {
    note(draft.error ? (draft.error.startsWith('AI') ? t('noAi') : draft.error) : `${t('refused')}: ${draft.problems.join('; ')}`);
    return;
  }
  app.draft = draft;
  const { lab, printed, problems } = draft;
  $('draft').querySelector('tbody').replaceChildren(...FIELDS[lab.type].map(([path, field, unit]) => {
    const tr = element('tr', '');
    const input = element('input', '');
    const value = read(lab, path);
    input.value = value ?? '';
    input.dataset.path = path;
    input.readOnly = !unit;
    const cell = element('td', '');
    cell.classList.toggle('empty', value === null || value === undefined);
    cell.append(input);
    tr.append(element('th', unit ?? ''), element('td', printed?.[field] ?? '?', { dir: 'auto' }), cell);
    return tr;
  }));
  $('draft-note').textContent = [draft.note, problems.length ? `${t('refused')}: ${problems.join('; ')}` : '', draft.recorded ? t('recorded') : ''].filter(Boolean).join(' ');
  section('draft');
}

$('approve').addEventListener('submit', async (e) => {
  e.preventDefault();
  const lab = structuredClone(app.draft.lab);
  for (const input of $('draft').querySelectorAll('tbody input')) {
    if (input.readOnly) continue;
    const keys = input.dataset.path.split('.');
    const last = keys.pop();
    read({ lab }, ['lab', ...keys].join('.'))[last] = Number.parseFloat(input.value.replace(',', '.'));
  }
  try {
    const { id } = await api('labs', { lab }, { 'x-teacher-pin': e.target.pin.value });
    e.target.reset();
    delete lab.scanned;
    app.labs.push({ id, lab, source: 'sheet' });
    play(lab, id);
    words();
  } catch (error) {
    $('draft-note').textContent = `${t('refused')}: ${error.message}`;
  }
});

$('mix').addEventListener('submit', async (e) => {
  e.preventDefault();
  note('...');
  try {
    const answer = await api('reaction', { a: e.target.a.value, b: e.target.b.value });
    if (!answer.lab) return note(`${t('refused')}: ${answer.problems.join('; ')}`);
    if (answer.known) return play(answer.lab, 'mix-ai');
    showDraft({ ...answer, printed: { a_name: e.target.a.value, b_name: e.target.b.value }, missing: [], note: `${t('mixUnknown')} ${equation(answer.lab)}` });
  } catch (error) {
    note(error.message.startsWith('AI') ? t('noAi') : error.message);
  }
});

const pretty = (f) => f.replace(/\^(\d*)([+-])/, (_, n, s) => n.replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]) + (s === '+' ? '⁺' : '⁻')).replace(/\d/g, (d) => '₀₁₂₃₄₅₆₇₈₉'[d]);
function equation({ reaction }) {
  const side = (s) => s.map(({ formula, coef }) => `${coef > 1 ? `${coef} ` : ''}${pretty(formula)}`).join(' + ');
  return `${side(reaction.reactants)} = ${side(reaction.products)}`;
}

// --- Camera -----------------------------------------------------------------------------

const GUIDE = { open: 'cameraOpen', close: 'cameraClose', ready: 'cameraReady' };

function guide() {
  const step = app.camera?.model?.step;
  $('guide').textContent = t(GUIDE[step] ?? 'cameraWait');
  $('eye').classList.toggle('small', step === 'ready');
}

async function openCamera() {
  const camera = new Camera($('film'), $('bones'));
  camera.addEventListener('step', guide);
  app.camera = camera;
  $('join').hidden = true;
  $('eye').hidden = false;
  guide();
  try {
    await camera.open();
  } catch (error) {
    console.warn('camera:', error.message);
    app.camera = null;
    $('eye').hidden = true;
    $('join').hidden = false;
    $('join').classList.remove('small');
    $('camera-note').textContent = t(error.name === 'NotAllowedError' ? 'cameraRefused' : 'cameraNone');
  }
}
$('use-camera').onclick = openCamera;
$('again').onclick = () => app.camera.setAgain();

// It films only during a lab, on a visible page.
function film() {
  const wanted = Boolean(app.lab && !app.bench.finished) && document.visibilityState === 'visible';
  if (!app.camera || wanted === Boolean(app.camera.stream)) return;
  $('eye').hidden = !wanted;
  if (wanted) app.camera.wake().catch((error) => console.warn('camera:', error.message));
  else app.camera.sleep();
}

// --- Playing --------------------------------------------------------------------------

function show(bench) {
  scene.load(bench);
  labels();
}

function play(lab, id) {
  if (checkLab(lab).length) return note(checkLab(lab).join('; '));
  sound.start();
  Object.assign(app, { lab, labId: id, bench: new Bench(lab), paused: false, robot: null, played: null, next: null });
  show(app.bench);
  $('join').classList.add('small');
  $('report').hidden = true;
  $('next').hidden = true;
  $('steps').hidden = false;
  $('finish').hidden = false;
  $('pause').hidden = false;
  live.code = null;
  $('join').hidden = Boolean(app.camera);
  $('ask').hidden = true;
  document.body.classList.remove('asking');
  worksheet();
  section('sheet');
  film();
  return app.bench;
}

function worksheet() {
  const { lab } = app;
  const n = (x) => formatNumber(x, lang);
  $('lab-title').textContent = titleOf(lab, lang);
  const rows = {
    titration: () => [[lab.analyte.product, `${app.played ? n(lab.analyte.c) : '?'} mol/L, ${n(lab.analyte.mL)} mL`], [lab.titrant.product, `${n(lab.titrant.c)} mol/L`]],
    dilution: () => [[lab.product, `${n(lab.stock_c)} mol/L`], [nameOf('volumetric', lang), `${n(lab.final_mL)} mL`]],
    mix: () => [[lab.a.formula, `${n(lab.a.c)} mol/L, ${n(lab.a.mL)} mL`], [lab.b.formula, `${n(lab.b.c)} mol/L, ${n(lab.b.mL)} mL`]],
  }[lab.type]();
  $('data').replaceChildren(...rows.flatMap(([a, b]) => [element('dt', pretty(a)), element('dd', b, { dir: 'ltr' })]));
  app.steps = stepsOf(lab, lang);
  $('steps').replaceChildren(...app.steps.map(({ text }) => element('li', text)));
  $('pause').textContent = t(app.paused ? 'resume' : 'pause');
  labels();
  if (app.played) report();
}

function followSteps() {
  let now = true;
  app.steps.forEach((step, i) => {
    const li = $('steps').children[i];
    if (!li.classList.contains('done') && step.done(app.bench)) li.classList.add('done');
    const done = li.classList.contains('done');
    li.classList.toggle('now', !done && now);
    if (!done) now = false;
  });
}

// Advice given while the student works, not only at the end.
const LIVE = ['NO_GOGGLES', 'PIPETTE_IN_BOTTLE', 'SPILL', 'FAST_NEAR_END', 'OVERSHOOT'];
const live = { code: null, until: 0, seen: 0 };

function advise(now) {
  const { bench } = app;
  while (live.seen < bench.events.length) {
    const { code } = bench.events[live.seen++];
    if (LIVE.includes(code)) Object.assign(live, { code, until: now + 6000 });
  }
  if (live.seen > bench.events.length) live.seen = 0;
  const lost = [...app.line.hands.values()].some((h) => h.pose && now - h.at > 1200);
  const unseen = app.camera?.hand.pose && now - app.camera.hand.at > 900;
  let text = null;
  if (!bench.finished && live.code && now < live.until) {
    const mistake = assess(bench).mistakes.find((m) => m.code === live.code) ?? { code: live.code };
    text = say(MISTAKES, live.code, lang, mistake);
  } else if (lost || unseen) text = t(lost ? 'lost' : 'noHand');
  else if (app.lab && app.line.hands.size === 0 && !app.camera && !app.robot && !bench.finished) text = t('waiting');
  $('message').hidden = !text;
  if (text) $('message').textContent = text;
}

function act(seat, data) {
  if (data.kind === 'finish' && app.lab) finish(seat, data.reading, data.found);
  if (data.kind === 'scanning' && !app.lab) note(t('reading'));
  if (data.kind === 'unread' && !app.lab) note(t('noAi'));
}

async function finish(seat = [...app.line.hands.keys()][0], reading, found) {
  const { bench, lab } = app;
  if (!bench || !lab || bench.finished) return;
  const result = bench.finish({ reading, found });
  app.played = { ...result, seat, reasons: {} };
  worksheet();
  film();
  const mine = app.played;
  sound.end(result.mistakes.length === 0);
  const work = result.mistakes.map(async (mistake) => {
    try {
      mine.reasons[mistake.code] = await api('explain', { mistake, lab, lang });
    } catch {
      mine.reasons[mistake.code] = { text: say(REASONS, mistake.code, lang), source: 'prepared' };
    }
    if (app.played === mine) report();
  });
  if (seat && !app.robot) await api('attempts', { seat, lab: app.labId, mistakes: result.mistakes, seconds: result.seconds }).catch(() => {});
  api('next', { seat: app.robot ? undefined : seat, previous: lab, mistakes: result.mistakes }).then((next) => {
    if (app.played !== mine) return;
    app.next = next;
    report();
  }).catch(() => {});
  await Promise.all(work);
}

function report() {
  const { mistakes, reasons } = app.played;
  document.body.classList.add('report');
  $('steps').hidden = true;
  $('finish').hidden = true;
  $('ask').hidden = true;
  document.body.classList.remove('asking');
  $('report').hidden = false;
  $('pause').hidden = true;
  $('verdict').textContent = t(mistakes.length ? 'mistakes' : 'perfect');
  $('verdict').classList.toggle('perfect', !mistakes.length);
  $('mistakes').replaceChildren(...mistakes.map((m) => {
    const li = element('li', say(MISTAKES, m.code, lang, m));
    const reason = reasons[m.code];
    li.append(element('span', reason?.text ?? say(REASONS, m.code, lang)));
    if (reason && reason.source !== 'prepared') li.append(element('small', t('fromAi') + (reason.source === 'recorded' ? ` (${t('recorded')})` : '')));
    return li;
  }));
  $('next').hidden = !app.next;
  if (app.next) {
    $('next-title').textContent = titleOf(app.next.lab, lang);
    $('next-source').textContent = app.next.source === 'generator' ? t('nextOwn') : t('nextAi') + (app.next.source === 'recorded' ? ` (${t('recorded')})` : '');
  }
}

$('finish').onclick = () => {
  if (app.lab.type !== 'titration' || app.robot) return finish();
  $('finish').hidden = true;
  $('ask').hidden = false;
  document.body.classList.add('asking');
  $('ask').reset();
  $('reading').focus();
};
$('ask').addEventListener('submit', (e) => {
  e.preventDefault();
  const [reading, found] = ['reading', 'found'].map((id) => Number.parseFloat($(id).value.replace(',', '.')));
  finish(undefined, reading, found);
});
$('next-start').onclick = () => play(app.next.lab, 'next');
$('restart').onclick = () => (app.robot ? robot(app.robot.mistake) : play(app.lab, app.labId));
$('pause').onclick = () => {
  app.paused = !app.paused;
  $('pause').textContent = t(app.paused ? 'resume' : 'pause');
};
for (const b of document.querySelectorAll('[data-back]')) b.onclick = lobby;

// The robot student plays with the same rules as a phone. Useful for a jury without a phone.
function robot(mistake = true) {
  const lab = app.lab ?? app.labs[0].lab;
  const bench = play(lab, app.labId ?? app.labs[0].id);
  const plan = !mistake ? {} : { titration: { extra_mL: 1.2 }, dilution: { extra_mL: 3 }, mix: { spill_mL: 3 } }[lab.type];
  app.robot = { student: new Student(bench, { seed: 7, tremor: 0.4, plan }), mistake };
  $('join').hidden = true;
}
$('robot').onclick = () => robot();

// --- Labels -----------------------------------------------------------------------------

function labels() {
  const { bench } = app;
  if (!bench) return;
  const shown = [...bench.items.values()].filter((i) => !['burette', 'tap'].includes(i.kind));
  $('labels').replaceChildren(...shown.map((item) => {
    const name = item.indicator ?? item.product ?? { water: 'water' }[item.id] ?? item.id;
    const side = { bottleA: bench.lab.a, bottleB: bench.lab.b }[item.id];
    const span = element('span', side ? side.name?.[lang] ?? side.formula : nameOf(name, lang));
    span.dataset.item = item.id;
    return span;
  }));
  // Each name is under its object, on the first line where it touches no other name.
  const { width } = $('labels').parentElement.getBoundingClientRect();
  const lines = [];
  for (const span of $('labels').children) {
    const { x } = scene.project(bench.items.get(span.dataset.item).home.x, 0);
    const half = span.offsetWidth / 2;
    const middle = Math.min(width - half * 1.6 - 4, Math.max(half * 1.6 + 4, x));
    let line = lines.findIndex((end) => end < middle - half - 6);
    if (line < 0) line = lines.length;
    lines[line] = middle + half;
    span.style.left = `${middle}px`;
    span.style.top = `${scene.project(0, 0, 6).y + line * span.offsetHeight * 1.2}px`;
  }
}

function resize() {
  const { clientWidth, clientHeight } = $('bench');
  if (!clientWidth) return;
  scene.resize(clientWidth, clientHeight);
  labels();
}
new ResizeObserver(resize).observe($('bench'));

// --- Every frame ----------------------------------------------------------------------------

const filters = new Map();
const told = new Map();
let last = performance.now();

function inputs(now, dt) {
  const list = [];
  for (const hand of [...app.line.hands.values(), app.camera?.hand]) {
    if (!hand?.pose) continue;
    let f = filters.get(hand.id);
    if (!f) filters.set(hand.id, (f = { x: new OneEuro(1.6, 0.3), y: new OneEuro(1.6, 0.3), tilt: new OneEuro(1.6, 0.08) }));
    const { x, y } = toBench(hand.pose.x, hand.pose.y);
    list.push({
      id: hand.seat,
      x: f.x.next(x, dt),
      y: f.y.next(y, dt),
      tilt: f.tilt.next(hand.pose.tilt, dt),
      grab: hand.pose.grab,
      grabCount: hand.pose.grabCount,
      stale: now - hand.at > STALE_MS,
    });
  }
  return list;
}

function tellAll(data) {
  for (const seat of app.line?.hands.keys() ?? []) app.line.tell(seat, data);
}

function feedback(now) {
  const { bench } = app;
  for (const seat of [...app.line.hands.keys(), ...(app.camera ? [app.camera.hand.seat] : [])]) {
    const holds = bench.hands.get(seat)?.holds ?? null;
    const before = told.get(seat) ?? { holds: null, buzz: 0 };
    if (before.holds !== holds) {
      const item = holds && bench.items.get(holds);
      app.line.tell(seat, { holds: item && (item.product ?? item.indicator ?? item.id) });
      if (holds) sound.clink();
      before.holds = holds;
    }
    const stream = holds && bench.streams.find((s) => s.from === holds || (holds === 'tap' && s.from === 'burette'));
    if (stream && now - before.buzz > 140) {
      app.line.tell(seat, { buzz: stream.dripping ? 6 : 14 });
      before.buzz = now;
    }
    told.set(seat, before);
  }
}

// Under 25 images per second during three seconds, the drawing becomes lighter, once.
const pace = { since: 0, frames: 0 };
function watchPace(now) {
  pace.frames++;
  if (now - pace.since < 3000) return;
  const fps = (1000 * pace.frames) / (now - pace.since);
  if (pace.since && fps < 25 && !scene.light && document.visibilityState === 'visible') {
    scene.lighter();
    resize();
  }
  Object.assign(pace, { since: now, frames: 0 });
}

function frame(now) {
  requestAnimationFrame(frame);
  watchPace(now);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const { bench } = app;
  let hands = inputs(performance.now(), dt);
  if (app.robot) {
    if (!app.paused && !bench.finished) {
      const { student } = app.robot;
      for (let i = 0; i < Math.max(1, Math.round(dt * 60)) * (app.speed ?? 1); i++) {
        app.robot.input = student.next();
        bench.step(1 / 60, [app.robot.input]);
        if (student.done) break;
      }
      if (student.done) finish(undefined, bench.lab.type === 'titration' ? Math.round(bench.added() * 20) / 20 : undefined);
    }
    hands = app.robot.input ? [app.robot.input] : [];
  } else if (!app.paused && !bench.finished) bench.step(dt, hands);
  scene.update(bench, hands, dt);
  $('labels').classList.toggle('away', scene.close);
  const seen = app.lab ? lens.draw(bench) : null;
  if (!app.lab) $('lens').hidden = true;
  const poured = bench.streams.find((s) => !s.dripping && !s.drop);
  sound.pour(app.paused || bench.finished ? 0 : poured?.rate ?? 0, seen?.full ?? 0.4);
  if (bench.streams.some((s) => s.drop)) sound.drop();
  if (app.lab) followSteps();
  const near = new Set(hands.map((h) => bench.hands.get(h.id)?.holds ?? bench.reach(h)?.id));
  for (const span of $('labels').children) {
    span.hidden = Boolean(bench.items.get(span.dataset.item)?.hidden);
    span.classList.toggle('near', near.has(span.dataset.item));
  }
  advise(performance.now());
  feedback(performance.now());
  app.line.acknowledge();
  app.frames = (app.frames ?? 0) + 1;
  app.hands = hands;
}

open().catch((e) => note(e.message));
