// From the orientation of the phone to the hand on the bench.
// yaw + = right, pitch + = up, roll + = clockwise for the student. Angles in radians unless said otherwise.

const D = Math.PI / 180;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// "Up" seen from the phone. It does not use alpha, so the compass cannot disturb it.
export function upFromAngles({ beta, gamma }) {
  const b = beta * D;
  const g = gamma * D;
  return [-Math.cos(b) * Math.sin(g), Math.sin(b), Math.cos(b) * Math.cos(g)];
}

// Phones without a gyroscope: gravity alone gives the same vector.
export function upFromGravity({ x, y, z }) {
  const n = Math.hypot(x, y, z);
  return n > 1 ? [x / n, y / n, z / n] : null;
}

// Horizontal direction of a vector fixed to the phone, with R = Rz(alpha) Rx(beta) Ry(gamma).
function heading({ alpha, beta, gamma }, v) {
  const [a, b, g] = [alpha * D, beta * D, gamma * D];
  const [sa, ca, sb, cb, sg, cg] = [Math.sin(a), Math.cos(a), Math.sin(b), Math.cos(b), Math.sin(g), Math.cos(g)];
  const x = v[0] * (ca * cg - sa * sb * sg) - v[1] * sa * cb + v[2] * (ca * sg + sa * sb * cg);
  const y = v[0] * (sa * cg + ca * sb * sg) + v[1] * ca * cb + v[2] * (sa * sg - ca * sb * cg);
  return Math.atan2(x, y);
}

// The pose held when "centre" is pressed becomes yaw 0, pitch 0, roll 0, whatever the grip.
export function centre(up, angles) {
  const s = Math.abs(up[1]) < 0.7 ? [0, 1, 0] : [0, 0, -Math.sign(up[1])];
  const k = dot(s, up);
  const n = Math.sqrt(1 - k * k);
  const f = s.map((v, i) => (v - k * up[i]) / n);
  return { f, r: cross(f, up), u: up, heading: angles ? heading(angles, f) : 0 };
}

export function pose(up, angles, c) {
  const s = Math.max(-1, Math.min(1, dot(up, c.f)));
  return {
    yaw: angles ? wrap(heading(angles, c.f) - c.heading) : null,
    pitch: Math.asin(s),
    roll: Math.atan2(-dot(up, c.r), dot(up, c.u)),
    valid: Math.abs(s) < 0.94,
  };
}

const YAW_RANGE = 26 * D;
const PITCH_RANGE = 20 * D;
// Nobody turns the wrist exactly around the aiming line, so turning also moves the aim, by up to 6 cm.
// While an object is held, the position leaves the aim from 6 degrees of roll, and is anchored from 18 degrees.
const TURN_STARTS = 6 * D;
const TURN_ENDS = 18 * D;

// Keeps the state that a single reading cannot give: continuous roll, anchored position while pouring.
export class HandTracker {
  #centre = null;
  #roll = 0;
  #anchor = null;
  #aim = { x: 0, y: 0 };
  thumb = 0;
  x = 0;
  y = 0;

  recentre() {
    this.#centre = null;
  }

  // Returns { x, y } in -1..1 and the tilt in degrees.
  update(up, angles, holding) {
    if (!this.#centre) {
      this.#centre = centre(up, angles);
      this.#roll = 0;
      this.thumb = 0;
    }
    const p = pose(up, angles, this.#centre);
    if (p.valid) this.#roll += wrap(p.roll - this.#roll);
    const clamp = (v) => Math.max(-1.15, Math.min(1.15, v));
    if (p.yaw === null) this.#aim.x = clamp(this.thumb);
    else if (p.valid) this.#aim.x = clamp(p.yaw / YAW_RANGE);
    this.#aim.y = clamp(p.pitch / PITCH_RANGE);
    const turn = holding ? Math.max(0, Math.min(1, (Math.abs(this.#roll) - TURN_STARTS) / (TURN_ENDS - TURN_STARTS))) : 0;
    if (!this.#anchor || turn === 0) this.#anchor = { ...this.#aim };
    this.x = this.#aim.x + (this.#anchor.x - this.#aim.x) * turn;
    this.y = this.#aim.y + (this.#anchor.y - this.#aim.y) * turn;
    return { x: this.x, y: this.y, tilt: this.#roll / D };
  }
}

// The bench seen by the hand: x from -44 to 44 cm, y from 2 to 44 cm.
export const toBench = (x, y) => ({ x: x * 44, y: Math.max(1, 23 + y * 21) });

// One Euro filter (Casiez, Roussel, Vogel, 2012): steady when slow, quick when fast.
export class OneEuro {
  constructor(minCutoff, beta, dCutoff = 1) {
    Object.assign(this, { minCutoff, beta, dCutoff, value: null, speed: 0 });
  }

  next(x, dt) {
    if (this.value === null || !(dt > 0)) return (this.value ??= x);
    const alpha = (cutoff) => 1 / (1 + 1 / (2 * Math.PI * cutoff * dt));
    this.speed += alpha(this.dCutoff) * ((x - this.value) / dt - this.speed);
    this.value += alpha(this.minCutoff + this.beta * Math.abs(this.speed)) * (x - this.value);
    return this.value;
  }
}
