import { Bench } from '/shared/bench.js';
import { Student } from '/shared/bot.js';
import { askedOf, pricesOf } from '/shared/class.js';
import { explanationOf, factOf, isAside, linkName, signed, word } from '/shared/class-words.js';
import { OneEuro, toBench } from '/shared/gesture.js';
import { formatNumber, nameOf, stepsOf, titleOf, ui } from '/shared/i18n.js';
import { checkLab } from '/shared/lab.js';
import { LABS } from '/shared/labs.js';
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
// The bench of a pupil who plays alone with a camera has no other device.
const ALONE = { hands: new Map(), tell() {}, acknowledge() {} };
const app = { room: null, line: ALONE, camera: null, lab: null, labId: null, bench: null, paused: false, robot: null, link: 0, played: null };
window.labScreen = Object.assign(app, { scene });

const element = (tag, text, extra = {}) => Object.assign(document.createElement(tag), { textContent: text, ...extra });

async function api(path, body) {
  const response = await fetch(`/api/${path}`, body && {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(data.error), { refused: true });
  return data;
}

// --- Words -------------------------------------------------------------------------

function words() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.title = t('title');
  document.querySelector('#lobby h1').textContent = t('title');
  for (const e of document.querySelectorAll('[data-t]')) e.textContent = t(e.dataset.t);
  for (const e of document.querySelectorAll('[data-w]')) e.textContent = word(e.dataset.w, lang);
  if (app.class) $('class-title').textContent = titleOf(app.class.lab, lang);
  $('languages').replaceChildren(...Object.entries(LANGUAGES).map(([code, name]) => {
    const b = element('button', name, { onclick: () => {
      lang = localStorage.lang = code;
      words();
    } });
    b.setAttribute('aria-pressed', code === lang);
    return b;
  }));
  $('labs').replaceChildren(...LABS.map(({ id, lab }) => {
    const li = element('li', '');
    li.append(element('button', titleOf(lab, lang), { onclick: () => play(lab, id) }));
    return li;
  }));
  const side = $('side').value;
  $('side').replaceChildren(element('option', '', { value: '' }), ...['high', 'low', 'same'].map((k) => element('option', word(k, lang), { value: k })));
  $('side').value = side;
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
  for (const s of ['lobby', 'number', 'sheet']) $(s).hidden = s !== id;
  document.body.classList.remove('report');
  document.body.classList.toggle('lobby', id === 'lobby');
  resize();
  tellAll({ lobby: id !== 'sheet' });
}

