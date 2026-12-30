// Numeric check of the phone-to-hand mapping. Run: node 2-sensors-check.mjs
// Signs: yaw + = right, pitch + = up, roll + = clockwise as the student sees it (same sign as gamma).

// ---------- code under test (the same text is in the report) ----------
const D = Math.PI / 180;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const unwrap = (prev, a) => prev + wrap(a - prev);            // use before any filter

// "Up" seen from the phone. Independent of alpha.
const upOf = e => {
  const b = e.beta * D, g = e.gamma * D;
  return [-Math.cos(b) * Math.sin(g), Math.sin(b), Math.cos(b) * Math.cos(g)];
};
// Compass-like angle (+ = right) of a phone-fixed vector v, with R = Rz(alpha) Rx(beta) Ry(gamma).
function heading(e, v) {
  const a = e.alpha * D, b = e.beta * D, g = e.gamma * D;
  const sa = Math.sin(a), ca = Math.cos(a), sb = Math.sin(b), cb = Math.cos(b), sg = Math.sin(g), cg = Math.cos(g);
  const x = v[0] * (ca * cg - sa * sb * sg) - v[1] * sa * cb + v[2] * (ca * sg + sa * sb * cg);
  const y = v[0] * (sa * cg + ca * sb * sg) + v[1] * ca * cb + v[2] * (sa * sg - ca * sb * cg);
  return Math.atan2(x, y);
}
// "Centre" button: whatever the grip, this pose becomes yaw 0, pitch 0, roll 0.
function centre(up, e) {
  const s = Math.abs(up[1]) < 0.7 ? [0, 1, 0] : [0, 0, -Math.sign(up[1])];   // top edge, or back of the phone if upright
  const k = dot(s, up), n = Math.sqrt(1 - k * k);
  const f = s.map((v, i) => (v - k * up[i]) / n);
  return { f, r: cross(f, up), u: up, heading: e ? heading(e, f) : 0 };
}
function hand(up, e, c) {                                     // e = null when the phone has no gyroscope
  const s = Math.max(-1, Math.min(1, dot(up, c.f)));
  return {
    yaw: e ? wrap(heading(e, c.f) - c.heading) : null,        // null: move sideways with the thumb
    pitch: Math.asin(s),
    roll: Math.atan2(-dot(up, c.r), dot(up, c.u)),
    valid: Math.abs(s) < 0.94                                 // beyond 70 degrees keep the last yaw and roll
  };
}
// ---------- end of the code under test ----------

// The idea of the stack: forward = R*(0,1,0), roll of R*(1,0,0) around forward against the horizontal.
function topEdge(e) {
  const a = e.alpha * D, b = e.beta * D, g = e.gamma * D;
  const sa = Math.sin(a), ca = Math.cos(a), sb = Math.sin(b), cb = Math.cos(b), sg = Math.sin(g), cg = Math.cos(g);
  const x = [ca * cg - sa * sb * sg, sa * cg + ca * sb * sg, -cb * sg], y = [-sa * cb, ca * cb, sb];
  const n = Math.hypot(y[0], y[1]), rh = [y[1] / n, -y[0] / n, 0], up = cross(rh, y);
  return { yaw: Math.atan2(y[0], y[1]), pitch: Math.asin(Math.max(-1, Math.min(1, y[2]))), roll: -Math.atan2(dot(x, up), dot(x, rh)) };
}

// ---------- independent ground truth ----------
// Rotation around an axis (Rodrigues): no Euler angle formula shared with the code under test.
const rot = (v, k, t) => {
  const c = Math.cos(t), s = Math.sin(t), kv = cross(k, v), d = dot(k, v) * (1 - c);
  return v.map((q, i) => q * c + kv[i] * s + k[i] * d);
};
const turnAll = (p, k, t) => ({ x: rot(p.x, k, t * D), y: rot(p.y, k, t * D), z: rot(p.z, k, t * D) });
// Phone axes for a wanted yaw (right), pitch (up), roll (clockwise from behind), in degrees.
function pose(yaw, pitch, roll) {
  let p = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
  p = turnAll(p, [0, 0, 1], -yaw); p = turnAll(p, p.x, pitch); return turnAll(p, p.y, roll);
}
// Axes to spec angles: alpha [0,360), beta [-180,180), gamma [-90,90), rounded to 0.1 degree as in the spec.
function event({ x, y, z }, step = 0.1) {
  let a, b, g; const as = Math.asin(Math.max(-1, Math.min(1, y[2])));
  if (Math.hypot(x[2], z[2]) < 1e-9) { a = Math.atan2(x[1], x[0]); b = as; g = 0; }       // exact pole
  else if (z[2] > 0) { a = Math.atan2(-y[0], y[1]); b = as; g = Math.atan2(-x[2], z[2]); }
  else { a = Math.atan2(y[0], -y[1]); b = -as; b += b >= 0 ? -Math.PI : Math.PI; g = Math.atan2(x[2], -z[2]); }
  const q = v => step ? Math.round(v / D / step) * step : v / D;
  return { alpha: (q(a) + 360) % 360, beta: q(b), gamma: q(g) };
}
const err = (a, b) => Math.abs(wrap(a - b)) / D, f1 = v => v.toFixed(2);
const read = (p, c) => { const e = event(p); return hand(upOf(e), e, c); };
const centreOn = p => { const e = event(p); return centre(upOf(e), e); };

