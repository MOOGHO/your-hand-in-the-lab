# Cora

Cora is a chemistry bench on a screen, and the pupil works on it with their own hand. In class, a phone becomes the hand. At home, the camera of a PC or a phone follows the two bare hands. The pupil chooses. **The teacher then sees how much each gesture has distorted the result of each pupil, even when two mistakes hide each other.**

![A pupil page during a titration: the two hands found by the camera, and one of them holds a glass](docs/images/camera-pc.png)

## Versions

| Version | Date | What it does |
| --- | --- | --- |
| [Version 2.1](https://github.com/MOOGHO/your-hand-in-the-lab/releases/tag/v2.1.0), this one | 31 December 2026 | The camera on entry-level phones: a small hand model, chosen by the page when the device is slow. After a first visit, the page also opens without Internet |
| [Version 2](https://github.com/MOOGHO/your-hand-in-the-lab/releases/tag/v2.0.0), the one of our entry form | 31 December 2026 | Two hands with the camera, a surer grip, a reaction seen at each drop, a robot that shows the titration first, one sheet of advice per pupil |
| [Version 1](https://github.com/MOOGHO/your-hand-in-the-lab/releases/tag/v1.0.0) | 30 December 2026 | One hand, with a phone or the camera. The price of each gesture, the page of the teacher, the exercises made from the mistakes of the class |

## Why

A written report shows one number. A pupil who took 1 mL too little and poured 0.8 mL too much finds almost the right concentration, and gets a good mark with two wrong gestures. With 40 pupils, nobody can watch every hand.

Here the bench knows every volume. So it can say: *pipette -5 %, tap +5 %, result almost right*. It gives five prices: volume taken, indicator, tap, reading, calculation.

![The page of a pupil with two mistakes that cancel each other](docs/images/student-report.png)

## Try it in two minutes

You need [Node.js](https://nodejs.org) 22.13 or newer. No account, no key, no Internet after `npm ci`.

```sh
npm ci
npm start
```

**Alone.** Open `http://localhost:8080/screen/`, choose a lab, then scan the code with a phone, use the camera, or the mouse: move to aim, click to hold or let go, wheel to pour. The button "Show me first" lets a robot do the titration before you.

**With a class.** Open `http://localhost:8080/teacher/`. The PIN is shown in the window where the server started. Choose a titration, open the class, and give the code. Each pupil opens `/screen/`, types the code and a number, and receives their own flask: copying the neighbour does not help.

**With real phones on the same Wi-Fi.** The camera needs HTTPS. The PC makes its own certificate, so the phone shows a warning: accept it, and allow Node.js in the firewall. A server online has a normal certificate.

**Without Internet.** The device keeps each file that it has used once. After one titration with the camera, the page opens again and the camera works without a network. In a class, a result that could not leave waits on the device and is sent when the network is back. The browser allows this on `localhost` and on a server with a normal certificate, not with the certificate of a classroom PC.

Without a key, the reading of the example sheets comes from recorded answers, the page says so, and the sentences of the pupils are shown without being sorted.

## One line, from the hand to the next exercise

1. **The teacher opens a class**, by hand or with a photo of the paper sheet.
2. **The pupil does the titration** with the phone or with their two hands. The screen never gives the volume: the pupil reads the burette.
3. **Three numbers are asked**: volume taken, volume read, concentration found. Then the page states one mistake as a fact ("0.8 mL too much") and asks: does it make the result too high, too low, or the same? Why?
4. **The teacher sees one page**: the gesture that most pupils got wrong, the least understood notion, one line per pupil, and an exercise sheet made from the mistakes of this class, ready to print.
5. **Each pupil receives a sheet** to print too: what went wrong, what it changed, one piece of advice for each gesture, and one exercise about their heaviest mistake. These sentences are written in advance and chosen by the measures. The AI writes none of them.
6. **A second titration**, with another flask, shows who has progressed.

![The page of the teacher, with an imitated class of 18 pupils](docs/images/teacher-page.png)

![The sheet given back to one pupil: two mistakes, their price, the advice and one exercise](docs/images/pupil-sheet.png)

When a gesture is too close to the precision of the camera, the page writes "not measured" and accuses nobody.

## Where the AI works, and where it does not

| Work | Who does it |
| --- | --- |
| See the hand in the image of the camera | AI: [MediaPipe Hands](https://github.com/google-ai-edge/mediapipe), made by Google, on the device of the pupil. The image never leaves it. |
| Know a closed hand from an open one | AI: a small model that we trained on films of an imitated hand, in `shared/grip-model.js`. |
| Read the paper sheet of the teacher | AI: a vision model on Huawei Cloud MaaS, or another one. The teacher checks the values. |
| Sort the free "why?" of the pupils by idea, in three languages | The same AI. The code first removes the ideas that the answer excludes. |
| Volumes, pH, colours, prices, exercises | Our code. The same gestures always give the same numbers. |

We tried the AI as the chemistry engine too: a local model was right for the pH of 8 mixtures out of 30. A right answer would be on the line:

<img src="docs/images/ai-alone.png" alt="pH given by the AI alone against the exact pH: 8 answers of 30 are right within 0.2" width="460">

![A sheet in Arabic, and the form that the AI fills for the teacher](docs/images/sheet-to-class.png)

## How it is built

![The pupil page finds the hand and computes the prices. The server on Huawei Cloud keeps the classes. MaaS reads sheets and sorts reasons.](docs/images/architecture.png)

| Folder | Content |
| --- | --- |
| `shared/` | The bench, the chemistry, the prices, the exercises, the robot student. No dependency. |
| `web/screen/` | The page of the pupil: bench, camera, questions, report |
| `web/hand/`, `web/link.js` | The phone that becomes the hand |
| `web/teacher/` | The page of the teacher, and the sheets to print |
| `server/` | Classes, AI client, SQLite, and as an option MySQL |
| `measure/` | Every number we give, with the script that makes it. Summary in [RESULTS.md](measure/RESULTS.md) |
| `infra/`, `.codeartsdoer/skills/` | Huawei Cloud server, and the skill that lets CodeArts Agent deploy it |
| `docs/` | [The stack](docs/stack.md) and the [five reviews](docs/reviews) of the first version |

## Check our numbers

```sh
npm test                       # a few seconds
node measure/prices.js         # is each gesture charged with its own error, and nothing else?
node measure/whole.js          # whole labs with a phone as the hand (Chrome or Edge)
node measure/camera.js         # whole titrations with one or two filmed 3D hands
node measure/phone.js          # the camera on an imitated entry-level phone
node measure/offline.js        # the page and the camera without a server, and a result that waits for the network
node measure/grip.js           # trains the model of the closed hand, then tests it (--small for the small hand model)
node measure/detector.js       # robot students and their mistakes
node measure/ph.js             # the engine against an independent table
npm run report                 # writes measure/RESULTS.md
```

The AI measures need a model: `AI_MODE=ollama` with `qwen3.5:9b`, or `AI_MODE=maas` with a key. Then `node measure/why.js`, and `node measure/sheets.js` before `node measure/reading.js`.

## The data

Our own data is made by the programs of `measure/`, with fixed seeds and known answers.

| Data | What it tests |
| --- | --- |
| 468 titrations of robot pupils, with known mistakes, alone or two at a time | the price of each gesture |
| 120 sentences of pupils that we wrote in French, English and Arabic: 60 to correct the method, 60 written afterwards | the sorting of the reasons |
| 20 photos of lab sheets, tilted, blurred and shaded: 9 titrations to read, 11 other sheets to refuse | the reading of sheets |
| 37 mixtures with a pH calculated by a second program | the chemistry engine |
| 4374 images of an imitated hand, with four colours of skin and many ways to hold | the closed hand: these images train the model, other films test it |
| 201 minutes of forearm movements of 51 real people, from [WISDM](https://doi.org/10.24432/C5HK59) (Weiss, 2019, CC BY 4.0) | the phone used as a hand |

## Choose the AI

Copy `.env.example` to `.env`, then:

| `AI_MODE` | Where the AI runs | What it needs |
| --- | --- | --- |
| `replay` | nowhere: recorded answers | nothing |
| `maas` | Huawei Cloud MaaS, Hong Kong | `MAAS_API_KEY`, from an [enterprise account](https://support.huaweicloud.com/intl/en-us/maas_faq/maas_faq_0014.html) |
| `api` | another OpenAI-compatible provider | `AI_URL`, `AI_KEY`, `AI_MODEL` |
| `ollama` | the PC of the classroom | [Ollama](https://ollama.com) with `qwen3.5:9b` |

The application itself runs on Huawei Cloud with an individual account. To put the server online, read [infra/README.md](infra/README.md).

## What is not proved yet

- No real pupil has used it. The hands of our measures are filmed 3D models on a plain background, moved by a robot, and the model of the closed hand learned from them only.
- The camera needs a device that is fast enough. Our nine filmed titrations reach the end, even at 6 images per second, but the volumes are then less precise: one careful robot was charged 2.2 % for its pipette. Under 10 images per second, the page warns the pupil. At 4 images per second, two hands fail: a phone used as the hand is better.
- The light version was measured on a phone imitated on a PC, without a graphics card: 15 images per second. No real entry-level phone has been tried. Its small hand model reads the grip less well: 17 objects missed or dropped out of 96, against 6 with the full model.
- The description of the MediaPipe model excludes hands with jewellery or henna, and gives its highest error for North Africa. A first test with real people comes before any class.
- The sentences of pupils were written by us. Real ones are the first thing to collect.
- The AI results come from a small local model, not from DeepSeek on MaaS.
- The Terraform files are written and parsed, but not applied on a real account.
- The model is ideal, at 25 °C. It prepares a real session and does not replace it.

## What others already do

Free gestures in a virtual laboratory, followed by a camera or a headset, already exist, and so do scores for each gesture: [WhimsyLabs](https://whimsylabs.ai/blog/process-based-lab-assessment-future/) assesses the process of a lab, and [Universal AI Laboratory](https://github.com/princeemma687-blip/universal-ai-laboratory) follows the hand with a camera during a titration. We used no code from them. A [preprint of October 2026](https://www.researchsquare.com/article/rs-10876669/v1), not yet reviewed, filmed 26 students during real titrations and shows that equal scores often hide different gestures. In a short search, we did not find the price of each gesture in percent of the pupil's own result, nor an exercise sheet made from the gestures of a class.

## Privacy

No name, no account. The image of the camera is read on the device and is never sent or saved. A pupil is a number: only the teacher knows who it is. The results of a class are deleted after 90 days. Before a use in class in Morocco, the school must check the rules of law 09-08 with the CNDP.

## License

MIT, see [LICENSE](LICENSE), except `measure/real-hands.json`: CC BY 4.0, changed from WISDM. Other software and data: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

Team MOOGHO, Université Internationale de Rabat, Morocco.
