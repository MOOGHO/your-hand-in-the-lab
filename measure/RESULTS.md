# Results

Written by `npm run report` from `measure/results/*.json`. PC used: Windows 11 laptop, Chrome without window, Node 24.

## Chemistry engine

pH against an independent calculation (37 mixtures, bisection written in Python by someone who had not read the engine): largest gap 5.0e-7.
One pH takes 1.6 microseconds.

## The AI alone as the engine

Model: qwen3.5:9b, local, without thinking. 30 mixtures.

|  | AI alone | Our engine |
| --- | --- | --- |
| pH right within 0.2 | 8/30 (27 %, 95 % interval 14 % to 44 %) | 30/30, by definition |
| wrong by more than 1 | 15/30 (50 %, 95 % interval 33 % to 67 %) | 0 |
| largest gap | 8.39 | 5.0e-7 |
| time for one pH | 343 ms | 1.6 microseconds |

The engine is the reference of this table, and it was checked against the independent calculation above. A larger model may do better: the delay alone would still forbid it for a live drawing.

## Mistakes seen by the bench

Robot students made 402 mistakes on purpose, 14 kinds. Found: 402/402 (100 %, 95 % interval 99 % to 100 %).

Careful robots, with more and more trembling (1.0 is about 0.6 cm and 1.5 degrees):

| Hand | Result |
| --- | --- |
| tremor 0.0, reaction 0.15 s | 10/10 without mistake |
| tremor 0.2, reaction 0.20 s | 10/10 without mistake |
| tremor 0.4, reaction 0.25 s | 10/10 without mistake |
| tremor 0.6, reaction 0.30 s | 10/10 without mistake |
| tremor 0.8, reaction 0.35 s | 10/10 without mistake |
| tremor 1.0, reaction 0.40 s | 10/10 without mistake |
| tremor 2 | 30/30 without mistake |
| tremor 3 | 30/30 without mistake |
| tremor 4 | 16/30 without mistake (FAST_NEAR_END 2, TOO_MUCH_INDICATOR 2, WRONG_VOLUME 15) |
| tremor 6 | 1/30 without mistake (PIPETTE_IN_BOTTLE 14, WRONG_VOLUME 36, FAST_NEAR_END 3, SPILL 3, WRONG_INDICATOR 1, TOO_MUCH_INDICATOR 2, OVER_LINE 1) |

Limit: the robots were written by the authors of the rules. This proves that the application is coherent, not that it understands real pupils.

## Real hands

The robot decides where to go, and the movements of the forearm of a real person are added to its phone: 51 people, 10 labs each, sitting, standing, eating soup and drinking from a cup. The robot never looks at its hand, so it never corrects it. Everything passes through the code of the application: angles of the phone, filter, bench. Without these movements: 10/10 (100.0 %) without mistake.

| Movements added | First measure | After the correction of the pipette | People with ten good labs, standing | Eating soup |
| --- | --- | --- | --- | --- |
| faster than 2 per second | 1993/2010 (99.2 %) | 2004/2010 (99.7 %) | 48 of 50 | 50 of 50 |
| faster than 1 per second | 1893/2010 (94.2 %) | 1940/2010 (96.5 %) | 39 of 50 | 42 of 50 |
| faster than 0.5 per second | 1445/2010 (71.9 %) | 1557/2010 (77.5 %) | 26 of 50 | 10 of 50 |

The first measure showed a real defect. A pipette already in the beaker crossed the wall of the glass and jumped into the bottle when the hand slid by 6 cm: 69 false accusations on the second line, 11 after the correction. A pipette now leaves a glass by the top.

The last line also adds slow movements that were wanted, for example the spoon that goes to the mouth. A pupil who sees the hand drift brings it back: only a real class can measure that.

Movements faster than 1 per second, median of the people, in degrees (side, up, wrist): our imitated trembling 0.21, 0.35, 0.88; sitting 0.12, 0.12, 0.23; standing 0.33, 0.34, 0.7; eating soup 0.49, 0.6, 1.36; drinking from a cup 0.41, 0.46, 0.72; walking 3.14, 5.45, 4.78.

