// Is the server really usable by a class? Usage: node check.mjs https://NAME
const base = (process.argv[2] ?? '').replace(/\/$/, '');
if (!/^https?:\/\//.test(base)) {
  console.error('usage: node check.mjs https://NAME');
  process.exit(2);
}
let failed = 0;
const line = (ok, text) => {
  console.log(`${ok ? 'ok    ' : 'FAILED'} ${text}`);
  if (!ok) failed++;
};
const wait = (socket, test, ms = 6000) => new Promise((ok, no) => {
  const late = setTimeout(() => no(new Error('no answer')), ms);
  socket.addEventListener('message', function hear({ data }) {
    const m = test(data);
    if (!m) return;
    clearTimeout(late);
    socket.removeEventListener('message', hear);
    ok(m);
  });
});
const type = (name) => (data) => {
  if (typeof data !== 'string') return null;
  const m = JSON.parse(data);
  return m.type === name ? m : null;
};
const open = async (hello) => {
  const socket = new WebSocket(`${base.replace(/^http/, 'ws')}/ws`, { headers: { origin: base } });
  socket.binaryType = 'arraybuffer';
  await new Promise((ok, no) => Object.assign(socket, { onopen: ok, onerror: () => no(new Error('WebSocket refused')) }));
  socket.send(JSON.stringify(hello));
  return socket;
};

try {
  const health = await fetch(`${base}/api/health`);
  const state = await health.json();
  line(health.ok && state.ok, `health, AI mode ${state.ai}${state.model ? `, model ${state.model}` : ''}`);
  line(health.headers.get('content-security-policy')?.includes("default-src 'self'"), 'security headers');
  line((await fetch(`${base}/hand/`)).ok && (await fetch(`${base}/screen/`)).ok, 'pages of the phone and of the screen');
  line((await fetch(`${base}/teacher/`)).ok && (await fetch(`${base}/api/classes`, { method: 'POST', body: '{}' })).status === 403, 'page of the teacher, and no class opens without the PIN');

  const room = await (await fetch(`${base}/api/rooms`, { method: 'POST' })).json();
  line(room.links[0].link.startsWith(base.startsWith('https') ? base : 'http'), `the QR code opens ${room.links[0].link.split('#')[0]}`);
  const screen = await open({ type: 'screen', room: room.room, owner: room.owner });
  await wait(screen, type('ready'));
  const joined = wait(screen, type('joined'));
  const hand = await open({ type: 'hand', room: room.room, secret: room.secret });
  await wait(hand, type('seat'));
  await joined;
  const trips = [];
  for (let i = 0; i < 40; i++) {
    const packet = new Uint8Array(20);
    packet[0] = 1;
    packet[19] = i;
    const back = wait(screen, (d) => typeof d !== 'string' && new Uint8Array(d).at(-1) === i);
    const start = performance.now();
    hand.send(packet);
    await back;
    trips.push(performance.now() - start);
  }
  trips.sort((a, b) => a - b);
  line(true, `relay through the server: median ${trips[20].toFixed(0)} ms, 95 % under ${trips[37].toFixed(0)} ms (from this PC and back)`);
  screen.close();
  hand.close();
} catch (e) {
  line(false, e.message);
}
process.exitCode = failed ? 1 : 0;
