import { HandTracker, upFromAngles, upFromGravity } from '/shared/gesture.js';
import { LANGUAGES } from '/shared/messages.js';
import { nameOf, ui } from '/shared/i18n.js';
import { PhoneLine } from '/link.js';

const $ = (id) => document.getElementById(id);
const GLOVES = ['#2f7fc1', '#d9731a', '#2f8f5b', '#a23e8c'];
const query = new URLSearchParams(location.search);
const [room, secret] = location.hash.slice(1).split('.');

let lang = localStorage.lang ?? navigator.language.slice(0, 2);
if (!LANGUAGES[lang]) lang = 'en';
const t = (key, facts) => ui(key, lang, facts);

// "motion": gyroscope. "gravity": tilt from gravity, side from the thumb. "touch": finger or mouse.
let mode = query.has('touch') ? 'touch' : null;
let line = null;
let tapToHold = false;
let holding = null;
let reads = false;
const tracker = new HandTracker();
const state = { x: 0, y: 0, tilt: 0, grab: false, grabCount: 0 };

function words() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  $('w-title').textContent = t('title');
  $('w-text').textContent = t(mode === 'touch' ? 'touch' : 'point');
  $('open').textContent = t('open');
  $('centre').textContent = t('center');
  $('mode').textContent = t('tapHold');
  $('finish').textContent = t('finish');
  $('ask-text').textContent = t('readBurette');
  $('ask-yes').textContent = t('send');
  $('ask-no').textContent = t('cancel');
  $('photo').firstElementChild.textContent = t('photo');
  $('tip').textContent = t(mode === 'touch' ? 'touch' : mode === 'gravity' ? 'thumb' : 'point');
  $('languages').replaceChildren(...Object.entries(LANGUAGES).map(([code, name]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = name;
    b.setAttribute('aria-pressed', code === lang);
    b.onclick = () => {
      lang = localStorage.lang = code;
      words();
    };
    return b;
  }));
  show();
}

function show() {
  const item = holding && (holding === 'tap' ? t('tap') : nameOf(holding, lang));
  $('state').textContent = item ? t('holding', { item }) : t('hold');
  $('pad').classList.toggle('held', state.grab);
  $('pad').setAttribute('aria-pressed', state.grab);
}

// --- Sensors ---------------------------------------------------------------------

let angles = null;
let gravity = null;

function onAngles(e) {
  if (e.alpha === null || e.beta === null || e.gamma === null) return;
  angles = { alpha: e.alpha, beta: e.beta, gamma: e.gamma };
}

function onGravity(e) {
  const g = e.accelerationIncludingGravity;
  if (!g || g.x === null) return;
  const sign = /iPhone|iPad|Macintosh/.test(navigator.userAgent) ? -1 : 1;
  const up = upFromGravity({ x: g.x * sign, y: g.y * sign, z: g.z * sign });
  if (!up) return;
  gravity = gravity ? gravity.map((v, i) => v + (up[i] - v) * 0.35) : up;
}

// iPhone only gives its sensors after a question asked during a tap, before any "await".
function askSensors() {
  const ask = [window.DeviceOrientationEvent, window.DeviceMotionEvent].map((E) => E?.requestPermission?.().catch(() => 'denied'));
  addEventListener('deviceorientation', onAngles);
  addEventListener('devicemotion', onGravity);
  return Promise.all(ask);
}

async function choose() {
  if (mode === 'touch') return;
  await askSensors();
  for (let i = 0; i < 12 && !angles; i++) await new Promise((ok) => setTimeout(ok, 100));
  mode = angles ? 'motion' : gravity ? 'gravity' : 'touch';
}

function sample() {
  if (mode === 'motion') Object.assign(state, tracker.update(upFromAngles(angles), angles, state.grab));
  if (mode === 'gravity' && gravity) Object.assign(state, tracker.update(gravity, null, state.grab));
}

// --- Holding -----------------------------------------------------------------------

