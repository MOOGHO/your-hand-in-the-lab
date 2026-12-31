// Is a hand closed around something? A small neural network, trained by us, answers from the shape of the hand.
// measure/grip.js films a 3D hand, trains this network and writes its numbers in grip-model.js.

import { MODELS } from './grip-model.js';

const FINGERS = [[5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20], [1, 2, 3, 4]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const length = (v) => Math.sqrt(dot(v, v));
const unit = (v) => v.map((x) => x / (length(v) || 1));
const angle = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(a, b) / (length(a) * length(b) || 1))));

// 50 numbers that do not depend on the place or the size of the hand, and that are the same for a left and a right hand:
// for each finger the bend of its joints and how far its end is from its root, the distances from the thumb,
// how the hand is turned towards the camera, and where the end of each finger is, seen from the palm.
export function shapeOf(points, aspect) {
  const p = points.map(([x, y, z]) => [x * aspect, y, z * aspect]);
  const between = (a, b) => [p[b][0] - p[a][0], p[b][1] - p[a][1], p[b][2] - p[a][2]];
  const palm = [0, 1, 2].map((i) => (p[5][i] + p[9][i] + p[13][i] + p[17][i]) / 4);
  const wrist = palm.map((v, i) => v - p[0][i]);
  const size = length(between(17, 5)) + length(wrist) || 1;
  const fingers = FINGERS.flatMap(([a, b, c, d]) => [
    angle(between(0, a), between(a, b)), angle(between(a, b), between(b, c)), angle(between(b, c), between(c, d)),
    angle(between(0, a), between(c, d)), length(between(a, d)) / size,
  ]);
  const thumb = [5, 6, 7, 8, 12, 16, 20].map((i) => length(between(4, i)) / size);
  const arm = unit(wrist);
  const knuckles = between(5, 17);
  const line = unit(knuckles.map((v, i) => v - dot(knuckles, arm) * arm[i]));
  const front = [arm[1] * line[2] - arm[2] * line[1], arm[2] * line[0] - arm[0] * line[2], arm[0] * line[1] - arm[1] * line[0]];
  const ends = [4, 8, 12, 16, 20].flatMap((i) => {
    const end = palm.map((v, k) => (p[i][k] - v) / size);
    return [dot(end, arm), dot(end, line), Math.abs(dot(end, front))];
  });
  return [...fingers, ...thumb, arm[2], line[2], Math.abs(front[2]), ...ends];
}

// The network: one layer of neurons that stay at 0 under their limit, then a sum. The last number of each list is the bias.
export const answer = ({ inner, outer }, x) => inner.reduce((sum, neuron, k) => sum + outer[k] * Math.max(0, x.reduce((s, v, i) => s + v * neuron[i], neuron[x.length])), outer[inner.length]);

// Above 0 for a closed hand, under 0 for an open one. The farther from 0, the surer.
// eye: "full" or "small", the model that found the points. The small one is less exact, so it has its own network.
export function closedness(points, aspect, eye = 'full') {
  const model = MODELS[eye];
  return answer(model, shapeOf(points, aspect).map((v, i) => (v - model.middle[i]) / model.spread[i]));
}
