// The open rooms, kept in DCS for Redis. When the server restarts, for example to install a new version,
// the classes find their room again and each phone finds its hand. If Redis stops, the lab continues without it.

import { createClient } from 'redis';

const KEY = 'hand-lab:rooms';

export async function roomMemory(url) {
  const client = createClient({ url, socket: { reconnectStrategy: (n) => Math.min(5000, 200 * n) } });
  let told = false;
  client.on('error', (e) => {
    if (!told) console.error(`Redis: ${e.message}`);
    told = true;
  });
  client.on('ready', () => (told = false));
  await client.connect();
  const quietly = (work) => work.catch(() => {});
  return {
    save: (room) => quietly(client.hSet(KEY, room.code, JSON.stringify(room))),
    forget: (code) => quietly(client.hDel(KEY, code)),
    all: async () => Object.values(await client.hGetAll(KEY)).map((text) => JSON.parse(text)),
    close: () => client.close(),
  };
}
