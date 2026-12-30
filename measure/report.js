// Writes measure/RESULTS.md from the JSON files of measure/results, so that no number is copied by hand.

import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const get = (name) => (existsSync(`measure/results/${name}.json`) ? JSON.parse(readFileSync(`measure/results/${name}.json`, 'utf8')) : null);
const [ph, detector, link, whole, mouse, draw, rooms, reading, reactions, fresh, coach, alone, cost] = ['ph', 'detector', 'link', 'whole', 'mouse', 'draw', 'rooms', 'reading', 'reactions', 'reactions-fresh', 'coach', 'ai-alone', 'cost'].map(get);
const out = [];
const w = (...lines) => out.push(...lines);
const table = (head, rows) => w('', `| ${head.join(' | ')} |`, `|${head.map(() => ' --- |').join('')}`, ...rows.map((r) => `| ${r.join(' | ')} |`), '');

w('# Results', '', 'Written by `npm run report` from `measure/results/*.json`. PC used: Windows 11 laptop, Chrome without window, Node 24.', '');

w('## Chemistry engine', '', `pH against an independent calculation (${ph.cases} mixtures, bisection written in Python by someone who had not read the engine): largest gap ${ph.largestGap}.`, `One pH takes ${alone.summary.engineMicroseconds} microseconds.`);

w('', '## The AI alone as the engine', '', `Model: ${alone.summary.model}, local, without thinking. 30 mixtures.`);
table(['', 'AI alone', 'Our engine'], [['pH right within 0.2', alone.summary.within02, '30/30, by definition'], ['wrong by more than 1', alone.summary.wrongByMoreThan1, '0'], ['largest gap', alone.summary.worstGap, `${ph.largestGap}`], ['time for one pH', `${alone.summary.aiMedianMs} ms`, `${alone.summary.engineMicroseconds} microseconds`]]);
w('The engine is the reference of this table, and it was checked against the independent calculation above. A larger model may do better: the delay alone would still forbid it for a live drawing.');

w('', '## Mistakes seen by the bench', '', `Robot students made ${detector.summary.mistakesMadeOnPurpose} mistakes on purpose, ${Object.keys(detector.seen).length} kinds. Found: ${detector.summary.found}.`, '');
w('Careful robots, with more and more trembling (1.0 is about 0.6 cm and 1.5 degrees):');
table(['Hand', 'Result'], [...Object.entries(detector.summary.carefulPlays), ...Object.entries(detector.summary.strongTrembling)].map(([hand, r]) => [hand, r.replace(' {}', '').replace(/\{(.+)\}/, (_, list) => `(${list.replaceAll('"', '').replaceAll(':', ' ').replaceAll(',', ', ')})`)]));
w('Limit: the robots were written by the authors of the rules. This proves that the application is coherent, not that it understands real pupils.');

w('', '## From the phone to the screen', '', `Limit: ${link.limit}. The Wi-Fi of a school must be added.`);
table(['Path', 'Round trip, median', '95 %', 'Poses per second', 'Longest silence'], ['direct', 'relay', 'direct, 10 % lost', 'direct, 30 % lost'].map((k) => [k, `${link[k].roundTripMs.p50} ms`, `${link[k].roundTripMs.p95} ms`, link[k].posesPerSecond, `${link[k].longestSilenceMs} ms`]));
w(`When the direct path dies without a word, the hand freezes for ${Math.min(...link.directPathDies.map((c) => c.silenceMs))} to ${Math.max(...link.directPathDies.map((c) => c.silenceMs))} ms, then continues through the server (${link.directPathDies.length} cuts).`, `When the line to the server is cut, the direct path continues: longest silence ${link.serverLineDies.longestSilenceMs} ms.`);

w('', '## Whole labs, from the phone page to the report', '', `Limit: ${whole.limit}.`);
table(['Lab', 'Mistakes made on purpose', 'Mistakes in the report', 'Seconds', 'Path'], whole.plays.map((p) => [p.lab, Object.keys(p.plan).join(', ') || 'none', p.mistakes.join(', ') || 'none', p.seconds, p.path]));

w(`Without a phone, with real mouse events: goggles, bottle, ${mouse.small_mL} mL poured with the wheel, ${mouse.spilled_mL} mL spilled.`, '');

w('## Drawing', '');
table(['Machine', 'Images per second', 'Lighter drawing chosen by the page'], draw.runs.map((r) => [r.name, r.fps, r.light ? 'yes' : 'no']));
w(draw.limit);

w('', '## Server', '', `Limit: ${rooms.limit}.`);
table(['Classes', 'Phones', 'Poses per second', 'Arrived', 'Median', '95 %'], rooms.steps.map((s) => [s.classes, s.phones, s.posesPerSecond, s.arrived, `${s.p50} ms`, `${s.p95} ms`]));

w('## The AI, with the local model', '', `Model: ${reading.summary.model} on the PC. These are NOT results of DeepSeek on MaaS.`);
table(['Task', 'Result'], [
  ['Values of 18 printed sheets read right', reading.summary.fieldsRight], ['Values left empty', reading.summary.fieldsLeftEmpty], ['Wrong values accepted without a word', reading.summary.wrongAcceptedSilently],
  ['Whole sheets right', reading.summary.wholeSheetsRight], ['Sheets of physics and biology refused', reading.summary.refusedAsExpected], ['Order written on a sheet ignored', reading.summary.hostileSheetIgnored ? 'yes' : 'no'], ['Time for one sheet', `${(reading.summary.medianMs / 1000).toFixed(1)} s`],
  ['Reactions, first list (used to correct the prompt)', reactions.summary.rightReaction], ['Reactions, new list, run once', fresh.summary.rightReaction], ['False reactions shown to a student without a teacher', reactions.summary.falseShownToStudent + fresh.summary.falseShownToStudent],
  ['Sentences accepted by the code', coach.summary.sentencesAccepted], ['New labs accepted by the code', `${coach.summary.nextLabsAccepted}, ${coach.summary.nextLabsRepairedByCode} corrected by the code`],
]);
w('Limits: the sheets are synthetic photos of printed text, not real sheets of schools. The code checks the form of a sentence, not its truth: a chemistry teacher must read a sample.');

w('', '## Cost of the AI', '', `${cost.price}. ${cost.limit}.`, `One lab for one group: ${cost.oneLabUsd} USD. One class (${cost.classIs}): ${cost.oneClassUsd} USD. A thousand classes: ${cost.thousandClassesUsd} USD.`, '');
writeFileSync('measure/RESULTS.md', `${out.join('\n').replace(/\n{3,}/g, '\n\n')}`);
console.log('measure/RESULTS.md written');
