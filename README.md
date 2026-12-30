# Your Hand in the Lab

A chemistry bench on the classroom screen. The phone is the student's hand: raise the phone and the hand rises, press and it holds the glass, turn the wrist and it pours. The reaction happens live, and the lab says what went wrong and why.

![The phone page and the classroom screen at the same moment: the pupil pours without goggles and the screen says it](docs/images/phone-and-screen.png)

## Try it in two minutes

You need [Node.js](https://nodejs.org) 22.13 or newer. No account, no key, no Internet after `npm ci`.

```sh
npm ci
npm start
```

Open `http://localhost:8080/screen/`, then either:

- press **Watch the robot student**: it plays the lab and makes one mistake on purpose;
- press **No phone? Use the mouse**: move to aim, click to hold or let go, wheel to pour;
- scan the QR code with an Android phone on the same Wi-Fi. The phone shows a certificate warning, because the PC made its own certificate: accept it. If the page does not open, press the button under the QR code to try another address of the PC, and allow Node.js in the firewall.

Without a key, the AI answers come from a file of recorded answers, and the screen says so.

## What it does

- **Ten labs to start**: three titrations, two dilutions, five reactions in a beaker. Up to four phones on one bench.
- **It sees 15 mistakes**: no goggles, pipette in the bottle, wrong indicator, end point passed, burette misread, liquid spilled and so on. The student reads the burette alone: the screen never gives the volume.
- **A photo of a paper sheet becomes a lab.** The AI copies what is printed. The code converts the units. The teacher compares both columns, corrects, and accepts with a PIN.
- **Two products to mix.** The AI names the reaction, the code balances it and computes it. If it is not in the school list, a teacher must accept it.
- **The next lab is made from the last mistakes.** A robot must be able to finish it before a student sees it.
- English, French and Arabic.

## How it works

![The phone speaks directly to the screen with WebRTC, or through the server when the network blocks it. The server runs on Huawei Cloud with MaaS and OBS, and with RDS and Redis for many schools.](docs/images/architecture.png)

| Folder | Content |
| --- | --- |
| `shared/` | The bench, the chemistry, the gestures, the robot student. No dependency, used by the server, the pages and the tests. |
| `web/hand/`, `web/screen/`, `web/link.js` | The phone, the screen, and the line between them |
| `server/` | Rooms, AI client, sheet reading, SQLite, and as an option MySQL and Redis |
| `measure/` | Every number we give, with the script that makes it. Summary in [RESULTS.md](measure/RESULTS.md) |
| `infra/`, `.codeartsdoer/skills/` | Huawei Cloud server, and the skill that lets CodeArts Agent deploy it |
| `docs/` | [The stack](docs/stack.md) and the [five reviews](docs/reviews) that attacked it |

The AI never computes. We asked a local model for the pH of 30 mixtures. A right answer would be on the line:

<img src="docs/images/ai-alone.png" alt="pH given by the AI alone against the exact pH: 8 answers of 30 are right within 0.2" width="460">

## Check our numbers

```sh
npm test                       # about 5 seconds
node measure/ph.js             # the engine against an independent table
node measure/detector.js       # robot students and their mistakes
node measure/real-hands.js     # the same robots, with the movements of 51 real people
node measure/link.js           # WebRTC, server path, cuts (needs Chrome or Edge)
node measure/whole.js          # four whole labs through the real chain, about 90 seconds
node measure/mouse.js          # the same gestures with a mouse
node measure/draw.js           # images per second, also without a graphics card
node measure/pictures.js       # the figures of this page
npm run report                 # writes measure/RESULTS.md
```

The AI measures need a model: `AI_MODE=ollama` with `qwen3.5:9b`, or `AI_MODE=maas` with a key. First `node measure/sheets.js` makes the photos, then `measure/reading.js`, `reactions.js`, `coach.js`, `ai-alone.js`, `cost.js`.

## The data

Our own data is made by the programs of `measure/`, with fixed seeds and known answers. The movements of real hands come from an open data set.

| Data | What it tests |
| --- | --- |
| 37 mixtures with a pH calculated by a second program | the chemistry engine |
| 582 plays of labs: 402 with one mistake made on purpose, 180 careful with more and more trembling | the mistake detector |
| 201 minutes of forearm movements of 51 real people, from [WISDM](https://doi.org/10.24432/C5HK59) (Weiss, 2019, CC BY 4.0) | the path from the phone to the bench, with real hands |
| 20 photos of lab sheets in English, French and Arabic, tilted, blurred and shaded | the reading of sheets |
| 34 pairs of products: 20 to correct the prompt, 14 kept apart and used once | the naming of reactions |
| 201 mistakes and 67 requests for a next lab | the explanations and the next labs |

Real hands showed a defect. Our imitated trembling only gave it at four times its normal strength, and we had taken it for a limit of the hand. A pipette already in the beaker crossed the wall of the glass and jumped into the bottle when the hand slid by 6 cm. After the correction, 1,940 plays of 2,010 have no mistake, against 1,893 before. The robot of this test never corrects its hand. The limits are in [the results](measure/RESULTS.md).

![A French sheet and an Arabic sheet, with what the application understood](docs/images/sheet-to-lab.png)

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

- Every movement in our measures is imitated. The lab must be tried with real phones and real pupils.
- iPhones may refuse the certificate made by the classroom PC. The cloud server has a normal certificate.
- The AI results come from a small local model, not from DeepSeek on MaaS.
- The Terraform files are written and parsed, but not applied on a real account.
- The model is ideal, at 25 °C. It replaces no real manipulation where a real laboratory exists.

## Privacy

No name, no account, no camera on the students, no photo kept. A seat is a random number, forgotten with the room. The mistakes of a lab are kept for 90 days without any link to a person. Before a use in class in Morocco, the school must check the rules of law 09-08 with the CNDP.

## License

MIT, see [LICENSE](LICENSE), except `measure/real-hands.json`: CC BY 4.0, changed from WISDM. Other software and data: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

Team MOOGHO, Université Internationale de Rabat, Morocco.