function grab(on) {
  if (on === state.grab) return;
  state.grab = on;
  if (on) state.grabCount = (state.grabCount + 1) & 0xff;
  navigator.vibrate?.(on ? 18 : 8);
  show();
}

const pad = $('pad');
let finger = null;

pad.addEventListener('pointerdown', (e) => {
  if (finger !== null) return;
  finger = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, before: { x: state.x, y: state.y, thumb: tracker.thumb } };
  try {
    pad.setPointerCapture(e.pointerId);
  } catch {}
  if (mode === 'touch' && e.pointerType === 'mouse') moveMouse(e);
  if (tapToHold) grab(!state.grab);
  else grab(true);
});
pad.addEventListener('pointermove', (e) => {
  if (mode === 'touch' && e.pointerType === 'mouse') return moveMouse(e);
  if (finger?.id !== e.pointerId) return;
  const box = pad.getBoundingClientRect();
  const dx = ((e.clientX - finger.x) / box.width) * 2.4;
  const dy = ((finger.y - e.clientY) / box.height) * 2.4;
  const limit = (v) => Math.max(-1.1, Math.min(1.1, v));
  if (mode === 'gravity') tracker.thumb = limit(finger.before.thumb + dx);
  if (mode === 'touch') Object.assign(state, { x: limit(finger.before.x + dx), y: limit(finger.before.y + dy) });
});
pad.addEventListener('pointerup', (e) => {
  if (finger?.id !== e.pointerId) return;
  finger = null;
  if (!tapToHold) grab(false);
});
// A phone that turns its page cancels the touch: this is not the student letting go.
pad.addEventListener('pointercancel', (e) => {
  if (finger?.id !== e.pointerId) return;
  finger = null;
  if (state.grab && !tapToHold) setHold(true);
});
pad.addEventListener('contextmenu', (e) => e.preventDefault());

function moveMouse(e) {
  const box = pad.getBoundingClientRect();
  state.x = ((e.clientX - box.left) / box.width) * 2.2 - 1.1;
  state.y = 1.1 - ((e.clientY - box.top) / box.height) * 2.2;
}

function setTilt(value) {
  state.tilt = Math.max(-130, Math.min(130, value));
  $('tilt-bar').value = state.tilt;
}
$('tilt-bar').addEventListener('input', (e) => (state.tilt = Number(e.target.value)));
pad.addEventListener('wheel', (e) => mode === 'touch' && setTilt(state.tilt + Math.sign(e.deltaY) * 3), { passive: true });

const keys = new Set();
addEventListener('keydown', (e) => {
  if ($('ask').open || mode !== 'touch') return;
  if (e.key === ' ' && !e.repeat) {
    e.preventDefault();
    grab(!state.grab);
  }
  keys.add(e.key);
});
addEventListener('keyup', (e) => keys.delete(e.key));
function useKeys(dt) {
  if (keys.has('ArrowLeft')) state.x = Math.max(-1.1, state.x - dt * 0.8);
  if (keys.has('ArrowRight')) state.x = Math.min(1.1, state.x + dt * 0.8);
  if (keys.has('ArrowUp')) state.y = Math.min(1.1, state.y + dt * 0.8);
  if (keys.has('ArrowDown')) state.y = Math.max(-1.1, state.y - dt * 0.8);
  if (keys.has('d') || keys.has('D')) setTilt(state.tilt + dt * 45);
  if (keys.has('q') || keys.has('Q') || keys.has('a') || keys.has('A')) setTilt(state.tilt - dt * 45);
}

function setHold(on) {
  tapToHold = on;
  $('mode').setAttribute('aria-pressed', on);
}
$('mode').onclick = () => {
  setHold(!tapToHold);
  if (!tapToHold) grab(false);
};
$('centre').onclick = () => {
  tracker.recentre();
  if (mode === 'touch') {
    Object.assign(state, { x: 0, y: 0 });
    setTilt(0);
  }
};

// --- Finishing -----------------------------------------------------------------------

