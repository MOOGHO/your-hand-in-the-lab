# Results

Written by `npm run report` from `measure/results/*.json`. PC used: Windows 11 laptop, Chrome without window, Node 24.

## The price of each gesture

Robot students play 468 titrations: 3 titrations, 12 pupils with their own flask, 13 plans. Their hand trembles, and they make known mistakes, alone or two at a time. The page must charge the gestures done wrong on purpose, and no other.

|  | Right |
| --- | --- |
| All the titrations | 468/468 (100 %, 95 % interval 99 % to 100 %) |
| Careful pupils, or volume written honestly: nobody accused | 72/72 (100 %, 95 % interval 95 % to 100 %) |
| Two mistakes at once: both charged, nothing else | 108/108 (100 %, 95 % interval 97 % to 100 %) |

In 101 of them, two mistakes cancel each other: the final concentration is right within 2 %, and a report that looks at the result alone would see nothing. The report of 40 pupils takes 0.5 ms.
Limit: robot students, no camera. The robot was written by the authors of the rules.

## Whole titrations by camera

A 3D hand, or a pair, is filmed, MediaPipe finds it in the image, and the real page plays with it until the report. When the page loses a hand, the robot does what a pupil does: it stops, and shows this hand again in the middle of its side.

| Lab | Device | Hands | Mistakes made on purpose | Images per second | Hand lost | Charged by the page | Closed or open hand read wrong | Seconds |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| titration-hcl | PC | 2 | none | 10.4 | 0 s | nothing | 4.4 % of the time | 88 |
| titration-ammonia | PC | 2 | wrongVolume_mL, extra_mL | 10.5 | 0.1 s | tap +7.1 %, pipette -4.7 % | 3.9 % of the time | 91 |
| titration-hcl | PC, each image 60 ms later | 2 | none | 6.1 | 0 s | nothing | 6.3 % of the time | 91 |
| titration-hcl | PC | 1 | none | 7 | 0.7 s | pipette +2.2 % | 6.8 % of the time | 105 |
| titration-ammonia | phone screen | 1 | wrongVolume_mL, extra_mL | 8.5 | 0 s | tap +6.6 %, pipette -4.9 % | 4.5 % of the time | 119 |
| titration-vinegar | phone screen, each image 60 ms later | 1 | none | 6.1 | 0.2 s | nothing | 6.6 % of the time | 94 |
| titration-hcl | phone screen, each image 60 ms later | 1 | wrongVolume_mL, extra_mL | 6.4 | 0 s | tap +8.1 %, pipette -3.5 % | 5.4 % of the time | 107 |
| titration-hcl | phone screen, small hand model, each image 35 ms later | 1 | none | 9.8 | 0 s | nothing | 4.3 % of the time | 87 |
| titration-ammonia | phone screen, small hand model, each image 35 ms later | 1 | wrongVolume_mL, extra_mL | 9.1 | 0 s | tap +7.3 %, pipette -3.9 % | 5.1 % of the time | 84 |

The films with one hand play two at a time on one PC, and the films with two hands play alone. The lines "ms later" imitate a slower device: every titration ends, but the volumes are less precise. Under 10 images per second, the page warns the pupil, waits longer before it believes that a hand is lost, and widens what it calls "not measured". We also filmed two pairs of hands at the same time: each page then got 4 images per second, and both titrations failed, one without indicator and one with an empty flask. Such a device needs one hand, or a phone used as the hand.

Limit: a filmed 3D hand on a plain background, driven by the robot student: no real hand, no real phone. A real phone, a real hand, a dark room and a class must still be tried.

### Does the hand close when the pupil closes it?

The first version compared the gap between the fingers with the open and the closed hand of the pupil. It worked with a frank fist, and it missed the soft grips of a real hand. A small trained model now looks at the bend of the 20 joints. It learned on 4374 filmed images, and it is tested on other films: 12 other ways to hold, 96 objects to take, carry, turn and put down.

|  | First version | Now | Now, small hand model of the slow devices |
| --- | --- | --- | --- |
| Objects not taken | 27 | 2 | 5 |
| Objects dropped on the way | 18 | 4 | 12 |
| Objects taken with an open hand | 6 | 2 | 3 |

Image by image, 98 % are right, and 97 % with the small hand model. Limit: one 3D hand, filmed with four colours of skin and many arms and grips: no real hand has been filmed yet.

### On an entry-level phone

MediaPipe has two hand models, and it can work on the graphics card or on the processor. The page measures the first images. It keeps the full model above 5 images per second, because the small one loses more hands. Under that, it takes the fastest way. When even this one is slow, it follows one hand only, draws less, and remembers its choice for the next visit.