console.log('1. Top-edge formula against ground truth: largest error in degrees, all yaws and rolls (off-grid values)');
for (const p of [0, 30, 60, 70, 80, 85, 89]) {
  let m = [0, 0, 0], exact = 0;
  for (let y = -179.63; y < 180; y += 5) for (let r = -177.41; r < 180; r += 5) {
    const h = topEdge(event(pose(y, p + 0.137, r))), h0 = topEdge(event(pose(y, p + 0.137, r), 0));
    m = [Math.max(m[0], err(h.yaw, y * D)), Math.max(m[1], err(h.pitch, (p + 0.137) * D)), Math.max(m[2], err(h.roll, r * D))];
    exact = Math.max(exact, err(h0.yaw, y * D), err(h0.pitch, (p + 0.137) * D), err(h0.roll, r * D));
  }
  console.log(`  pitch ${p}: angles rounded to 0.1 -> yaw ${f1(m[0])} pitch ${f1(m[1])} roll ${f1(m[2])} | not rounded ${exact.toExponential(1)}`);
}

console.log('2. New code: any grip, centre, then a known move: largest error in degrees (yaw +-60, pitch +-50, all rolls)');
for (const grip of [[0, 0], [35, 0], [35, 25], [60, 0], [89, 0], [90, 0], [90, 20], [-60, 0]]) {
  let m = [0, 0, 0]; const g = pose(17.23, grip[0], grip[1]), c = centreOn(g), h0 = read(g, c);
  const F = [Math.sin(c.heading), Math.cos(c.heading), 0], R = [F[1], -F[0], 0];
  for (let y = -60; y <= 60; y += 10) for (let p = -50; p <= 50; p += 10) for (let r = -170; r <= 180; r += 10) {
    const h = read(turnAll(turnAll(turnAll(g, F, r), R, p), [0, 0, 1], -y), c);
    m = [Math.max(m[0], err(h.yaw, y * D)), Math.max(m[1], err(h.pitch, p * D)), Math.max(m[2], err(h.roll, r * D))];
  }
  console.log(`  grip pitch ${grip[0]} roll ${grip[1]}: at centre ${f1(Math.max(Math.abs(h0.yaw), Math.abs(h0.pitch), Math.abs(h0.roll)) / D)} | yaw ${f1(m[0])} pitch ${f1(m[1])} roll ${f1(m[2])}`);
}

console.log('3. Phone held upright (top edge pitch 85), small moves');
{
  const g = pose(0, 85, 0), c = centreOn(g), t0 = topEdge(event(g));
  for (const [name, k, t] of [['tip back 10', [1, 0, 0], 10], ['lean sideways 10', [0, 1, 0], 10]]) {
    const a = turnAll(g, k, t), o = topEdge(event(a)), n = read(a, c);
    console.log(`  ${name}: top-edge yaw jumps ${f1(wrap(o.yaw - t0.yaw) / D)} | new code yaw ${f1(n.yaw / D)} pitch ${f1(n.pitch / D)} roll ${f1(n.roll / D)}`);
  }
}

console.log('4. Smoothing alpha, beta, gamma one by one while pouring from 85 to 95 degrees, pitch 10');
{
  const a = event(pose(0, 10, 85)), b = event(pose(0, 10, 95));
  const h = topEdge({ alpha: (a.alpha + b.alpha) / 2, beta: (a.beta + b.beta) / 2, gamma: (a.gamma + b.gamma) / 2 });
  console.log('  at 85:', JSON.stringify(a), 'at 95:', JSON.stringify(b));
  console.log(`  mean of the angles -> yaw ${f1(h.yaw / D)} pitch ${f1(h.pitch / D)} roll ${f1(h.roll / D)}, expected 0 / 10 / 90`);
}

