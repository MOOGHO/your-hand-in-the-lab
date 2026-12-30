// Drives a real Chrome or Edge through its debugging protocol, without any library.
// Each run has its own port and its own empty profile.

import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const PLACES = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
];

export const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));

export async function launch({ width = 1600, height = 900, args = [] } = {}) {
  const program = PLACES.find((p) => p && existsSync(p));
  if (!program) throw new Error('no Chrome found: set CHROME to its path');
  const profile = mkdtempSync(join(tmpdir(), 'hand-lab-'));
  const child = spawn(program, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, `--window-size=${width},${height}`,
    '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--ignore-certificate-errors', '--autoplay-policy=no-user-gesture-required',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', ...args, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const address = await new Promise((ok, no) => {
    let text = '';
    const late = setTimeout(() => no(new Error('Chrome did not start')), 20000);
    child.stderr.on('data', (d) => {
      text += d;
      const m = /DevTools listening on (ws:\S+)/.exec(text);
      if (m) {
        clearTimeout(late);
        ok(m[1]);
      }
    });
    child.on('exit', () => no(new Error('Chrome stopped')));
  });
  const socket = new WebSocket(address);
  await new Promise((ok, no) => Object.assign(socket, { onopen: ok, onerror: no }));
  let id = 0;
  const waiting = new Map();
  const listeners = new Set();
  socket.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) {
      const { ok, no } = waiting.get(m.id);
      waiting.delete(m.id);
      if (m.error) no(new Error(m.error.message));
      else ok(m.result);
    } else for (const l of listeners) l(m);
  };
  const send = (method, params = {}, sessionId) => new Promise((ok, no) => {
    waiting.set(++id, { ok, no });
    socket.send(JSON.stringify({ id, method, params, sessionId }));
  });

  // Each page has its own window, so that no page is in the background.
  async function page(url, { w = width, h = height, mobile = false, before = null, cpu = 1 } = {}) {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank', newWindow: true, width: w, height: h });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const call = (method, params) => send(method, params, sessionId);
    const errors = [];
    listeners.add((m) => {
      if (m.sessionId !== sessionId) return;
      if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
      if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) errors.push(m.params.args.map((a) => a.value ?? a.description).join(' '));
      if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errors.push(`${m.params.entry.text} ${m.params.entry.url ?? ''}`);
    });
    await Promise.all([call('Page.enable'), call('Runtime.enable'), call('Log.enable')]);
    await call('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile });
    if (before) await call('Page.addScriptToEvaluateOnNewDocument', { source: before });
    if (cpu > 1) await call('Emulation.setCPUThrottlingRate', { rate: cpu });
    if (mobile) await call('Emulation.setTouchEmulationEnabled', { enabled: true });
    const run = async (code) => {
      const r = await call('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true, userGesture: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
      return r.result.value;
    };
    const until = async (code, ms = 15000) => {
      for (const end = Date.now() + ms; Date.now() < end; await sleep(100)) if (await run(code).catch(() => false)) return true;
      throw new Error(`waited too long for: ${code}`);
    };
    const shot = async (file) => {
      const { data } = await call('Page.captureScreenshot', { format: file.endsWith('.jpg') ? 'jpeg' : 'png', ...(file.endsWith('.jpg') && { quality: 88 }) });
      writeFileSync(file, Buffer.from(data, 'base64'));
    };
    await call('Page.navigate', { url });
    return { call, run, until, shot, errors, close: () => send('Target.closeTarget', { targetId }) };
  }

  async function close() {
    await send('Browser.close').catch(() => {});
    await sleep(400);
    child.kill();
    await sleep(300);
    try {
      rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    } catch {}
  }
  return { page, close, send };
}

// Starts the server of the project on free ports.
export async function startServer(env = {}) {
  const [http, https] = [18000 + Math.floor(Math.random() * 2000), 21000 + Math.floor(Math.random() * 2000)];
  const child = spawn(process.execPath, ['server/index.js'], {
    cwd: new URL('..', import.meta.url), env: { ...process.env, HTTP_PORT: http, PORT: https, DATABASE: ':memory:', TEACHER_PIN: '424242', AI_MODE: 'off', ...env }, stdio: ['ignore', 'pipe', 'inherit'],
  });
  await new Promise((ok, no) => {
    child.stdout.on('data', (d) => /AI:/.test(d) && ok());
    child.on('exit', () => no(new Error('the server stopped')));
  });
  return { url: `http://localhost:${http}`, secure: `https://localhost:${https}`, https, child, stop: () => child.kill() };
}