$('finish').onclick = () => {
  if (!reads) return line.act({ kind: 'finish' });
  $('reading').value = '';
  $('ask').showModal();
};
$('ask').addEventListener('close', () => {
  if ($('ask').returnValue !== 'yes') return;
  const reading = Number.parseFloat($('reading').value.replace(',', '.'));
  line.act({ kind: 'finish', ...(Number.isFinite(reading) && { reading }) });
});

// The photo is redrawn at a smaller size: this also removes the hidden data (place, date, phone).
$('photo').querySelector('input').addEventListener('change', async (e) => {
  const [file] = e.target.files;
  e.target.value = '';
  if (!file) return;
  line.act({ kind: 'scanning' });
  try {
    const picture = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, 1600 / Math.max(picture.width, picture.height));
    const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(picture.width * scale), height: Math.round(picture.height * scale) });
    canvas.getContext('2d').drawImage(picture, 0, 0, canvas.width, canvas.height);
    const image = canvas.toDataURL('image/jpeg', 0.86).split(',')[1];
    const answer = await fetch('/api/scan', { method: 'POST', headers: { 'content-type': 'application/json', 'x-room': room, 'x-secret': secret }, body: JSON.stringify({ image }) });
    const draft = await answer.json();
    line.act({ kind: 'draft', draft: answer.ok ? draft : { error: draft.error } });
  } catch (error) {
    line.act({ kind: 'draft', draft: { error: error.message } });
  }
});

// --- Life of the page ------------------------------------------------------------------

let lock = null;
async function stayAwake() {
  try {
    lock = await navigator.wakeLock?.request('screen');
  } catch {}
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || !line) return;
  stayAwake();
  // After a long sleep some phones keep a dead connection: a reload gives back the same hand.
  setTimeout(() => line.socket.readyState !== 1 && location.reload(), 3500);
});

function connect() {
  line = new PhoneLine(room, secret, { direct: !query.has('relay') });
  window.handLine = line;
  line.addEventListener('seat', ({ detail }) => {
    document.documentElement.style.setProperty('--glove', GLOVES[detail.seat - 1]);
    pad.classList.remove('lost');
  });
  line.addEventListener('line', ({ detail }) => {
    pad.classList.add('lost');
    if (detail.code === 4001 || detail.code === 4003) {
      $('play').hidden = true;
      $('photo').hidden = true;
      $('welcome').hidden = false;
      $('open').hidden = true;
      $('w-error').textContent = t('noRoom');
    }
  });
  line.addEventListener('tell', ({ detail }) => {
    if ('holds' in detail && holding !== detail.holds) {
      holding = detail.holds;
      show();
    }
    if (detail.buzz) navigator.vibrate?.(detail.buzz);
    if ('reads' in detail) reads = detail.reads;
    if ('lobby' in detail) {
      $('photo').hidden = !detail.lobby;
      $('finish').disabled = detail.lobby;
    }
  });
  let last = performance.now();
  // A timer, not a drawing loop: the pose must leave even when nothing changes on the phone.
  setInterval(() => {
    const now = performance.now();
    useKeys((now - last) / 1000);
    last = now;
    sample();
    line.pose(state);
  }, 1000 / 60);
  setInterval(() => {
    const d = line.delay();
    $('line').textContent = d ? `${t(line.path)}, ${Math.round(d.p50)} ms` : t('connecting');
  }, 1000);
}

$('open').onclick = async () => {
  $('open').disabled = true;
  await choose();
  if (matchMedia('(pointer: coarse)').matches) {
    await document.documentElement.requestFullscreen?.().catch(() => {});
    await screen.orientation?.lock?.('portrait').catch(() => {});
  }
  stayAwake();
  $('tilt').hidden = mode !== 'touch';
  if (query.has('hold') || (mode === 'touch' && matchMedia('(pointer: fine)').matches)) setHold(true);
  $('welcome').hidden = true;
  $('play').hidden = false;
  words();
  connect();
};

if (!room || !secret) {
  $('open').hidden = true;
  $('w-error').textContent = t('noRoom');
}
words();
if (query.has('auto')) $('open').click();