function lobby() {
  app.bench = new Bench(LABS[0].lab);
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

async function open() {
  words();
  lobby();
  resize();
  requestAnimationFrame(frame);
  stayAwake();
  // A small screen is itself a phone: it has no use for a phone as a hand.
  if (matchMedia('(min-width: 951px)').matches) await link().catch(() => document.body.classList.add('alone'));
  sendWaiting();
  if (query.has('class')) return enter(query.get('class').toUpperCase()).catch(() => note(t('unknownClass')));
  if (query.has('lab')) play((LABS.find((l) => l.id === query.get('lab')) ?? LABS[0]).lab, query.get('lab'));
  if (query.has('robot')) robot(query.has('mistake'));
}

// The other way to play, on a computer without a camera: a phone, or the mouse, becomes the hand.
async function link() {
  app.room = await api('rooms', {});
  showLink();
  app.line = new ScreenLine(app.room.room, app.room.owner);
  app.line.addEventListener('joined', ({ detail }) => app.line.tell(detail.seat, { lobby: !app.lab, holds: null }));
  app.line.addEventListener('act', ({ detail: { data } }) => data?.kind === 'finish' && app.lab && finish());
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

const formula = (f) => f.replace(/\d/g, (d) => '₀₁₂₃₄₅₆₇₈₉'[d]);

// --- Class --------------------------------------------------------------------------

$('enter').onsubmit = (e) => {
  e.preventDefault();
  location.search = `?class=${e.target.code.value.toUpperCase()}`;
};

// A shared computer comes back here for the next student.
async function enter(code) {
  app.class = { code, pupil: null, ...(await api('class', { code })) };
  document.body.classList.add('class');
  words();
  number();
}

function number() {
  app.bench = new Bench(app.class.lab);
  app.lab = null;
  show(app.bench);
  $('pupil').reset();
  section('number');
  $('join').hidden = true;
  film();
}
$('next-student').onclick = number;

$('pupil').onsubmit = (e) => {
  e.preventDefault();
  app.class.pupil = Number(e.target.pupil.value);
  nextFlask();
};

// The server knows how many titrations this student has done.
async function nextFlask() {
  const { code, pupil } = app.class;
  try {
    await sendWaiting();
    const { lab, turn } = await api('class', { code, pupil });
    app.class.turn = turn;
    play(lab, 'class');
  } catch (error) {
    note(error.message);
  }
}
$('again').onclick = nextFlask;

// --- Camera -----------------------------------------------------------------------------

const GUIDE = { open: 'cameraOpen', close: 'cameraClose', ready: 'cameraReady' };

function guide() {
  const { step, hands } = app.camera?.model ?? {};
  const { weak } = app.camera?.way ?? {};
  $('guide').textContent = t(step === 'close' && hands.length > 1 ? 'cameraCloseTwo' : step === 'open' && weak ? 'cameraOpenOne' : GUIDE[step] ?? 'cameraWait');
  if (weak) drawLess();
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
$('set-again').onclick = () => app.camera.setAgain();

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
  Object.assign(app, { lab, labId: id, bench: new Bench(lab), paused: false, robot: null, played: null });
  show(app.bench);
  $('join').classList.add('small');
  $('report').hidden = true;
  $('steps').hidden = false;
  $('finish').hidden = false;
  $('pause').hidden = false;
  for (const id of ['why', 'again', 'next-student']) $(id).hidden = true;
  $('restart').hidden = $('show-me').hidden = Boolean(app.class);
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
    titration: () => [[lab.analyte.product, `${app.played?.done ? n(lab.analyte.c) : '?'} mol/L, ${n(lab.analyte.mL)} mL`], [lab.titrant.product, `${n(lab.titrant.c)} mol/L`]],
    dilution: () => [[lab.product, `${n(lab.stock_c)} mol/L`], [nameOf('volumetric', lang), `${n(lab.final_mL)} mL`]],
  }[lab.type]();
  $('data').replaceChildren(...rows.flatMap(([a, b]) => [element('dt', formula(a)), element('dd', b, { dir: 'ltr' })]));
  app.steps = stepsOf(lab, lang);
  $('steps').replaceChildren(...app.steps.map(({ text }) => element('li', text)));
  $('pause').textContent = t(app.paused ? 'resume' : 'pause');
  labels();
  if (app.played?.done) report();
  else if (app.played) askWhy();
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

// Under this number of images per second, a careful student is sometimes accused.
const SLOW = 10;

const GONE_MS = 900;
const holding = (hand) => app.bench?.hands.get(hand.seat)?.holds;

function advise(now) {
  const lost = [...app.line.hands.values()].some((h) => h.pose && now - h.at > 1200);
  const filmed = (app.camera?.hands ?? []).filter((h) => h.pose);
  // One of two hands may rest on the table.
  const unseen = filmed.length && (filmed.every((h) => now - h.at > GONE_MS) || filmed.some((h) => now - h.at > GONE_MS && holding(h)));
  const slow = app.camera?.rate && app.camera.rate < SLOW && !app.bench?.finished;
  if (app.camera && app.bench) app.bench.late = app.camera.late;
  let text = null;
  if (lost || unseen) text = t(lost ? 'lost' : 'noHand');
  else if (app.lab && app.room && app.line.hands.size === 0 && !app.camera && !app.robot && !$('finish').hidden) text = t('waiting');
  else if (slow) text = t('slowCamera');
  $('message').hidden = !text;
  if (text) $('message').textContent = text;
}

function finish() {
  const { bench, lab } = app;
  if (!lab || bench.finished) return;
  if (lab.type !== 'titration') return end();
  $('finish').hidden = true;
  $('ask').reset();
  $('ask').hidden = false;
  document.body.classList.add('asking');
  $('said').focus();
}
$('finish').onclick = finish;

const typed = (id) => Number.parseFloat($(id).value.replace(',', '.'));
$('ask').onsubmit = (e) => {
  e.preventDefault();
  end({ said: typed('said'), reading: typed('reading'), found: typed('found') });
};

// The fact is told first. What it does to the result, the student says before seeing it.
function end(answers) {
  const { lab, bench } = app;
  const { mistakes, result, seconds } = bench.finish(answers);
  const written = { ...answers, taken: result.taken_mL, added: result.added_mL, turn: result.turn_mL, late: result.late_mL, seconds };
  const prices = lab.type === 'titration' ? pricesOf(lab, written) : null;
  app.played = { mistakes, written, prices, asked: askedOf(prices), done: !prices };
  $('ask').hidden = true;
  $('why').reset();
  film();
  worksheet();
  if (prices) $('side').focus();
  else deliver();
}

function askWhy() {
  $('steps').hidden = true;
  $('finish').hidden = true;
  $('pause').hidden = true;
  $('why').hidden = false;
  document.body.classList.add('asking');
  const { asked, prices, written } = app.played;
  $('fact').textContent = factOf(asked.link, prices, written, lang);
}

$('why').onsubmit = (e) => {
  e.preventDefault();
  const { played } = app;
  if (played.done) return;
  Object.assign(played, { done: true, side: $('side').value });
  worksheet();
  deliver();
};

async function deliver() {
  const { played } = app;
  sound.end(!(played.prices ? played.prices.wrong : played.mistakes).length);
  if (!app.class) return;
  const { code, pupil } = app.class;
  const result = { code, pupil, ...played.written, side: played.side, why: $('reason').value, lang, mistakes: played.mistakes.map((m) => m.code) };
  try {
    await api('results', result);
    played.sent = 'sent';
  } catch (error) {
    played.sent = error.refused ? 'notSent' : 'waits';
    if (!error.refused) localStorage.waiting = JSON.stringify([...waiting(), result]);
  }
  if (app.played === played) report();
}

// Without a network, the results wait on this device.
const waiting = () => JSON.parse(localStorage.waiting ?? '[]');
let sending = null;
const sendWaiting = () => (sending ??= sendAll().finally(() => (sending = null)));
async function sendAll() {
  for (const result of waiting()) {
    try {
      await api('results', result);
    } catch (error) {
      if (!error.refused) return;
    }
    localStorage.waiting = JSON.stringify(waiting().slice(1));
  }
  if (app.played?.sent === 'waits') {
    app.played.sent = 'sent';
    report();
  }
}
addEventListener('online', sendWaiting);

function report() {
  const { mistakes, prices, asked, side, written, sent } = app.played;
  document.body.classList.add('report');
  document.body.classList.remove('asking');
  for (const id of ['steps', 'finish', 'why', 'pause']) $(id).hidden = true;
  $('report').hidden = false;
  const good = prices ? !prices.wrong.length && !prices.unsure : !mistakes.length;
  $('verdict').textContent = !prices ? t(good ? 'perfect' : 'mistakes') : prices.hidden ? word('hides', lang) : word('yours', lang, { gap: signed(prices.total, lang) });
  $('verdict').classList.toggle('perfect', good);
  const answer = side ? `${word(side === asked.side ? 'goodAnswer' : 'badAnswer', lang, { side: word(asked.side, lang) })} ${explanationOf(asked, lang)}` : '';
  $('answer').textContent = asked.link === 'other' && answer ? `${word('extra', lang)} ${answer}` : '';
  $('prices').replaceChildren(...(prices?.wrong ?? []).map((link) => {
    const tr = element('tr', '');
    tr.append(element('th', linkName(link, lang)), element('td', signed(prices.share[link], lang)), element('td', factOf(link, prices, written, lang)));
    if (link === asked.link && answer) tr.lastChild.append(element('p', answer));
    return tr;
  }));
  // With a price, the message would say the same thing twice.
  const aside = mistakes.filter((m) => !prices || (isAside(m.code) && !(m.code.endsWith('_INDICATOR') && m.code !== 'TOO_MUCH_INDICATOR' && prices.wrong.includes('indicator'))));
  $('mistakes').replaceChildren(...aside.map((m) => {
    const li = element('li', say(MISTAKES, m.code, lang, m));
    li.append(element('span', say(REASONS, m.code, lang)));
    return li;
  }));
  if (prices?.unsure) $('mistakes').prepend(element('li', word('unsure', lang)));
  $('sent').textContent = sent === undefined ? '' : word(sent, lang);
  $('again').hidden = $('next-student').hidden = !app.class || sent === undefined;
}

// What a careful student writes.
function robotAnswers() {
  const { bench } = app;
  if (bench.lab.type !== 'titration') return end();
  const { analyte, titrant } = bench.lab;
  const reading = Math.round(bench.added() * 20) / 20;
  end({ said: analyte.mL, reading, found: Number(((titrant.c * reading) / analyte.mL).toPrecision(3)) });
  $('side').value = app.played.asked.side;
  $('why').requestSubmit();
}
$('restart').onclick = () => (query.has('robot') ? robot(app.robot.mistake) : play(app.lab, app.labId));
// The robot does the whole titration without a mistake: the student sees the gestures and the colours before trying.
$('show-me').onclick = () => {
  robot(false);
  $('show-me').hidden = true;
};
$('pause').onclick = () => {
  app.paused = !app.paused;
  $('pause').textContent = t(app.paused ? 'resume' : 'pause');
};
for (const b of document.querySelectorAll('[data-back]')) b.onclick = lobby;

// The robot student plays by the same rules: /screen/?robot shows a lab without any hand.
function robot(mistake = true) {
  const lab = app.lab ?? LABS[0].lab;
  const bench = play(lab, app.labId ?? LABS[0].id);
  const plan = !mistake ? {} : { titration: { extra_mL: 1.2 }, dilution: { extra_mL: 3 } }[lab.type];
  app.robot = { student: new Student(bench, { seed: 7, tremor: 0.4, plan }), mistake };
  $('join').hidden = true;
}

// --- Labels -----------------------------------------------------------------------------

function labels() {
  const { bench } = app;
  if (!bench) return;
  const shown = [...bench.items.values()].filter((i) => !['burette', 'tap'].includes(i.kind));
  $('labels').replaceChildren(...shown.map((item) => {
    const name = item.indicator ?? item.product ?? { water: 'water' }[item.id] ?? item.id;
    const span = element('span', nameOf(name, lang));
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
  const filmed = (app.camera?.hands ?? []).filter((h) => h.pose);
  for (const hand of [...app.line.hands.values(), ...filmed]) {
    if (!hand.pose) continue;
    if (filmed.length > 1 && filmed.includes(hand) && now - hand.at > GONE_MS && !holding(hand)) {
      filters.delete(hand.id);
      continue;
    }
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
      stale: now - hand.at > (filmed.includes(hand) ? 1000 * app.camera.late : STALE_MS),
      mirrored: hand.mirrored,
    });
  }
  return list;
}

function tellAll(data) {
  for (const seat of app.line.hands.keys()) app.line.tell(seat, data);
}

function feedback(now) {
  const { bench } = app;
  for (const seat of [...app.line.hands.keys(), ...(app.camera?.hands ?? []).map((h) => h.seat)]) {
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

function drawLess() {
  if (scene.light) return;
  scene.lighter();
  resize();
}

// Under 25 images per second during three seconds, the drawing becomes lighter, once.
const pace = { since: 0, frames: 0 };
function watchPace(now) {
  pace.frames++;
  if (now - pace.since < 3000) return;
  const fps = (1000 * pace.frames) / (now - pace.since);
  if (pace.since && fps < 25 && document.visibilityState === 'visible') drawLess();
  Object.assign(pace, { since: now, frames: 0 });
}

const REST_MS = 30;

function frame(now) {
  requestAnimationFrame(frame);
  // A weak device draws 20 to 30 images per second: the rest of its power goes to the eye.
  if (app.camera?.way?.weak && now - last < REST_MS) return;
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
      if (student.done) robotAnswers();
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

// After this, the page also opens without Internet: see /sw.js. The browser refuses it with the certificate of a classroom PC.
async function keep() {
  const first = !navigator.serviceWorker.controller;
  await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;
  // The first time, the files of the page came before their keeper: they are asked again.
  if (first) await Promise.all([location.pathname, ...performance.getEntriesByType('resource').map((e) => e.name).filter((n) => n.startsWith(location.origin) && !n.includes('/api/'))].map((n) => fetch(n)));
}
navigator.serviceWorker && keep().catch((e) => console.info('without Internet:', e.message));
