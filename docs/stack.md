# The stack, after five hostile reviews

On 30 December 2026 the first proposal (`stack-before-reviews.md`) was attacked five times, each time from another side. The reports are in `reviews/`. This page says what the stack is now, and what the reviews changed.

## Parts

| Part | Choice | Why |
| --- | --- | --- |
| Hand | The phone, as a web page. Gyroscope and gravity at 60 Hz. Press to hold, turn the wrist to pour. | Nothing to install, nothing to buy, no camera on the students. |
| Aim | The direction of the top edge of the phone, from the rotation matrix. The tilt is the roll around this axis. | Euler angles jump near the vertical. A rotation matrix does not. |
| Phone to screen | WebRTC data channel, unordered, never sent again (`maxRetransmits: 0`), one packet of 20 bytes with the whole state. | A late pose is useless: the next one replaces it. The state holds a grab counter, so a lost packet never loses a grab. |
| When WebRTC cannot | WebSocket through the server, from the first second. The direct path takes over when it has answered, and gives back after 300 ms of silence. | Many school networks block direct traffic between two devices. |
| Screen | three.js, plain ES modules, no build step. | The jury reads the code that runs. |
| Chemistry | Our own deterministic engine: volumes, pH by charge balance, extent of reaction, colour of the indicator. Ideal model at 25 °C. | We measured the other idea, the AI as the engine: see below. |
| AI | One model for reading a sheet, naming a reaction, wording a reason and proposing the next lab: DeepSeek V4.1 Flash on Huawei Cloud MaaS, through its OpenAI-compatible address. MaaS is [open to enterprise accounts only](https://support.huaweicloud.com/intl/en-us/maas_faq/maas_faq_0014.html), so the same client also accepts another provider (`AI_MODE=api`) or a local model. | One bill, one failure mode, vision included. |
| Without the AI | Recorded answers, prepared sentences, a generator of labs. | The lab must work when the Internet of the school does not. |
| Server | Node.js 24, `ws`, SQLite from Node. No framework. | One process holds every room. |
| Many schools | One setting moves the labs to RDS for MySQL and the open rooms to DCS for Redis. | Automatic backups, and a restart of the server closes no class. One school does not pay for it. |
| Cloud | One ECS in Cairo with Caddy for HTTPS, OBS for the copies of the database, MaaS for the AI, CodeArts Agent with our deployment skill. | About 7.34 USD per month before traffic. |

## What if the AI were the chemistry engine?

We tried. `measure/ai-alone.js` asks the pH of 30 mixtures to the local model and compares with the calculation. The numbers are in `measure/RESULTS.md`. The model is often wrong by more than one unit and needs hundreds of milliseconds, while a new image must be ready every 16.7 ms.

So the work is shared:

- the AI says WHICH reaction happens between two solutions, with which colour, gas or solid;
- the code finds the coefficients, checks every atom and the charge, checks that the ions are in the bottles, and computes HOW MUCH reacts, live;
- a reaction that is not in the school list is locked until a teacher accepts it, because a balanced equation is not a proof that the reaction happens.

## What the reviews changed

| Before | After | Review |
| --- | --- | --- |
| Four seconds of waiting before the fallback | Server path from the first second, direct path added on top | 1 |
| Separate channel for grab and release | One packet with the whole state and a counter | 1 |
| Position and tilt read together while holding | The position leaves the aim from 6 degrees of wrist and is anchored from 18 degrees | 2 |
| Gyroscope required | Three modes: gyroscope, gravity plus thumb, finger or mouse | 2 |
| GLM 5.3 for the sentences | Removed: it always thinks, so it is slow and dear for one sentence | 3 |
| RDS for MySQL and Redis for everybody | An option, off by default: 4.5 to 10.6 times the price, useful only with many schools | 3 |
| "The AI never decides a reaction" | It may name one. Code and teacher decide | 4 |
| Swirling the flask by hand | Magnetic stirrer, as in many schools | 4 |
| Values of the sheet shown alone | Printed text beside the understood value, confirmed by the teacher | 4 |
| Rooms opened by a short code | Random secret for phones, another one for the screen, rate limits, seats bound to one connection | 5 |
| "Schools in Morocco have no laboratory" | False, removed. 83 % of the pupils of grade 8 are in a school that has one (TIMSS 2019) | 5 |

## What our own measures changed

The robot student, playing through real pages and WebRTC, found what the tests of each part did not:

- the wrist carried the hand 6 cm away before the position was frozen, so the first drops fell beside the glass. The anchor is now gradual;
- the smoothing filter was 33 ms late on small movements, now 17 ms;
- the bottle could change its target between two cylinders while it was pouring. The target is now chosen where the lip will be, and kept;
- a short cut of the server removed a hand that was still speaking to the screen directly. It now stays;
- on a PC without a graphics card the drawing was slow. The page now removes the shadows, the smoothing and some pixels by itself, and about doubles its speed: see "Drawing" in the results;
- with the movements of 51 real people, a pipette already in the beaker crossed the wall of the glass and jumped into the bottle. It now leaves a glass by the top.

## What we do not know yet

- How it feels with real phones. In our measures a robot decides every movement, and only the shake comes from real people, from a watch on the wrist.
- iPhone with the certificate made by the classroom PC. On the cloud server the certificate is a normal one.
- The quality and the delay of DeepSeek on MaaS: our AI measures come from a smaller local model.
- Whether pupils learn better. Only a test in a class can say it.
- The Arabic texts were not written by a native teacher of chemistry.