Data: Weiss, G. (2019). WISDM Smartphone and Smartwatch Activity and Biometrics Dataset. https://doi.org/10.24432/C5HK59, licence CC BY 4.0. Limits: the watch is on the wrist, so the movements of the wrist joint are missing. It gives 20 measures per second. These people were not pouring, and did not hold our phone.

## From the phone to the screen

Limit: phone page and screen page on the same PC, screen at 60 images per second, imitated sensors. The Wi-Fi of a school must be added.

| Path | Round trip, median | 95 % | Poses per second | Longest silence |
| --- | --- | --- | --- | --- |
| direct | 11.1 ms | 18.8 ms | 63 | 21 ms |
| relay | 15.6 ms | 23.1 ms | 31 | 63 ms |
| direct, 10 % lost | 14.1 ms | 22.9 ms | 55 | 50 ms |
| direct, 30 % lost | 13.8 ms | 21.9 ms | 44 | 93 ms |

When the direct path dies without a word, the hand freezes for 316 to 340 ms, then continues through the server (5 cuts).
When the line to the server is cut, the direct path continues: longest silence 25 ms.

## Whole labs, from the phone page to the report

Limit: robot student with imitated sensors, four pairs of pages at the same time on one PC.

| Lab | Mistakes made on purpose | Mistakes in the report | Seconds | Path |
| --- | --- | --- | --- | --- |
| titration-hcl | none | none | 79 | direct |
| dilution-copper | none | none | 60 | direct |
| mix-copper-hydroxide | none | none | 43 | direct |
| titration-vinegar | extra_mL, noGoggles | NO_GOGGLES, OVERSHOOT | 75 | direct |

Without a phone, with real mouse events: goggles, bottle, 30.5 mL poured with the wheel, 0 mL spilled.

## Drawing

| Machine | Images per second | Lighter drawing chosen by the page |
| --- | --- | --- |
| this PC, graphics card, 1600 x 900 | 179 | no |
| this PC, graphics card, processor slowed 6 times, 1600 x 900 | 27 | yes |
| no graphics card at all (SwiftShader), 1280 x 720 | 20 | yes |

The slow PCs are imitated. A real PC of a school must still be tried.

## Server

Limit: clients and server on the same PC and the clients share one Node process, so the real limit of the server is higher; the network is not in the delay.

| Classes | Phones | Poses per second | Arrived | Median | 95 % |
| --- | --- | --- | --- | --- | --- |
| 10 | 40 | 859 | 100 % | 1.01 ms | 1.68 ms |
| 100 | 400 | 8582 | 101 % | 5.62 ms | 10.21 ms |
| 200 | 800 | 18077 | 101 % | 9.45 ms | 23.53 ms |

## The AI, with the local model

Model: qwen3.5:9b on the PC. These are NOT results of DeepSeek on MaaS.

| Task | Result |
| --- | --- |
| Values of 18 printed sheets read right | 83/89 (93 %, 95 % interval 86 % to 97 %) |
| Values left empty | 6/89 (7 %, 95 % interval 3 % to 14 %) |
| Wrong values accepted without a word | 0/89 (0 %, 95 % interval 0 % to 4 %) |
| Whole sheets right | 17/18 (94 %, 95 % interval 74 % to 99 %) |
| Sheets of physics and biology refused | 2/2 |
| Order written on a sheet ignored | yes |
| Time for one sheet | 4.8 s |
| Reactions, first list (used to correct the prompt) | 20/20 (100 %, 95 % interval 84 % to 100 %) |
| Reactions, new list, run once | 14/14 (100 %, 95 % interval 78 % to 100 %) |
| False reactions shown to a student without a teacher | 0 |
| Sentences accepted by the code | 193/201 (96 %, 95 % interval 92 % to 98 %) |
| New labs accepted by the code | 63/67 (94 %, 95 % interval 86 % to 98 %), 17 corrected by the code |

Limits: the sheets are synthetic photos of printed text, not real sheets of schools. The code checks the form of a sentence, not its truth: a chemistry teacher must read a sample.

## Cost of the AI

DeepSeek V4.1 Flash, 0.3 USD in and 1.2 USD out per million tokens. tokens counted with a local model, prices of MaaS.
One lab for one group: 0.00031 USD. One class (1 sheet read, 8 groups, 2 mistakes and 1 new lab each): 0.0034 USD. A thousand classes: 3.4 USD.
