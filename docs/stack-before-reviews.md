# Stack proposed on 30 December 2026 (before the reviews)

## What the application does

A lab bench is shown on a classroom screen (TV or projector connected to a PC, in a browser). A student holds a phone in the right hand like a remote control, and the right hand on the screen follows it. They press the phone screen to grab an object, tilt the phone to pour, release to put it down. The chemical reaction happens live. If they pour too much, the application says so and explains why.

- Teacher mode: the teacher guides, can pause and approves the labs.
- AI mode: the student works alone and the AI helps.
- A photo of a paper lab sheet becomes a playable lab.
- After a few labs, a new lab is created from the mistakes of the student.

No camera tracks the hand, and there is no headset. Up to 4 phones share one bench. Target: secondary schools in Morocco, in Africa and in the rest of the world, often with a weak Internet connection and entry-level Android phones.

## Parts

| Part | Choice |
| --- | --- |
| Phone | Web page, no install. `DeviceOrientationEvent` at about 60 Hz, press to grab, `navigator.vibrate` when liquid flows. |
| Phone to hand | Quaternion from alpha, beta, gamma. The direction of the top edge of the phone gives the position of the hand on the screen (yaw, pitch). The roll around that axis gives the tilt of the object. One "centre" button. Snap to the closest object. |
| Phone to screen | WebRTC. One unreliable, unordered data channel for poses, one reliable channel for grab and release. No external STUN server. If ICE fails after 4 s, the same messages go through the WebSocket of the server. |
| Pairing | The screen shows a QR code with a 6-character room code. WebSocket signalling on the server. |
| Screen | three.js, 3D bench, glass and liquid, plain ES modules, no build step. |
| Reaction engine | Shared JavaScript module, deterministic. Volumes, dilution, pH by charge balance for strong and weak monoprotic acids and bases at 25 °C, indicator colour. The AI never decides a reaction. |
| Lab types | Acid-base titration (measuring cylinder, dropper, burette with a tap opened by turning the wrist) and dilution. Other sheets are refused with a clear message. |
| Mistake detector | Rules on the event log: wrong volume, indicator forgotten, end point passed, wrong order. |
| Sheet reading | Photo, then a vision model (DeepSeek V4.1 Flash on Huawei Cloud MaaS, OpenAI-compatible API), then JSON with values and units exactly as printed. Units are converted by code. A validator plays the lab once with the engine. The teacher approves. |
| Explanation | GLM 5.3 writes one sentence from the detected mistake. If it contains a number that is not in the facts, or if the AI does not answer in time, a prepared sentence is used. |
| New lab | The model proposes parameters that train the most frequent mistake. The engine checks that the lab can be solved. If not, a deterministic generator is used. |
| Server | Node.js 24, `ws`, no framework. HTTPS. |
| Data | RDS for MySQL (classes, labs, attempts, mistakes), DCS for Redis (live rooms). Locally: SQLite and memory, same interface. |
| Photos | Not stored by default. Optional: OBS. |
| Cloud | Huawei Cloud: ECS (server), RDS, DCS, OBS, MaaS, CodeArts Agent to write code, Terraform plus an agent skill to create the services. |
| Development | Same MaaS adapter pointed at a local Ollama model (qwen3.5 9B with vision), because there is no Huawei Cloud account yet. |

## Competition rules that matter

- Huawei ICT Competition 2026-2027, Innovation track. Marks: innovation 60 %, application value 40 % at this stage; later innovation 40, value 35, completeness and demo 15, oral 10.
- At least one Huawei Cloud service must be used and shown.
- The jury runs the code again. A result that cannot be reproduced disqualifies the team.
- The project must work entirely. Nothing discriminatory, nothing against privacy.
- Deadline: 31 January 2027.
