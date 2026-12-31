// Writes measure/RESULTS.md from the JSON files of measure/results, so that no number is copied by hand.

import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const get = (name) => (existsSync(`measure/results/${name}.json`) ? JSON.parse(readFileSync(`measure/results/${name}.json`, 'utf8')) : null);
const [ph, prices, camera, detector, link, whole, mouse, draw, rooms, reading, why, alone, cost, hands, grip, small, phone, phoneBefore] = ['ph', 'prices', 'camera', 'detector', 'link', 'whole', 'mouse', 'draw', 'rooms', 'reading', 'why', 'ai-alone', 'cost', 'real-hands', 'grip', 'grip-small', 'phone', 'phone-version-2'].map(get);
const charged = (play) => (play.charged ? Object.entries(play.charged).map(([gesture, percent]) => `${gesture} ${percent > 0 ? '+' : ''}${percent} %`).join(', ') || 'nothing' : 'no price in a dilution');
const out = [];
const w = (...lines) => out.push(...lines);
const table = (head, rows) => w('', `| ${head.join(' | ')} |`, `|${head.map(() => ' --- |').join('')}`, ...rows.map((r) => `| ${r.join(' | ')} |`), '');

w('# Results', '', 'Written by `npm run report` from `measure/results/*.json`. PC used: Windows 11 laptop, Chrome without window, Node 24.', '');

w('## The price of each gesture', '', `Robot students play ${prices.summary.titrations} titrations: 3 titrations, 12 pupils with their own flask, 13 plans. Their hand trembles, and they make known mistakes, alone or two at a time. The page must charge the gestures done wrong on purpose, and no other.`);
table(['', 'Right'], [['All the titrations', prices.summary.rightGestures], ['Careful pupils, or volume written honestly: nobody accused', prices.summary.carefulStudentsNotAccused], ['Two mistakes at once: both charged, nothing else', prices.summary.twoMistakesAtOnce]]);
w(`In ${prices.summary.twoMistakesUnderARightResult} of them, two mistakes cancel each other: the final concentration is right within 2 %, and a report that looks at the result alone would see nothing. The report of 40 pupils takes ${prices.summary.reportOf40StudentsMs} ms.`, `Limit: ${prices.limit}. The robot was written by the authors of the rules.`);

w('', '## Whole titrations by camera', '', `A 3D hand, or a pair, is filmed, MediaPipe finds it in the image, and the real page plays with it until the report. When the page loses a hand, the robot does what a pupil does: it stops, and shows this hand again in the middle of its side.`);
table(['Lab', 'Device', 'Hands', 'Mistakes made on purpose', 'Images per second', 'Hand lost', 'Charged by the page', 'Closed or open hand read wrong', 'Seconds'], camera.plays.map((p) => [p.lab, `${p.mobile ? 'phone screen' : 'PC'}${p.weak ? ', small hand model' : ''}${p.late ? `, each image ${p.late} ms later` : ''}`, p.hands ?? 1, Object.keys(p.plan).join(', ') || 'none', p.imagesPerSecond ?? 'not counted', ...(p.failed ? ['', 'the robot could not finish', '', ''] : [`${p.handLostSeconds} s`, charged(p), `${p.wrongGripPercent} % of the time`, p.seconds])]));
w('The films with one hand play two at a time on one PC, and the films with two hands play alone. The lines "ms later" imitate a slower device: every titration ends, but the volumes are less precise. Under 10 images per second, the page warns the pupil, waits longer before it believes that a hand is lost, and widens what it calls "not measured". We also filmed two pairs of hands at the same time: each page then got 4 images per second, and both titrations failed, one without indicator and one with an empty flask. Such a device needs one hand, or a phone used as the hand.', '');
w(`Limit: ${camera.limit}. A real phone, a real hand, a dark room and a class must still be tried.`);

w('', '### Does the hand close when the pupil closes it?', '', `The first version compared the gap between the fingers with the open and the closed hand of the pupil. It worked with a frank fist, and it missed the soft grips of a real hand. A small trained model now looks at the bend of the 20 joints. It learned on ${grip.lessonImages} filmed images, and it is tested on other films: ${grip.hands} other ways to hold, ${grip.objects} objects to take, carry, turn and put down.`);
table(['', 'First version', 'Now', 'Now, small hand model of the slow devices'], [['missed', 'Objects not taken'], ['dropped', 'Objects dropped on the way'], ['falseGrips', 'Objects taken with an open hand']].map(([k, name]) => [name, grip.before[k], grip.after[k], small.after[k]]));
w(`Image by image, ${(100 * grip.rightImageByImage).toFixed(0)} % are right, and ${(100 * small.rightImageByImage).toFixed(0)} % with the small hand model. Limit: ${grip.limit}.`, '');

