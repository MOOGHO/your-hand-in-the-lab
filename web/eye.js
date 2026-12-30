// A worker: it receives the images of the camera and answers with the 21 points of one hand.
// The images stay in the memory of this device: nothing here can send them, and nothing keeps them.

const FROM = '/vendor/hands/';

// MediaPipe expects a page. Here is the little that it uses of it.
self.window = self;
self.document = {
  body: {
    appendChild(script) {
      importScripts(script.src);
      script.load();
    },
  },
  createElement: (tag) => (tag === 'canvas' ? new OffscreenCanvas(1, 1) : {
    setAttribute(name, value) {
      this[name] = value;
    },
    addEventListener(name, f) {
      this[name] = f;
    },
  }),
  addEventListener() {},
};
importScripts(`${FROM}hands.js`);

const hands = new Hands({ locateFile: (file) => FROM + file });
hands.setOptions({ maxNumHands: 1, modelComplexity: 1, minDetectionConfidence: 0.5, minTrackingConfidence: 0.5 });
let points = null;
hands.onResults(({ multiHandLandmarks: [hand] = [] }) => {
  points = hand?.map(({ x, y, z }) => [x, y, z]) ?? null;
});

async function look(image) {
  const start = performance.now();
  await hands.send({ image });
  image.close?.();
  return performance.now() - start;
}

// The first image takes a few seconds: an empty one is used for it.
const ready = look(new OffscreenCanvas(64, 48)).then(() => postMessage({ ready: true }), (error) => postMessage({ error: String(error) }));

onmessage = async ({ data }) => {
  await ready;
  try {
    const ms = await look(data);
    postMessage({ points, ms });
  } catch (error) {
    postMessage({ error: String(error) });
  }
};
