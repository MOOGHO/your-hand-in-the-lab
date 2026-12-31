// The eye of the camera can look in several ways. This file chooses the one that suits the device.
// A good graphics card runs the full hand model. Without one, the small model on the processor is several times faster.

// The three ways of web/eye.js go from the finest, 0, to the lightest.
const LAST = 2;
// Milliseconds for one image. The full model stays even when it is rather slow, because the small one loses some hands:
// our filmed titrations reach the end with 6 images per second and the full model. The small model must be faster than that.
const ENOUGH_MS = [200, 90, 90];
// The first images after a change also load and prepare the model.
const PREPARE = 2;
const LOOK = 5;

export class Way {
  // small: a device with little memory, or a pupil who saves data, never loads the full model.
  // The small one loses an open hand that points straight at the camera, so the others begin with the full one.
  // known: the way that this device found the last time.
  constructor({ small = false, known = null } = {}) {
    this.now = known ?? (small ? 1 : 0);
    this.times = [];
    this.tried = [];
    this.done = false;
    // true when even the best way is slow: one hand only, and a lighter drawing.
    this.weak = false;
  }

  // ms: the time of one image with a hand in it. Returns true when the way changes.
  see(ms) {
    if (this.done) return false;
    this.times.push(ms);
    const seen = this.times.slice(PREPARE).sort((a, b) => a - b);
    // Far too slow: no need to look five times.
    if (this.times.length < LOOK && !(seen[0] > 270)) return false;
    const usual = seen[seen.length >> 1];
    this.tried.push({ way: this.now, usual });
    this.times = [];
    const before = this.now;
    if (usual >= ENOUGH_MS[this.now] && this.now < LAST) this.now++;
    else {
      const best = this.tried.reduce((a, b) => (b.usual < a.usual ? b : a));
      Object.assign(this, { now: best.way, done: true, weak: best.usual >= ENOUGH_MS[best.way] });
    }
    return this.now !== before;
  }
}