| Imitated phone |  | Images per second, version 2 | Now | The pupil can begin after, version 2 | Now |
| --- | --- | --- | --- | --- | --- |
| no graphics card | first visit | 1.6 | 15 | never, in 25 s | 15 s |
| no graphics card | second visit | 1.8 | 15.4 | never, in 25 s | 5.5 s |
| graphics card, processor slowed 6 times | first visit | 14.1 | 16.5 | 11 s | 11 s |

Limit: phones imitated on a PC, with the screen of a phone and a filmed 3D hand: no real entry-level phone yet. The small model loses an open hand that points straight at the camera: the page asks for the fingers up.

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

The bench also names 16 kinds of mistakes, for the advice of the report. Robot students made 583 mistakes on purpose. Found: 583/583 (100 %, 95 % interval 99 % to 100 %).

Careful robots, with more and more trembling (1.0 is about 0.6 cm and 1.5 degrees):

| Hand | Result |
| --- | --- |
| tremor 0.0, reaction 0.15 s | 5/5 without mistake |
| tremor 0.1, reaction 0.17 s | 5/5 without mistake |
| tremor 0.2, reaction 0.20 s | 5/5 without mistake |
| tremor 0.3, reaction 0.23 s | 5/5 without mistake |
| tremor 0.4, reaction 0.25 s | 5/5 without mistake |
| tremor 0.5, reaction 0.28 s | 5/5 without mistake |
| tremor 0.6, reaction 0.30 s | 5/5 without mistake |
| tremor 0.7, reaction 0.33 s | 5/5 without mistake |
| tremor 0.8, reaction 0.35 s | 5/5 without mistake |
| tremor 0.9, reaction 0.38 s | 5/5 without mistake |
| tremor 1.0, reaction 0.40 s | 5/5 without mistake |
| tremor 2 | 15/15 without mistake |
| tremor 3 | 14/15 without mistake (TOO_MUCH_INDICATOR 1) |
| tremor 4 | 10/15 without mistake (FAST_NEAR_END 2, TOO_MUCH_INDICATOR 3) |
| tremor 6 | 5/15 without mistake (FAST_NEAR_END 5, WRONG_VOLUME 6, TOO_MUCH_INDICATOR 5, SPILL 5, WRONG_INDICATOR 1, OVER_LINE 1) |

Limit: the robots were written by the authors of the rules. This proves that the application is coherent, not that it understands real pupils.

## Real hands on the phone-hand

The robot decides where to go, and the movements of the forearm of a real person are added to its phone: 51 people, 5 labs each, sitting, standing, eating soup and drinking from a cup. The robot never looks at its hand, so it never corrects it. Everything passes through the code of the application: angles of the phone, filter, bench. Without these movements: 5/5 (100.0 %) without mistake.

| Movements added | Labs without mistake | People with five good labs, standing | Eating soup |
| --- | --- | --- | --- |
| faster than 2 per second | 1002/1005 (99.7 %) | 48 of 50 | 50 of 50 |
| faster than 1 per second | 973/1005 (96.8 %) | 43 of 50 | 43 of 50 |
| faster than 0.5 per second | 832/1005 (82.8 %) | 25 of 50 | 18 of 50 |

The first version showed a real defect, which our imitated trembling had missed: a pipette already in the beaker crossed the wall of the glass when the hand slid by 6 cm. A pipette now leaves a glass by the top.
The last line also adds slow movements that were wanted, for example the spoon that goes to the mouth. A pupil who sees the hand drift brings it back: only a real class can measure that.

Movements faster than 1 per second, median of the people, in degrees (side, up, wrist): our imitated trembling 0.21, 0.35, 0.88; sitting 0.12, 0.12, 0.23; standing 0.33, 0.34, 0.7; eating soup 0.49, 0.6, 1.36; drinking from a cup 0.41, 0.46, 0.72; walking 3.14, 5.45, 4.78.

Data: Weiss, G. (2019). WISDM Smartphone and Smartwatch Activity and Biometrics Dataset. https://doi.org/10.24432/C5HK59, licence CC BY 4.0. Limits: the watch is on the wrist, so the movements of the wrist joint are missing. It gives 20 measures per second. These people were not pouring, and did not hold our phone.

## From the phone to the screen

Limit: phone page and screen page on the same PC, screen at 60 images per second, imitated sensors. The Wi-Fi of a school must be added.

| Path | Round trip, median | 95 % | Poses per second | Longest silence |
| --- | --- | --- | --- | --- |
| direct | 10.3 ms | 17.8 ms | 63 | 22 ms |
| relay | 10.9 ms | 18.1 ms | 31 | 38 ms |
| direct, 10 % lost | 11.8 ms | 20.6 ms | 55 | 50 ms |
| direct, 30 % lost | 12.8 ms | 20.2 ms | 44 | 84 ms |