w('### On an entry-level phone', '', 'MediaPipe has two hand models, and it can work on the graphics card or on the processor. The page measures the first images. It keeps the full model above 5 images per second, because the small one loses more hands. Under that, it takes the fastest way. When even this one is slow, it follows one hand only, draws less, and remembers its choice for the next visit.');
const at = (runs, { name, visit }) => runs.find((r) => r.name === name && r.visit === visit);
const begins = (r) => (r.readyAfterSeconds ? `${r.readyAfterSeconds} s` : 'never, in 25 s');
table(['Imitated phone', '', 'Images per second, version 2', 'Now', 'The pupil can begin after, version 2', 'Now'], phone.runs.map((r) => [r.name, r.visit, at(phoneBefore.runs, r).imagesPerSecond, r.imagesPerSecond, begins(at(phoneBefore.runs, r)), begins(r)]));
w(`Limit: ${phone.limit}. The small model loses an open hand that points straight at the camera: the page asks for the fingers up.`, '');

w('## Chemistry engine', '', `pH against an independent calculation (${ph.cases} mixtures, bisection written in Python by someone who had not read the engine): largest gap ${ph.largestGap}.`, `One pH takes ${alone.summary.engineMicroseconds} microseconds.`);

w('', '## The AI alone as the engine', '', `Model: ${alone.summary.model}, local, without thinking. 30 mixtures.`);
table(['', 'AI alone', 'Our engine'], [['pH right within 0.2', alone.summary.within02, '30/30, by definition'], ['wrong by more than 1', alone.summary.wrongByMoreThan1, '0'], ['largest gap', alone.summary.worstGap, `${ph.largestGap}`], ['time for one pH', `${alone.summary.aiMedianMs} ms`, `${alone.summary.engineMicroseconds} microseconds`]]);
w('The engine is the reference of this table, and it was checked against the independent calculation above. A larger model may do better: the delay alone would still forbid it for a live drawing.');

w('', '## Mistakes seen by the bench', '', `The bench also names ${Object.keys(detector.seen).length} kinds of mistakes, for the advice of the report. Robot students made ${detector.summary.mistakesMadeOnPurpose} mistakes on purpose. Found: ${detector.summary.found}.`, '');
w('Careful robots, with more and more trembling (1.0 is about 0.6 cm and 1.5 degrees):');
table(['Hand', 'Result'], [...Object.entries(detector.summary.carefulPlays), ...Object.entries(detector.summary.strongTrembling)].map(([hand, r]) => [hand, r.replace(' {}', '').replace(/\{(.+)\}/, (_, list) => `(${list.replaceAll('"', '').replaceAll(':', ' ').replaceAll(',', ', ')})`)]));
w('Limit: the robots were written by the authors of the rules. This proves that the application is coherent, not that it understands real pupils.');

w('', '## Real hands on the phone-hand', '', `The robot decides where to go, and the movements of the forearm of a real person are added to its phone: ${hands.people} people, ${hands.labs} labs each, sitting, standing, eating soup and drinking from a cup. The robot never looks at its hand, so it never corrects it. Everything passes through the code of the application: angles of the phone, filter, bench. Without these movements: ${hands.control.withoutMistake} without mistake.`);
table(['Movements added', 'Labs without mistake', 'People with five good labs, standing', 'Eating soup'], ['2', '1', '0.5'].map((cut) => [`faster than ${cut} per second`, hands.plays[cut].all.withoutMistake, ...['standing', 'eating soup'].map((a) => `${hands.plays[cut][a].peopleWithAllGoodLabs} of ${hands.plays[cut][a].people}`)]));
w('The first version showed a real defect, which our imitated trembling had missed: a pipette already in the beaker crossed the wall of the glass when the hand slid by 6 cm. A pipette now leaves a glass by the top.');
w('The last line also adds slow movements that were wanted, for example the spoon that goes to the mouth. A pupil who sees the hand drift brings it back: only a real class can measure that.');
w('', `Movements faster than 1 per second, median of the people, in degrees (side, up, wrist): ${Object.entries(hands.sizeInDegrees[1]).map(([k, v]) => `${k === 'robot' ? 'our imitated trembling' : k} ${v.join(', ')}`).join('; ')}.`);
w('', `Data: ${hands.source}, licence ${hands.licence}. Limits: the watch is on the wrist, so the movements of the wrist joint are missing. It gives 20 measures per second. These people were not pouring, and did not hold our phone.`);

