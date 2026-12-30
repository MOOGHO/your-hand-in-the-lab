// The camera of this device, and the hand that it sees.

import { CameraHand } from '/shared/camera-hand.js';

const BONES = [[0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [5, 9, 10, 11, 12], [9, 13, 14, 15, 16], [13, 17, 18, 19, 20], [0, 17]];

export class Camera extends EventTarget {
  // "pose" and "at" are read by the bench like those of a phone.
  hand = { seat: 5, id: 'camera', pose: null, at: 0 };
  times = [];
  // Images per second, and how long the hand of the screen can be late, in seconds.
  rate = null;
  late = 0.3;
  #came = [];

  constructor(video, canvas) {
    super();
    Object.assign(this, { video, canvas, g: canvas.getContext('2d') });
  }

  // Throws the error of the browser: refused, or no camera.
  async open() {
    if (!navigator.mediaDevices || !window.OffscreenCanvas) throw new DOMException('no camera here', 'NotSupportedError');
    await this.wake();
    this.worker = new Worker('/eye.js');
    await new Promise((ok, no) => {
      this.worker.onerror = (e) => no(new Error(e.message));
      this.worker.onmessage = ({ data }) => (data.error ? no(new Error(data.error)) : ok());
    }).catch((error) => {
      this.sleep();
      this.worker.terminate();
      throw error;
    });
    this.worker.onmessage = ({ data }) => this.#answer(data);
    this.setAgain();
    this.#next();
  }

  // The camera films only while a lab is played. The setting of the hand is kept.
  async wake() {
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } } });
    this.video.srcObject = this.stream;
    await this.video.play();
  }

  sleep() {
    for (const track of this.stream?.getTracks() ?? []) track.stop();
    this.video.srcObject = null;
    this.stream = null;
    this.hand.pose = null;
    this.#came = [];
  }

  setAgain() {
    this.model = new CameraHand();
    this.hand.pose = null;
    this.emit('step');
  }

  emit(type) {
    this.dispatchEvent(new Event(type));
  }

  // One image at a time: a slow phone looks at fewer images, never at old ones.
  #next() {
    const { video } = this;
    const look = async () => {
      if (!this.stream) return;
      const image = await createImageBitmap(video).catch(() => null);
      if (!image) return void setTimeout(() => this.#next(), 200);
      this.aspect = image.width / image.height;
      this.worker.postMessage(image, [image]);
    };
    if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(look);
    else requestAnimationFrame(look);
  }

  #answer({ points, ms, error }) {
    if (error) console.warn('camera:', error);
    const { model, hand } = this;
    const { step } = model;
    this.seen = Boolean(points);
    this.#came = [...this.#came, performance.now()].slice(-20);
    if (this.#came.length === 20) {
      this.rate = 19000 / (this.#came[19] - this.#came[0]);
      this.late = Math.max(0.3, 4 / this.rate);
    }
    this.times.push(ms);
    if (this.times.length > 200) this.times.shift();
    const state = model.see(points ?? null, this.aspect, performance.now());
    if (state) Object.assign(hand, { pose: state, at: performance.now() });
    if (model.step !== step) this.emit('step');
    this.#draw(points);
    this.#next();
  }

  // What the machine sees: the bones only, like in a mirror.
  #draw(points) {
    const { canvas, g } = this;
    const w = (canvas.width = 320);
    const h = (canvas.height = Math.round(320 / this.aspect));
    if (!points) return;
    g.strokeStyle = this.model.state.grab ? '#ffd21f' : '#fff';
    g.lineWidth = 7;
    g.lineJoin = g.lineCap = 'round';
    for (const bone of BONES) {
      g.beginPath();
      for (const i of bone) g.lineTo((1 - points[i][0]) * w, points[i][1] * h);
      g.stroke();
    }
  }
}
