// What a class did, and which gesture made each result false.
// The result of a titration is a product of five links, so its error is shared between them:
//   found / true = (taken / written) x (colour change / end point) x (poured / colour change) x (read / poured) x (found / right calculation)

import { random } from './bot.js';
import { equivalenceVolume } from './chem.js';
import { checkLab } from './lab.js';

// Below this share, nobody is accused: a burette is read to 0.05 mL and a hand trembles.
export const LIMIT = 0.02;
export const LINKS = ['pipette', 'indicator', 'tap', 'reading', 'sums'];
// What the hand does. A right result with two wrong gestures hides something; a copied number does not.
const GESTURES = ['pipette', 'indicator', 'tap', 'reading'];
const SAFETY = ['NO_GOGGLES', 'SPILL', 'PIPETTE_IN_BOTTLE'];

export const setupOf = ({ analyte, titrant }) => ({ analyte: analyte.product, analyteC: analyte.c, analyteV: analyte.mL, titrant: titrant.product, titrantC: titrant.c });

// Each student has a flask of their own, and another one the next time: an answer cannot be copied.
export function flaskOf(lab, code, pupil, turn) {
  const seed = [...`${code}.${pupil}.${turn}`].reduce((h, letter) => Math.imul(h ^ letter.charCodeAt(0), 16777619) >>> 0, 2166136261);
  const rnd = random(seed);
  for (let i = 0; i < 50; i++) {
    const own = structuredClone(lab);
    own.analyte.c = Number((lab.analyte.c * (0.8 + 0.4 * rnd())).toFixed(lab.analyte.c < 0.02 ? 5 : 4));
    if (own.analyte.c !== lab.analyte.c && !checkLab(own).length) return own;
  }
  return lab;
}

// taken, said, added, reading, turn (colour change) and late in mL, found in mol/L. Null when there is no result to explain.
export function pricesOf(lab, { taken, said, added, reading, found, turn, late = 0 }) {
  if (![taken, said, added, reading, found].every((v) => Number.isFinite(v) && v > 0)) return null;
  const asked = equivalenceVolume(setupOf(lab));
  const right = (lab.analyte.c * reading * lab.analyte.mL) / (asked * said);
  const needed = (asked * taken) / lab.analyte.mL;
  // Without a colour that changes, the hand has nothing to follow: the tap is not the cause.
  const signal = turn > 0.5 ? turn : added;
  const share = { pipette: taken / said - 1, indicator: signal / needed - 1, tap: added / signal - 1, reading: reading / added - 1, sums: found / right - 1 };
  const total = found / lab.analyte.c - 1;
  // What left the burette while the camera was still following the hand is not the fault of the student.
  const unsure = Math.abs(share.tap) > LIMIT && Math.abs(share.tap) <= late / signal;
  const wrong = LINKS.filter((k) => Math.abs(share[k]) > LIMIT && !(k === 'tap' && unsure)).sort((a, b) => Math.abs(share[b]) - Math.abs(share[a]));
  return { share, total, wrong, unsure, right, needed, signal, hidden: Math.abs(total) <= LIMIT && wrong.filter((k) => GESTURES.includes(k)).length > 1 };
}

// The gesture that the student is asked about, and what it does to the result.
// Without any mistake, the student gets the case of somebody who poured 1 mL too much.
export function askedOf(prices) {
  const link = prices?.wrong.find((k) => GESTURES.includes(k));
  return link ? { link, side: prices.share[link] > 0 ? 'high' : 'low' } : { link: 'other', side: 'high' };
}

const sizes = (list) => [...list].sort((a, b) => a - b)[list.length >> 1] ?? null;

// results: [{ pupil, taken, said, added, reading, found, turn, late, mistakes, side, why, idea }], the oldest first.
// The first titration shows what to teach, the last one shows what changed.
export function classReport(lab, code, results) {
  const all = new Map();
  for (const r of results) all.set(r.pupil, [...(all.get(r.pupil) ?? []), r]);
  const pupils = [...all].sort(([a], [b]) => a - b).map(([pupil, tries]) => {
    const made = tries.map((r, i) => pricesOf(flaskOf(lab, code, pupil, i + 1), r));
    const asked = askedOf(made[0]);
    return { ...tries[0], pupil, prices: made[0], asked, foresaw: tries[0].side ? tries[0].side === asked.side : null, last: tries.length > 1 ? made.at(-1) : null };
  });
  const measured = pupils.filter((p) => p.prices);
  const links = LINKS.map((link) => {
    const those = measured.filter((p) => p.prices.wrong.includes(link));
    return { link, pupils: those.map((p) => p.pupil), size: sizes(those.map((p) => Math.abs(p.prices.share[link]))) };
  });
  const others = [
    { link: 'safety', pupils: pupils.filter((p) => p.mistakes.some((m) => SAFETY.includes(m))).map((p) => p.pupil) },
    { link: 'effect', pupils: pupils.filter((p) => p.foresaw === false).map((p) => p.pupil) },
  ];
  const ideas = Object.entries(Object.groupBy(pupils.filter((p) => p.idea && !['right', 'unknown'].includes(p.idea)), (p) => p.idea)).map(([idea, those]) => ({ idea, pupils: those.map((p) => p.pupil) }));
  const most = (a, b) => b.pupils.length - a.pupils.length;
  const again = measured.filter((p) => p.last);
  return {
    pupils, measured: measured.length,
    links: links.filter((l) => l.pupils.length).sort((a, b) => most(a, b) || b.size - a.size),
    notions: [...links, ...others].filter((l) => l.pupils.length).sort(most),
    ideas: ideas.sort(most),
    hidden: measured.filter((p) => p.prices.hidden).map((p) => p.pupil),
    again: { pupils: again.length, before: sizes(again.map((p) => Math.abs(p.prices.total))), after: sizes(again.map((p) => Math.abs(p.last.total))),
      had: again.filter((p) => p.prices.wrong.length).length, corrected: again.filter((p) => p.prices.wrong.length && !p.last.wrong.includes(p.prices.wrong[0])).length },
  };
}