console.log('5. Pouring moves the pointer: 90 degree turn around a level forearm, phone at an angle to the forearm');
for (const [up, side] of [[20, 0], [30, 0], [0, 20], [30, 15]]) {
  const g = pose(side, up, 0), c = centreOn(g), o0 = topEdge(event(g)); let o = 0, n = 0;
  for (let t = 0; t <= 90; t += 5) {
    const a = turnAll(g, [0, 1, 0], t), p = topEdge(event(a)), h = read(a, c);
    o = Math.max(o, Math.hypot(wrap(p.yaw - o0.yaw), p.pitch - o0.pitch) / D);
    n = Math.max(n, Math.hypot(h.yaw, h.pitch) / D);
  }
  console.log(`  phone ${up} up, ${side} sideways: pointer moves ${f1(o)} (top edge) | ${f1(n)} (new code, no pour lock)`);
}

const alphaOf = (fc, dt) => 1 / (1 + 1 / (2 * Math.PI * fc * dt));
function oneEuro(fc, beta) {
  let x, dx = 0, prev;
  return (v, dt) => {
    if (x === undefined) { x = prev = v; return x; }
    dx += alphaOf(1, dt) * ((v - prev) / dt - dx); prev = v;
    return x += alphaOf(fc + beta * Math.abs(dx), dt) * (v - x);
  };
}
const move = t => { const s = Math.min(1, Math.max(0, (t - 3) / 0.5)); return 40 * (10 * s ** 3 - 15 * s ** 4 + 6 * s ** 5); };
console.log('6. One Euro filter, 60 Hz, degrees: jitter at rest (0.15 noise assumed) and delay in a 40 degree move of 0.5 s');
for (const [fc, beta] of [[1, 0], [1, 0.007], [1, 0.05], [1, 0.1]]) {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const gauss = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd());
  const dt = 1 / 60, noisy = oneEuro(fc, beta), clean = oneEuro(fc, beta), rest = []; let sq = 0, last = 0, tc = 0;
  for (let i = 0; i < 6000; i++) { const v = noisy(0.15 * gauss(), dt); if (i > 60) { rest.push(v); sq += v * v; } }
  for (let i = 0; i < 300; i++) { const v = clean(move(i * dt), dt); if (!tc && v >= 20) tc = (i - 1 + (20 - last) / (v - last)) * dt; last = v; }
  console.log(`  mincutoff ${fc} beta ${beta}: jitter ${Math.sqrt(sq / rest.length).toFixed(3)} deg, delay ${((tc - 3.25) * 1000).toFixed(0)} ms`);
}

console.log('7. Chrome sends no event when the change is under 0.1 degree. Filter run on events only: where does the hand stop? (target 40)');
for (const [fc, beta] of [[1, 0], [1, 0.007], [1, 0.05]]) {
  const f = oneEuro(fc, beta); let sent = -1, lastT = 0, out = 0;
  for (let i = 0; i < 600; i++) { const t = i / 60, v = move(t); if (Math.abs(v - sent) >= 0.1) { out = f(v, Math.max(t - lastT, 1 / 60)); sent = v; lastT = t; } }
  console.log(`  mincutoff ${fc} beta ${beta}: stops at ${f1(out)}`);
}

console.log('8. Lifting without rotation: position error of double integration after a small tilt error');
for (const tilt of [0.5, 1]) console.log(`  tilt error ${tilt} deg: ${[1, 2, 5].map(t => `${(0.5 * 9.81 * Math.sin(tilt * D) * t * t).toFixed(2)} m at ${t} s`).join(', ')}`);

console.log('9. No gyroscope: pitch and roll from gravity only, against ground truth');
{
  const g = pose(0, 35, 10), upG = p => [p.x[2], p.y[2], p.z[2]], c = centre(upG(g), null); let m = 0;
  const w = b => [0, 1, 2].map(i => b[0] * g.x[i] + b[1] * g.y[i] + b[2] * g.z[i]), F = w(c.f), R = w(c.r);
  for (let p = -50; p <= 50; p += 10) for (let r = -170; r <= 180; r += 10) {
    const h = hand(upG(turnAll(turnAll(g, F, r), R, p)), null, c); m = Math.max(m, err(h.pitch, p * D), err(h.roll, r * D));
  }
  console.log(`  largest error ${m.toExponential(1)} deg, yaw is ${hand(upG(g), null, c).yaw}`);
}
console.log('10. Unwrap: 179 then -179 ->', f1(unwrap(179 * D, -179 * D) / D));
