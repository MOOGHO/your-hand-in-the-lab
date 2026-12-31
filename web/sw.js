// Cora without Internet: each file that this device has used once is kept on it.
// The network always comes first, so a new version is seen as soon as there is a network.

const PATIENCE_MS = 4000;

addEventListener('install', () => skipWaiting());
addEventListener('activate', (e) => e.waitUntil(clients.claim()));

async function answer(request, key) {
  const kept = await caches.open('cora');
  const fresh = fetch(request).then(async (response) => {
    // The eye weighs several MB: it is written again only when it has changed.
    const tag = response.headers.get('etag');
    if (response.ok && !(tag && tag === (await kept.match(key))?.headers.get('etag'))) await kept.put(key, response.clone());
    return response;
  });
  const first = await Promise.race([fresh.catch(() => null), new Promise((ok) => setTimeout(ok, PATIENCE_MS))]);
  return first ?? (await kept.match(key)) ?? fresh;
}

addEventListener('fetch', (e) => {
  const { origin, pathname } = new URL(e.request.url);
  if (e.request.method !== 'GET' || origin !== location.origin || pathname.startsWith('/api/')) return;
  // "/screen/?class=ABCD" and "/screen/" are the same page.
  e.respondWith(answer(e.request, e.request.mode === 'navigate' ? pathname : e.request.url));
});