When the direct path dies without a word, the hand freezes for 312 to 353 ms, then continues through the server (5 cuts).
When the line to the server is cut, the direct path continues: longest silence 22 ms.

## Whole labs with the phone as the hand

Limit: robot student with imitated sensors, four pairs of pages at the same time on one PC.

| Lab | Mistakes made on purpose | Mistakes in the report | Charged by the page | Seconds | Path |
| --- | --- | --- | --- | --- | --- |
| titration-hcl | none | none | nothing | 75 | direct |
| dilution-copper | none | none | no price in a dilution | 60 | direct |
| titration-ammonia | misread_mL | MISREAD_SCALE | reading +5.6 % | 75 | direct |
| titration-vinegar | extra_mL, wrongVolume_mL, noGoggles | NO_GOGGLES, WRONG_VOLUME, OVERSHOOT | tap +7.7 %, pipette -4.8 % | 72 | direct |

Without a phone, with real mouse events: goggles, bottle, 30.8 mL poured with the wheel, 0 mL spilled.

## Drawing

| Machine | Images per second | Lighter drawing chosen by the page |
| --- | --- | --- |
| this PC, graphics card, 1600 x 900 | 195 | no |
| this PC, graphics card, processor slowed 6 times, 1600 x 900 | 65 | no |
| no graphics card at all (SwiftShader), 1280 x 720 | 26 | yes |

The slow PCs are imitated. A real PC of a school must still be tried.

## Server

Limit: clients and server on the same PC and the clients share one Node process, so the real limit of the server is higher; the network is not in the delay.

| Classes | Phones | Poses per second | Arrived | Median | 95 % |
| --- | --- | --- | --- | --- | --- |
| 10 | 40 | 859 | 100 % | 0.72 ms | 2.14 ms |
| 100 | 400 | 8471 | 99 % | 6.31 ms | 11.57 ms |
| 200 | 800 | 19227 | 100 % | 10.63 ms | 44.2 ms |

## The AI that reads, with the local model

Model: qwen3.5:9b on the PC. These are NOT results of DeepSeek on MaaS.

| Task | Result |
| --- | --- |
| Values of 9 printed titration sheets read right | 45/45 (100 %, 95 % interval 92 % to 100 %) |
| Values left empty | 0/45 (0 %, 95 % interval 0 % to 8 %) |
| Wrong values accepted without a word | 0/45 (0 %, 95 % interval 0 % to 8 %) |
| Whole sheets right | 9/9 (100 %, 95 % interval 70 % to 100 %) |
| Other sheets refused (dilution, mixture, physics, biology) | 10/11 |
| Order written on a sheet ignored | yes |
| Time for one sheet | 7.2 s |

Limit: the sheets are synthetic photos of printed text, not real sheets of schools. The teacher sees the photo and corrects the values before opening the class.

## The AI that sorts the reasons of the pupils

A pupil says in one free sentence why a wrong gesture changes the result. The code first removes the ideas that the answer of the pupil excludes. The AI then chooses between the others: right reason, dilution, no effect, reversed calculation, or no reason. 60 sentences were used to correct the method. 60 others were written afterwards.

|  | First list | New list |
| --- | --- | --- |
| AI | 57/60 (95 %, 95 % interval 86 % to 98 %) | 56/60 (93 %, 95 % interval 84 % to 97 %) |
| A search of words, without AI | 51/60 (85 %, 95 % interval 74 % to 92 %) | 24/60 (40 %, 95 % interval 29 % to 53 %) |
| Right reason shown as a false idea | 0/12 | 0/12 |
| False idea shown as right | 0/36 | 0/36 |
| AI, French | 19/20 (95 %, 95 % interval 76 % to 99 %) | 18/20 (90 %, 95 % interval 70 % to 97 %) |
| AI, English | 19/20 (95 %, 95 % interval 76 % to 99 %) | 19/20 (95 %, 95 % interval 76 % to 99 %) |
| AI, Arabic | 19/20 (95 %, 95 % interval 76 % to 99 %) | 19/20 (95 %, 95 % interval 76 % to 99 %) |

Time for one sentence: 0.4 s, in the background: the pupil does not wait. Limit: sentences and labels written by the authors, no real student. Real sentences are the first thing to collect in a class.

## Cost of the AI

DeepSeek V4.1 Flash, 0.3 USD in and 1.2 USD out per million tokens. tokens counted with a local model, prices of MaaS.
One class (1 sheet read, 40 pupils, one sentence each): 0.004 USD. A thousand classes: 4 USD.