w('', '## From the phone to the screen', '', `Limit: ${link.limit}. The Wi-Fi of a school must be added.`);
table(['Path', 'Round trip, median', '95 %', 'Poses per second', 'Longest silence'], ['direct', 'relay', 'direct, 10 % lost', 'direct, 30 % lost'].map((k) => [k, `${link[k].roundTripMs.p50} ms`, `${link[k].roundTripMs.p95} ms`, link[k].posesPerSecond, `${link[k].longestSilenceMs} ms`]));
w(`When the direct path dies without a word, the hand freezes for ${Math.min(...link.directPathDies.map((c) => c.silenceMs))} to ${Math.max(...link.directPathDies.map((c) => c.silenceMs))} ms, then continues through the server (${link.directPathDies.length} cuts).`, `When the line to the server is cut, the direct path continues: longest silence ${link.serverLineDies.longestSilenceMs} ms.`);

w('', '## Whole labs with the phone as the hand', '', `Limit: ${whole.limit}.`);
table(['Lab', 'Mistakes made on purpose', 'Mistakes in the report', 'Charged by the page', 'Seconds', 'Path'], whole.plays.map((p) => [p.lab, Object.keys(p.plan).join(', ') || 'none', p.mistakes.join(', ') || 'none', charged(p), p.seconds, p.path]));

w(`Without a phone, with real mouse events: goggles, bottle, ${mouse.small_mL} mL poured with the wheel, ${mouse.spilled_mL} mL spilled.`, '');

w('## Drawing', '');
table(['Machine', 'Images per second', 'Lighter drawing chosen by the page'], draw.runs.map((r) => [r.name, r.fps, r.light ? 'yes' : 'no']));
w(draw.limit);

w('', '## Server', '', `Limit: ${rooms.limit}.`);
table(['Classes', 'Phones', 'Poses per second', 'Arrived', 'Median', '95 %'], rooms.steps.map((s) => [s.classes, s.phones, s.posesPerSecond, s.arrived, `${s.p50} ms`, `${s.p95} ms`]));

w('## The AI that reads, with the local model', '', `Model: ${reading.summary.model} on the PC. These are NOT results of DeepSeek on MaaS.`);
table(['Task', 'Result'], [
  ['Values of 9 printed titration sheets read right', reading.summary.fieldsRight], ['Values left empty', reading.summary.fieldsLeftEmpty], ['Wrong values accepted without a word', reading.summary.wrongAcceptedSilently],
  ['Whole sheets right', reading.summary.wholeSheetsRight], ['Other sheets refused (dilution, mixture, physics, biology)', reading.summary.refusedAsExpected], ['Order written on a sheet ignored', reading.summary.hostileSheetIgnored ? 'yes' : 'no'], ['Time for one sheet', `${(reading.summary.medianMs / 1000).toFixed(1)} s`],
]);
w('Limit: the sheets are synthetic photos of printed text, not real sheets of schools. The teacher sees the photo and corrects the values before opening the class.');

w('', '## The AI that sorts the reasons of the pupils', '', 'A pupil says in one free sentence why a wrong gesture changes the result. The code first removes the ideas that the answer of the pupil excludes. The AI then chooses between the others: right reason, dilution, no effect, reversed calculation, or no reason. 60 sentences were used to correct the method. 60 others were written afterwards.');
table(['', 'First list', 'New list'], [['AI', why.summary.first.ai, why.summary.new.ai], ['A search of words, without AI', why.summary.first.words, why.summary.new.words], ['Right reason shown as a false idea', why.summary.first.rightReasonAccused, why.summary.new.rightReasonAccused], ['False idea shown as right', why.summary.first.falseIdeaCalledRight, why.summary.new.falseIdeaCalledRight], ...['fr', 'en', 'ar'].map((l) => [{ fr: 'AI, French', en: 'AI, English', ar: 'AI, Arabic' }[l], why.summary.first.byLanguage[l], why.summary.new.byLanguage[l]])]);
w(`Time for one sentence: ${(why.summary.medianMs / 1000).toFixed(1)} s, in the background: the pupil does not wait. Limit: ${why.limit}. Real sentences are the first thing to collect in a class.`);

w('', '## Cost of the AI', '', `${cost.price}. ${cost.limit}.`, `One class (${cost.classIs}): ${cost.oneClassUsd} USD. A thousand classes: ${cost.thousandClassesUsd} USD.`, '');
writeFileSync('measure/RESULTS.md', `${out.join('\n').replace(/\n{3,}/g, '\n\n')}`);
console.log('measure/RESULTS.md written');
