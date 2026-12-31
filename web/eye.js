// A worker: it receives the images of the camera and answers with the 21 points of each hand.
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

// Full model on the graphics card, small model on the card, small model on the processor. shared/ways.js chooses, and the address gives the first one.
const WAYS = [{ modelComplexity: 1, useCpuInference: false }, { modelComplexity: 0, useCpuInference: false }, { modelComplexity: 0, useCpuInference: true }];

const hands = new Hands({ locateFile: (file) => FROM + file });
// A hand low in the image is hard to find again: a lower limit for the first look, then the second model still refuses what is not a hand.
hands.setOptions({ maxNumHands: 2, ...WAYS[Number(self.location.search.slice(1))], minDetectionConfidence: 0.3, minTrackingConfidence: 0.5 });
let found = [];
hands.onResults(({ multiHandLandmarks = [] }) => {
  found = multiHandLandmarks.map((hand) => hand.map(({ x, y, z }) => [x, y, z]));
});

async function look(image) {
  const start = performance.now();
  await hands.send({ image });
  image.close?.();
  return performance.now() - start;
}

// The first image takes a few seconds: an empty one is used for it.
const ready = look(new OffscreenCanvas(64, 48)).then(() => postMessage({ ready: true }), (error) => postMessage({ error: String(error) }));

// A number says how many hands to look for: while one is missing, each image takes longer.
onmessage = async ({ data }) => {
  await ready;
  if (typeof data === 'number') return hands.setOptions({ maxNumHands: data });
  if (data.way !== undefined) return hands.setOptions(WAYS[data.way]);
  try {
    const ms = await look(data);
    postMessage({ found, ms });
  } catch (error) {
    postMessage({ error: String(error) });
  }
};
