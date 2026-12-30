// Serves the filmed hand to a page of the application, from another address and only for a measure.

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const FILES = { '/film.js': 'measure/film/film.js', '/hand.glb': 'measure/film/hand.glb', '/GLTFLoader.js': 'node_modules/three/examples/jsm/loaders/GLTFLoader.js', '/BufferGeometryUtils.js': 'node_modules/three/examples/jsm/utils/BufferGeometryUtils.js', '/SkeletonUtils.js': 'node_modules/three/examples/jsm/utils/SkeletonUtils.js' };
export async function openStudio() {
  const studio = createServer(async ({ url }, res) => {
  const file = FILES[url] ?? `node_modules/three/build${url}`;
  let data = await readFile(new URL(`../../${file}`, import.meta.url)).catch(() => null);
  if (data && file.endsWith('.js')) data = data.toString().replace(/from 'three'/g, "from './three.module.js'").replace(/'\.\.\/utils\//g, "'./");
  res.writeHead(data ? 200 : 404, { 'access-control-allow-origin': '*', 'content-type': file.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' });
  res.end(data);
});
  await new Promise((ok) => studio.listen(0, '127.0.0.1', ok));
  return { url: `http://127.0.0.1:${studio.address().port}`, close: () => studio.close() };
}
