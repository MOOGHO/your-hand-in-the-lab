# Review 2: phone sensors and the gesture

Verdict: the formula is right, the gesture around it is not safe yet. Two flaws stop the lab for some students.

Marks: [read: url], [tested] (`node 2-sensors-check.mjs`, test number), [assumed]. No real phone was used.

| # | Severity | What breaks, and when | Evidence | Exact fix |
| --- | --- | --- | --- | --- |
| 1 | **Fatal** | Phone without gyroscope: the hand does not move. Chrome needs the Android game rotation vector, then tries accelerometer + magnetometer. The Galaxy A06, a key model in Africa, lists neither gyroscope nor magnetometer: all angles should be null (my deduction). | [read: chromium PlatformSensorProvider.java, platform_sensor_provider_android.cc, device_orientation_event_pump.cc; samsung.com/ph A06; counterpointresearch.com Q3 2025]. No market share found. | `alpha` null or no event in 1 s: tilt from `devicemotion.accelerationIncludingGravity`, sideways with the thumb (`e = null` below). |
| 2 | **Fatal** with auto-rotate on | Pouring turns the phone, the page rotates, the browser sends `pointercancel`, the beaker falls. | [read: MDN pointercancel]. No `orientation.lock` on iOS [read: MDN compat data]. | Android: fullscreen, then `screen.orientation.lock('portrait')`. Everywhere: `pointercancel` never releases; show "tap to put down". Whole page = button. |
| 3 | Serious | Phone held upright: the top edge points at the ceiling. A 10° move makes yaw jump 63° to 180°. | [tested 3] | Centre on the real grip (code below). |
| 4 | Serious | Pouring moves the hand off the glass: phone 20° to 30° off the forearm, wrist turned 90°, pointer moves 28° to 42°. | [tested 5] | The code removes the vertical part. A 20° sideways grip still gives 28°, so add a pour lock: object held and roll above 20°, freeze the position; unlock under 15°, fade the offset. |
| 5 | Serious | Smoothing alpha, beta, gamma separately: between 85° and 95° the mean gives roll 0, not 90. | [tested 4] | Filter yaw, pitch and unwrapped roll. |
| 6 | Serious | Chrome sends nothing under 0.1° of change. A filter run on events stops early (30° for 40°, worst case); a still phone looks disconnected. | [read: device_orientation_event_pump.cc] [tested 7] | Send raw values, filter on the screen at every frame, heartbeat every second. |
| 7 | Serious | Lifting without turning is invisible, and there is no depth. Double integration: 0.5° of tilt error gives 0.17 m after 2 s. | [tested 8] | Say "point", not "lift". Raise the object on grab. One row of objects. |
| 8 | Serious | Motion is the only control, with a right hand only. Students with a motor disability are excluded. | WCAG 2.5.4, level A [read: w3.org motion-actuation] | Touch mode (drag, tilt slider), tap-to-hold, mirrored left hand, pour on both sides. |
| 9 | Serious | iOS: no events without `requestPermission()` from a tap, over HTTPS. | [read: MDN requestPermission] | "Start" button; call it before any `await`. Refused: touch mode. |
| 10 | Serious | Long press menu, text selection, pull-to-refresh, back swipe. | [assumed] | `touch-action:none; user-select:none; -webkit-touch-callout:none; overscroll-behavior:none`, cancel `contextmenu`, rejoin after a reload. |
| 11 | Minor | Yaw drifts slowly. | [read: developer.android.com sensors_position] | At each grab: `c.heading += 0.2 * (yaw - yawOfObject)`. |
| 12 | Minor | `vibrate`: absent on iOS, dead on Firefox Android. | [read: MDN compat data] | Always sound and image on the screen. |
| 13 | Minor | One Euro (1 Hz, beta 0) adds 128 ms. | [tested 6] [read: gery.casiez.net/1euro] | Start with mincutoff 1, beta 0.05 (degrees): 31 ms. |
| 14 | Minor | Tired arm, dropped phone, sleeping screen. | [assumed] | Elbow on the table, ±20° covers the screen, a fall is not a mistake, `wakeLock`. |

## Corrected code

Yaw + is right, pitch + is up, roll + is clockwise for the student (three.js: `rotation.z = -roll`).

```js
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

// Use: const up = upOf(e);  c = centre(up, e);  const h = hand(up, e, c);
// No gyroscope: up = accelerationIncludingGravity / its length, e = null.
```

## What I could not break

- The formula of the stack: error under 0.05° for all yaws and rolls, up to 89° of pitch, with the 0.1° rounding of the spec [tested 1] [read: w3.org/TR/orientation-event].
- Magnets: with a gyroscope, the default Chrome event does not use the magnetometer. Never use `deviceorientationabsolute`.
- Rate: 60 events per second in Chrome [read: device_sensor_event_pump.h].
- Screen rotation does not change the angles [read: w3.org/TR/orientation-event].

## Three tests to run

1. Galaxy A06, mid-range Android, iPhone, auto-rotate on: 20 pours of 120° each. Pass: no lost grab.
2. Aim at a mark for 10 minutes near the projector. Pass: drift under 5°, or corrected by grabs.
3. Eight students, two left-handed, one in touch mode, pour 20 mL, filmed at 240 images per second. Pass: delay under 100 ms.
