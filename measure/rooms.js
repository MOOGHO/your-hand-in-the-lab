// How many classes can one server hold when every phone goes through it (the worst case)?
// Every phone sends its poses through the server, about 20 to 30 per second (the timers of Windows are coarse). With WebRTC, the poses do not touch the server.

import { startServer, sleep } from './browser.js';
import { quantile, save } from './score.js';

const server = await startServer({ BEHIND_PROXY: '1', HOST: '127.0.0.1' });
const ws = async (hello) => {
  const s = new WebSocket(`${server.url.replace('http', 'ws')}/ws`, { headers: { origin: server.url, 'x-forwarded-for': `10.${Math.random() * 255 | 0}.${Math.random() * 255 | 0}.${Math.random() * 255 | 0}` } });
  s.binaryType = 'arraybuffer';
  await new Promise((ok, no) => Object.assign(s, { onopen: ok, onerror: () => no(new Error('refused')) }));
  s.send(JSON.stringify(hello));
  return s;
};
const steps = [];
const all = [];
const timers = [];
let trips = [];
let sent = 0;
try {
  for (const goal of [10, 100, 200]) {
    while (all.length < goal) {
      const room = await (await fetch(`${server.url}/api/rooms`, { method: 'POST', headers: { 'x-forwarded-for': `10.9.${all.length >> 8}.${all.length & 255}` } })).json();
      const screen = await ws({ type: 'screen', room: room.room, owner: room.owner });
      screen.onmessage = ({ data }) => typeof data !== 'string' && trips.push(performance.now() - new DataView(data).getFloat64(1));
      for (let i = 0; i < 4; i++) {
        const hand = await ws({ type: 'hand', room: room.room, secret: room.secret });
        const packet = new DataView(new ArrayBuffer(20));
        timers.push(setInterval(() => {
          packet.setFloat64(0, performance.now());
          hand.send(packet.buffer);
          sent++;
        }, 1000 / 30));
      }
      all.push(room);
    }
    await sleep(500);
    trips = [];
    sent = 0;
    const start = performance.now();
    await sleep(4000);
    const seconds = (performance.now() - start) / 1000;
    steps.push({ classes: goal, phones: goal * 4, posesPerSecond: Math.round(trips.length / seconds), arrived: `${((100 * trips.length) / sent).toFixed(0)} %`, p50: Number(quantile(trips, 0.5).toFixed(2)), p95: Number(quantile(trips, 0.95).toFixed(2)) });
    console.log(steps.at(-1));
  }
} finally {
  timers.forEach(clearInterval);
  server.stop();
}
save('rooms', { limit: 'clients and server on the same PC and the clients share one Node process, so the real limit of the server is higher; the network is not in the delay', steps });
process.exit(0);
