# Review 5: security, privacy, originality, jury (30 December 2026)

[read: url] = page opened; [summary: url] = search summary only; [assumed] = my reasoning. The server folder was empty, so nothing was attacked for real.

## Flaws

| Level | What breaks | Evidence | Exact fix |
| --- | --- | --- | --- |
| Fatal if said | "Moroccan schools have no labs" | Figures 1, 2 | Say "a lab exists, but many pupils rarely do the experiment" |
| Fatal if said | "First phone-controlled lab", "first sheet-to-lab" | Neighbours 1, 2 | Claim only the combination |
| Fatal if not solved | No Huawei Cloud account, yet one service must be shown and the jury reruns the code | stack.md | Get the account and one real MaaS call first. Keep a no-cloud mode with answers labelled "recorded" |
| Serious | No teacher login: a pupil can pause, approve or own the room | stack.md | 128-bit owner token for the creating screen, plus teacher PIN. Server checks the role on every action |
| Serious | AI mode has no teacher, but "the teacher approves" scanned labs | stack.md | AI mode offers only approved or generator-made labs |
| Serious | A pupil moves another hand by sending its number | [assumed] | Ignore hand numbers in messages. Bind the hand to the connection, one secret token per seat |
| Serious | The projected code lets anyone who sees it join. Guessing: 32^6 = 1.07 billion codes, digits only = 1 million | [assumed] | 32-letter alphabet, crypto random, join limit, teacher accepts each phone, code closes when full |
| Serious | Flooding: `ws` accepts 100 MiB messages by default | [read: https://raw.githubusercontent.com/websockets/ws/master/doc/ws.md] | `maxPayload` 16 KiB; per phone 90 poses/s and 20 actions/s, drop the rest |
| Serious | Another website opens our WebSocket | [read: https://cheatsheetseries.owasp.org/cheatsheets/WebSocket_Security_Cheat_Sheet.html] | Exact Origin allowlist. Do not copy OWASP's 100 messages/minute: it blocks 60 Hz poses |
| Serious | XSS, insults or injected orders from a sheet or AI text. The number check does not stop an insult | [assumed] | `textContent`, strict CSP, strict JSON schema, closed list of chemicals, no tools for the model. AI picks a prepared sentence, or the teacher sees the text first |
| Serious | A sheet photo can show a name or face and leaves the country. Law 09-08: images are personal data (art. 1), consent or other ground (4), processor contract (23), transfer limits (43-44) | [read: https://adala.justice.gov.ma/api/uploads/2024/04/30/Protection%20des%20personnes%20physiques-1714464099884.pdf] | Teacher only, crop, redraw on canvas (removes EXIF), delete after reading, state the MaaS region |
| Serious | A mistake history profiles a minor. No child rule in the law, but majority is 18, so a guardian may have to agree | [read: https://childreninthedigitalworld.twobirds.com/home/morocco] | See "Store". Ask the CNDP before any real class |
| Serious | `.gitignore` misses Terraform state, which can hold the database password | File read | Add `*.tfstate*`, `*.tfvars`, `.terraform/`, `*.pem`, `*.key` |
| Serious | Open AI routes let strangers spend the MaaS credit | [assumed] | Room token, room quota, daily cap |
| Minor | Huge images, SSRF | [assumed] | 5 MB, JPEG/PNG magic bytes, 1600 px; never accept a URL |
| Minor | `selfsigned` teaches pupils to ignore warnings | package.json | Real certificate in the cloud |
| Minor | MIT declared, no LICENSE file; three.js (MIT) notice must stay | [read: https://raw.githubusercontent.com/mrdoob/three.js/dev/LICENSE] | Add LICENSE and THIRD_PARTY_NOTICES |

**Store:** random seat ID, lab, mistake type, date, for 90 days. **Never store:** names, photos, raw motion, IP beside a seat. No automatic grade.

## Five closest neighbours

1. **WhimsyLabs:** virtual labs, AI tutor, offline. "Paste any protocol and generate a full lab scenario in minutes"; claims "adaptive learning pathways". No phone-as-hand or paper photo mentioned. [read: https://whimsylabs.ai/ and https://whimsylabs.ai/faq/]
2. **SmartControllerJS (2022):** QR code, WebRTC, accelerometer, five phones on one screen. Games, no lab. [read: https://ar5iv.labs.arxiv.org/html/2208.02043]
3. **BEAKER by THIX:** the phone is the beaker; shake, pour into a friend's phone. No shared screen or titration mentioned. [read: https://apps.apple.com/us/app/beaker-by-thix/id961227503]
4. **Kinect chemistry lab:** hand gestures, with a camera. [summary: https://link.springer.com/article/10.1007/s10956-014-9517-5]
5. **TeleopLab (2025):** a phone drives a real robot arm. [read: https://arxiv.org/abs/2509.05547]

**Verdict.** Phone as controller: not new. Sheet to lab: not new as a general claim. I found nothing joining phone-as-hand, shared bench, engine-checked paper photo and next lab from the pupil's mistakes (16 searches, one in Chinese, no patent search). Write "we found none", never "first in the world".

## Figures

1. **TIMSS 2019, Exhibits 13.14-13.15**, "Schools Have a Science Laboratory", % of students. Morocco grade 8: Yes 83, No 17 (international 85/15); grade 4: Yes 10. South Africa grade 9: Yes 46. [read: https://timss2019.org/reports/wp-content/uploads/download/classroom/13_14-15_resources-science-experiments-S48.pdf]
2. **TIMSS 2023, Exhibit 5.3.13c, page 4**, chemistry experiments, Morocco grade 8: weekly 44 %, monthly 24 %, a few times a year 18 %, never 14 %. So 32 % rarely or never. Trap: weekly is above average (32 %), and weekly pupils score lowest. Never promise better marks. [read: https://timss2023.org/wp-content/uploads/2024/10/5-3-11-13_con-stu-cse.pdf]
3. **Tanzania, The Citizen, 17 March 2026:** 8,710 laboratories for 14,682 needed, "a shortfall of 40.68 percent". Its "nearly 2,000 schools" without labs is inferred: do not repeat. [read: https://thecitizen.co.tz/tanzania/news/national/two-in-five-secondary-schools-in-tanzania-lack-science-labs-5393522]
4. **GSMA Africa 2025, page 4/44:** "Mobile internet users 416m, 28% of the population" (2024). Ask for one phone per bench, never one per pupil. [read: https://www.gsma.com/solutions-and-impact/connectivity-for-good/mobile-economy/wp-content/uploads/2025/10/GSMA_AFRICA_ME2025_R_Web-3.pdf]

Not found: a UNESCO laboratory figure, or any for Moroccan upper secondary.

## What I could not break

- The engine decides reactions, so injection cannot change the chemistry.
- Installed `ws` 8.23.4 is above the last fixed version, 8.23.0. [read: https://api.github.com/advisories?ecosystem=npm&affects=ws]
- No camera on pupils, photos not stored by default, `.env` ignored.
