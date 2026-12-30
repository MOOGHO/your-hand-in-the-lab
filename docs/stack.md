# The stack

This page describes the version of 30 December 2026, after two rounds of criticism. The first version (`stack-before-reviews.md`) used the phone as the only hand and had many functions: four kinds of AI answers, mixtures with a reaction named by the AI, labs proposed one after the other. Five hostile reviews (`reviews/`) corrected its parts. Then a second round asked a harder question: which one thing does this project do that others do not? Everything that did not serve the answer was removed. The old code is in the history of the repository.

**The line that every function must serve: the teacher sees how much each gesture has distorted the result of each pupil, even when two mistakes hide each other.**

## Parts

| Part | Choice | Why |
| --- | --- | --- |
| Hand | The front camera of the pupil's own device. MediaPipe Hands gives 21 points per image, in a separate thread. | Nothing to buy, nothing to hold. The image stays on the device. |
| Setting | The pupil shows an open hand, then a closed one. The page keeps the two personal thresholds. | Every hand and every camera are different. |
| Gestures | Close to take, open to let go, turn the wrist to pour. | These are the gestures of the real bench. |
| Chemistry | Our own deterministic engine: volumes, pH by charge balance, colour of the indicator. Ideal model at 25 °C. | We measured the other idea, the AI as the engine: see below. |
| Prices | The result found, divided by the true one, is a product of five ratios: volume taken, indicator, tap, reading, calculation. | Each ratio is known by the bench, so nothing is guessed. |
| Questions | Volume taken, volume read, concentration. Then the fact, and: too high, too low or the same? Why? | A pupil who took 19 mL, saw it and calculated with 19 has made no mistake. |
| AI | One model reads the sheet of the teacher and sorts the free reasons: DeepSeek V4.1 Flash on Huawei Cloud MaaS, through its OpenAI-compatible address. MaaS is [open to enterprise accounts only](https://support.huaweicloud.com/intl/en-us/maas_faq/maas_faq_0014.html), so the same client also accepts another provider (`AI_MODE=api`) or a local model. | One bill, one failure mode, vision included. |
| Without the AI | Recorded sheets, the form filled by hand, reasons shown without being sorted. | The lesson must work when the Internet of the school does not. |
| Without a camera | A phone becomes the hand of a PC: gyroscope and gravity at 60 Hz, WebRTC with a relay by the server. Or the mouse. | A classroom PC often has no camera. |
| Pages | three.js, plain ES modules, no build step. | The jury reads the code that runs. |
| Server | Node.js 24, `ws`, SQLite from Node. No framework. | One process holds every class. |
| Cloud | One ECS in Cairo with Caddy for HTTPS, OBS for the copies of the database, MaaS for the AI, CodeArts Agent with our deployment skill. RDS for MySQL as an option for a network of schools. | About 7.34 USD per month before traffic. |

## The five prices

```
found / true = (taken / said) x (colour change / needed) x (poured / colour change) x (read / poured) x (found / right calculation)
                  pipette            indicator                    tap                    reading              calculation
```

- Under 2 %, a gesture is right.
- The tap closes late because the pupil decides late, or because the camera answers late. The page keeps the volume that ran during the last 0.3 s, or more with a slow camera. When the price of the tap is smaller than that, it says "not measured".
- Two prices of opposite signs can cancel each other. This is the case that a written report never shows.
- Mistakes without a price, such as forgotten goggles or a pipette put in the bottle, are written apart: "no effect here, serious in a real laboratory".

## What if the AI were the chemistry engine?

We tried. `measure/ai-alone.js` asks the pH of 30 mixtures to a local model and compares with the calculation: see `measure/RESULTS.md`. It is often wrong by more than one unit and needs hundreds of milliseconds, while a new image must be ready every 16.7 ms. So the AI does what the code cannot do: see a hand, read a sheet, understand a sentence. The code computes.

## What our own measures changed

- **A hand frozen halfway.** With a device that sees only 8 images per second, one wrong angle during a quick movement made the page believe that the pupil was pouring. The hand of the screen stopped 12 cm before the flask, and a careful pupil was accused of spilling. The frozen hand now follows the real one when it goes too far.
- **A tap that closed by itself.** Two images of a slow device can be more than 0.3 s apart. The page believed that the hand was lost. It now measures the speed of the camera, waits accordingly, widens what it calls "not measured", and warns the pupil under 10 images per second.
- **A right reason shown as a false idea.** The first way of sorting the sentences did this for 7 right reasons out of 12. The code now removes the ideas that the answer of the pupil excludes, and the AI chooses among the others.
- **A wrist that turns quickly** looks open for one or two images. A hand that pours must stay open for 0.2 s to let go.
- With the phone as the hand, the wrist carried the hand 6 cm away before the position was frozen, and a pipette crossed the wall of the glass. Both are corrected.
- On a PC without a graphics card, the page removes the shadows, the smoothing and some pixels by itself.

## What we do not know yet

- How it feels with a real hand, on a cheap phone, in a dark room. In our measures the hand is a filmed 3D model.
- How often the camera makes a tap close late. First test planned: 12 people, 5 closings with the camera and 5 with a finger, in random order.
- The quality and the delay of DeepSeek on MaaS: our AI measures come from a smaller local model.
- Whether pupils learn better. The second titration will give a first sign, only a test in a class can say it.
- The Arabic texts were not written by a native teacher of chemistry.
